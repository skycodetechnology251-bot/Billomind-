import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { api, type Query } from './api';

/** GET on screen focus, with pull-to-refresh. */
export function useApi<T>(path: string | null, query?: Query) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const key = path + JSON.stringify(query ?? {});
  // Only the newest request may update the screen (a slow old one never overwrites it).
  const seq = useRef(0);

  const load = useCallback(async () => {
    if (!path) return;
    const mine = ++seq.current;
    setLoading(true);
    try {
      const d = await api.get<T>(path, query);
      if (seq.current === mine) { setData(d); setError(null); }
    } catch (e) {
      if (seq.current === mine) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (seq.current === mine) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return { data, error, loading, reload: load, setData };
}

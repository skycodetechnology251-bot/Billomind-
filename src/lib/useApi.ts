import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { api, ApiError, type Query } from './api';

/**
 * The last answer for each screen, kept in memory only (never written to the phone) and cleared on sign-out, so a
 * screen opened again shows at once while the fresh answer loads.
 */
const recent = new Map<string, unknown>();
export function clearApiCache(): void {
  recent.clear();
}

/** GET on screen focus, with pull-to-refresh. Shows the last answer at once, then the fresh one. */
export function useApi<T>(path: string | null, query?: Query) {
  const key = path + JSON.stringify(query ?? {});
  const [data, setDataState] = useState<T | null>(() => (path ? (recent.get(key) as T | undefined) ?? null : null));
  const setData = useCallback((d: T | null) => { setDataState(d); if (d !== null) recent.set(key, d); else recent.delete(key); }, [key]);
  const [error, setError] = useState<string | null>(null);
  /** HTTP status of the last error (402 = the plan has ended). */
  const [status, setStatus] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  // Only the newest request may update the screen (a slow old one never overwrites it).
  const seq = useRef(0);

  const load = useCallback(async () => {
    if (!path) return;
    const mine = ++seq.current;
    setLoading(true);
    try {
      const d = await api.get<T>(path, query);
      if (seq.current === mine) { setDataState(d); recent.set(key, d); setError(null); setStatus(null); }
    } catch (e) {
      if (seq.current === mine) { setError(e instanceof Error ? e.message : String(e)); setStatus(e instanceof ApiError ? e.status : null); }
    } finally {
      if (seq.current === mine) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return { data, error, status, loading, reload: load, setData };
}

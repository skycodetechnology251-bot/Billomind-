import * as Haptics from 'expo-haptics';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { api } from './api';
import { useAuth } from './auth';

type Counts = Record<string, number>;
type State = { newOrders: number; counts: Counts; lastNew: string | null; refresh: () => Promise<void>; pull: () => Promise<string> };

const Ctx = createContext<State>({ newOrders: 0, counts: {}, lastNew: null, refresh: async () => {}, pull: async () => '' });

/**
 * Keeps the Orders tab badge current: asks CrazyShoppe for new orders every 2 minutes while the app is open
 * (the website also checks every 5 minutes), and buzzes when one arrives.
 */
export function OrderAlertsProvider({ children }: { children: React.ReactNode }) {
  const { boot, can } = useAuth();
  const enabled = !!boot?.features.online_store && can('sales.view');
  const [counts, setCounts] = useState<Counts>({});
  const [lastNew, setLastNew] = useState<string | null>(null);
  const known = useRef<number | null>(null);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    try {
      const r = await api.get<{ counts: Counts; data: { number: string }[] }>('/mobile/online-orders', { status: 'pending' });
      const n = r.counts.pending ?? 0;
      if (known.current !== null && n > known.current) {
        setLastNew(r.data[0]?.number ?? null);
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      known.current = n;
      setCounts(r.counts);
    } catch { /* offline: keep the last numbers */ }
  }, [enabled]);

  const pull = useCallback(async () => {
    const r = await api.post<{ message: string }>('/mobile/online-orders/pull');
    await refresh();
    return r.message;
  }, [refresh]);

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setInterval> | null = null;
    const tick = () => { pull().catch(() => refresh()); };
    const start = () => { if (!timer) { tick(); timer = setInterval(tick, 120000); } };
    const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
    start();
    const sub = AppState.addEventListener('change', (s) => (s === 'active' ? start() : stop()));
    return () => { stop(); sub.remove(); };
  }, [enabled, pull, refresh]);

  return <Ctx.Provider value={{ newOrders: counts.pending ?? 0, counts, lastNew, refresh, pull }}>{children}</Ctx.Provider>;
}

export const useOrderAlerts = () => useContext(Ctx);

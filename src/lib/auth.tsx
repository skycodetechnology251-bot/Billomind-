import Constants from 'expo-constants';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { api, ApiError, configureApi, normaliseServer } from './api';
import { storage } from './storage';
import { DEFAULT_THEME, palette, useDark, type Palette } from './theme';
import type { Bootstrap, Permission } from './types';

type AuthState = {
  ready: boolean;
  server: string;
  token: string | null;
  boot: Bootstrap | null;
  error: string | null;
  signIn: (server: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  reload: () => Promise<void>;
  can: (p: Permission) => boolean;
  colors: Palette;
};

const Ctx = createContext<AuthState | null>(null);
const KEY = 'billomind.session';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [server, setServer] = useState('');
  const [token, setToken] = useState<string | null>(null);
  const [boot, setBoot] = useState<Bootstrap | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dark = useDark();

  const clear = useCallback(async () => {
    setToken(null);
    setBoot(null);
    configureApi({ server, token: null });
    const saved = await storage.getJson(KEY, { server: '', token: null as string | null });
    await storage.setJson(KEY, { server: saved.server, token: null });
  }, [server]);

  const load = useCallback(async () => {
    const b = await api.get<Bootstrap>('/mobile/bootstrap');
    setBoot(b);
    await storage.setJson('billomind.boot', b);
  }, []);

  useEffect(() => {
    (async () => {
      const saved = await storage.getJson(KEY, { server: '', token: null as string | null });
      setServer(saved.server);
      configureApi({ server: saved.server, token: saved.token }, () => { setToken(null); setBoot(null); });
      if (saved.token) {
        setToken(saved.token);
        // Show the last known business straight away; refresh behind it.
        const cached = await storage.getJson<Bootstrap | null>('billomind.boot', null);
        if (cached && (cached as Bootstrap).business) setBoot(cached);
        try { await load(); } catch (e) {
          if (e instanceof ApiError && e.status === 401) { setToken(null); setBoot(null); }
          else setError(e instanceof Error ? e.message : String(e));
        }
      }
      setReady(true);
    })();
  }, [load]);

  const signIn = useCallback(async (serverInput: string, email: string, password: string) => {
    const s = normaliseServer(serverInput);
    if (!s) throw new ApiError('Enter your BilloMind website address.', 422, { server: ['Enter your BilloMind website address.'] });
    configureApi({ server: s, token: null });
    const device = [Constants.deviceName, Platform.OS === 'ios' ? 'iPhone' : Platform.OS === 'android' ? 'Android' : 'Browser'].filter(Boolean).join(' · ');
    const res = await api.post<{ token: string }>('/auth/token', { email: email.trim(), password, device_name: ('BilloMind app · ' + device).slice(0, 100) });
    configureApi({ server: s, token: res.token }, () => { setToken(null); setBoot(null); });
    await storage.setJson(KEY, { server: s, token: res.token });
    setServer(s);
    setToken(res.token);
    setError(null);
    await load();
  }, [load]);

  const signOut = useCallback(async () => {
    try { await api.del('/auth/token'); } catch { /* offline: forget it here anyway */ }
    await storage.remove('billomind.boot');
    await clear();
  }, [clear]);

  const value = useMemo<AuthState>(() => ({
    ready, server, token, boot, error, signIn, signOut,
    reload: load,
    can: (p) => !!boot?.user.permissions.includes(p),
    colors: palette(boot?.business.theme ?? DEFAULT_THEME, dark),
  }), [ready, server, token, boot, error, signIn, signOut, load, dark]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}

export function useColors(): Palette {
  return useAuth().colors;
}

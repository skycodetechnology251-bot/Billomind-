import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { api, ApiError, configureApi, SERVER } from './api';
import { storage } from './storage';
import { DEFAULT_THEME, palette, useDark, type Palette } from './theme';
import type { Bootstrap, Permission } from './types';

export type GoogleSignup = { email: string; name: string; ticket: string };

type AuthState = {
  ready: boolean;
  server: string;
  token: string | null;
  boot: Bootstrap | null;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (form: Record<string, unknown>) => Promise<void>;
  signInWithGoogle: () => Promise<GoogleSignup | 'signed-in' | null>;
  signOut: () => Promise<void>;
  reload: () => Promise<void>;
  can: (p: Permission) => boolean;
  colors: Palette;
};

const Ctx = createContext<AuthState | null>(null);
const KEY = 'billomind.session';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const server = SERVER;
  const [token, setToken] = useState<string | null>(null);
  const [boot, setBoot] = useState<Bootstrap | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dark = useDark();

  const clear = useCallback(async () => {
    setToken(null);
    setBoot(null);
    setError(null);
    configureApi({ server, token: null });
    await storage.setJson(KEY, { server, token: null });
  }, [server]);

  const load = useCallback(async () => {
    const b = await api.get<Bootstrap>('/mobile/bootstrap');
    setBoot(b);
    await storage.setJson('billomind.boot', b);
  }, []);

  useEffect(() => {
    (async () => {
      const saved = await storage.getJson(KEY, { server: '', token: null as string | null });
      // A sign-in made against another address (older app versions let you type it) is not used.
      const token = saved.server === server ? saved.token : null;
      configureApi({ server, token }, () => { setToken(null); setBoot(null); });
      if (token) {
        setToken(token);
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
  }, [load, server]);

  const deviceName = () => ('BilloMind app · ' + [Constants.deviceName, Platform.OS === 'ios' ? 'iPhone' : Platform.OS === 'android' ? 'Android' : 'Browser'].filter(Boolean).join(' · ')).slice(0, 100);

  /** With a new token: signed in only once the shop's details have loaded; otherwise the error shows on the screen. */
  const finish = useCallback(async (token: string) => {
    const s = server;
    configureApi({ server: s, token }, () => { setToken(null); setBoot(null); });
    let b: Bootstrap;
    try {
      b = await api.get<Bootstrap>('/mobile/bootstrap');
    } catch (e) {
      try { await api.del('/auth/token'); } catch { /* best effort */ }
      configureApi({ server: s, token: null });
      if (e instanceof ApiError && e.status === 404) {
        throw new ApiError('Your password is right, but the BilloMind website needs its latest update before the app can open your shop. Ask your administrator to install it.', 404);
      }
      throw e;
    }
    await storage.setJson(KEY, { server: s, token });
    await storage.setJson('billomind.boot', b);
    setError(null);
    setBoot(b);
    setToken(token);
  }, [server]);

  const signIn = useCallback(async (email: string, password: string) => {
    configureApi({ server, token: null });
    const res = await api.post<{ token: string }>('/auth/token', { email: email.trim(), password, device_name: deviceName() });
    await finish(res.token);
  }, [server, finish]);

  /**
   * Continue with Google: the website's Google page opens in the phone's browser and comes back to billomind://google.
   * A known email signs in; a new one returns its name, email and a ticket for the sign-up form. null = cancelled.
   */
  const signInWithGoogle = useCallback(async (): Promise<GoogleSignup | 'signed-in' | null> => {
    configureApi({ server, token: null });
    const r = await WebBrowser.openAuthSessionAsync(`${server}/auth/google?app=1`, 'billomind://google');
    if (r.type !== 'success') return null;
    const q = new URL(r.url.replace('billomind://google', 'https://x.invalid/')).searchParams;
    if (q.get('error')) throw new ApiError(q.get('error') ?? 'Google sign-in did not finish.', 0);
    const code = q.get('code');
    if (!code) return null;
    const res = await api.post<{ token?: string; signup?: GoogleSignup }>('/auth/google', { code, device_name: deviceName() });
    if (res.token) { await finish(res.token); return 'signed-in'; }
    return res.signup ?? null;
  }, [server, finish]);

  /** A new business on the free trial, made from the app; the owner is signed in straight away. */
  const signUp = useCallback(async (form: Record<string, unknown>) => {
    configureApi({ server, token: null });
    const res = await api.post<{ token: string }>('/auth/register', { ...form, device_name: deviceName() });
    await finish(res.token);
  }, [server, finish]);

  const signOut = useCallback(async () => {
    try { await api.del('/auth/token'); } catch { /* offline: forget it here anyway */ }
    await storage.remove('billomind.boot');
    await clear();
  }, [clear]);

  // Retry after the app could not load the shop at start.
  const reload = useCallback(async () => {
    try { await load(); setError(null); } catch (e) {
      if (e instanceof ApiError && e.status === 401) { setToken(null); setBoot(null); }
      setError(e instanceof Error ? e.message : String(e));
      throw e;
    }
  }, [load]);

  const value = useMemo<AuthState>(() => ({
    ready, server, token, boot, error, signIn, signUp, signInWithGoogle, signOut,
    reload,
    can: (p) => !!boot?.user.permissions.includes(p),
    colors: palette(boot?.business.theme ?? DEFAULT_THEME, dark),
  }), [ready, server, token, boot, error, signIn, signUp, signInWithGoogle, signOut, reload, dark]);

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

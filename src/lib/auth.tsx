import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { api, ApiError, configureApi, SERVER } from './api';
import { storage } from './storage';
import { clearApiCache } from './useApi';
import { DEFAULT_THEME, palette, personalize, useDark, type Palette } from './theme';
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
  swapGoogle: (code: string) => Promise<GoogleSignup | 'signed-in' | null>;
  signOut: () => Promise<void>;
  reload: () => Promise<void>;
  can: (p: Permission) => boolean;
  colors: Palette;
};

const Ctx = createContext<AuthState | null>(null);
const KEY = 'billomind.session';

/** One-time Google codes being swapped (so the browser sheet and the app link never use one twice). */
const googleSwaps = new Map<string, Promise<GoogleSignup | 'signed-in' | null>>();
/** Set while "Continue with Google" waits; the app link (src/app/google.tsx) hands its address here. */
let googleWaiter: ((url: string) => void) | null = null;
/** Called by the billomind://google screen: true when a waiting sign-in took the link. */
export function handGoogleLink(url: string): boolean {
  if (!googleWaiter) return false;
  googleWaiter(url); googleWaiter = null;
  return true;
}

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
    clearApiCache();   // a new sign-in never sees the last person's screens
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
   * Continue with Google: the website's Google page opens in the phone's browser, and its last page opens the app
   * again at billomind://google?code=… (the browser sheet may hand it back, or Android may open the app with it — see
   * src/app/google.tsx). Either way the one-time code is swapped once. A known email signs in; a new one returns its
   * name, email and a ticket for the sign-up form. null = cancelled.
   */
  const swapGoogle = useCallback((code: string) => {
    let p = googleSwaps.get(code);
    if (!p) {
      p = (async () => {
        configureApi({ server, token: null });
        const res = await api.post<{ token?: string; signup?: GoogleSignup }>('/auth/google', { code, device_name: deviceName() });
        if (res.token) { await finish(res.token); return 'signed-in' as const; }
        return res.signup ?? null;
      })();
      googleSwaps.set(code, p);
    }
    return p;
  }, [server, finish]);

  const signInWithGoogle = useCallback(async (): Promise<GoogleSignup | 'signed-in' | null> => {
    configureApi({ server, token: null });
    const arrived = new Promise<string>((resolve) => { googleWaiter = resolve; });
    const r = await WebBrowser.openAuthSessionAsync(`${server}/auth/google?app=1`, 'billomind://google');
    let url = r.type === 'success' ? r.url : null;
    // Android may close the browser sheet first and open the app with the link a moment later.
    if (!url) url = await Promise.race([arrived, new Promise<null>((res) => setTimeout(() => res(null), 1500))]);
    googleWaiter = null;
    if (!url) return null;
    const q = new URL(url.replace(/^billomind:\/\/google\/?/, 'https://x.invalid/')).searchParams;
    if (q.get('error')) throw new ApiError(q.get('error') ?? 'Google sign-in did not finish.', 0);
    const code = q.get('code');
    return code ? swapGoogle(code) : null;
  }, [server, swapGoogle]);

  /** A new business on the free trial, made from the app; the owner is signed in straight away. */
  const signUp = useCallback(async (form: Record<string, unknown>) => {
    configureApi({ server, token: null });
    const res = await api.post<{ token: string }>('/auth/register', { ...form, device_name: deviceName() });
    await finish(res.token);
  }, [server, finish]);

  const signOut = useCallback(async () => {
    clearApiCache();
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
    ready, server, token, boot, error, signIn, signUp, signInWithGoogle, swapGoogle, signOut,
    reload,
    can: (p) => !!boot?.user.permissions.includes(p),
    colors: boot?.business.types?.includes('personal') ? personalize(palette(boot.business.theme ?? DEFAULT_THEME, dark)) : palette(boot?.business.theme ?? DEFAULT_THEME, dark),
  }), [ready, server, token, boot, error, signIn, signUp, signInWithGoogle, swapGoogle, signOut, reload, dark]);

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

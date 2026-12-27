/** Talks to the BilloMind website's mobile API (/api/v1/...) with the saved token. */
import Constants from 'expo-constants';

export class ApiError extends Error {
  status: number;
  errors: Record<string, string[]>;
  constructor(message: string, status: number, errors: Record<string, string[]> = {}) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
  /** First message for a field, for showing under an input. */
  field(name: string): string | undefined {
    return this.errors[name]?.[0];
  }
}

type Session = { server: string; token: string | null };
let session: Session = { server: '', token: null };
let onUnauthorized: (() => void) | null = null;

export function configureApi(s: Session, unauthorized?: () => void) {
  session = s;
  if (unauthorized) onUnauthorized = unauthorized;
}

/** "billing.example.com" → "https://billing.example.com" (no trailing slash). */
export function normaliseServer(input: string): string {
  let s = input.trim().replace(/\/+$/, '');
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  return s.replace(/\/(login|dashboard|api.*)$/i, '');
}

/** The BilloMind website this app works with: fixed in the app (app.json extra.server); EXPO_PUBLIC_SERVER overrides it for testing builds. */
export const SERVER = normaliseServer(process.env.EXPO_PUBLIC_SERVER || (Constants.expoConfig?.extra?.server as string | undefined) || 'https://billing.crazyshoppe.com');

export type Query = Record<string, string | number | boolean | null | undefined>;

function url(path: string, query?: Query): string {
  const qs = query
    ? Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '')
        .map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(String(v))).join('&')
    : '';
  return session.server + '/api/v1' + path + (qs ? '?' + qs : '');
}

async function request<T>(method: string, path: string, body?: unknown, query?: Query): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (session.token) headers.Authorization = 'Bearer ' + session.token;
  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  // A slow or dead network gives up instead of spinning for ever (photos get longer).
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), body instanceof FormData ? 90_000 : 25_000);
  let res: Response;
  let text: string;
  try {
    res = await fetch(url(path, query), { method, headers, body: payload, signal: ctl.signal });
    text = await res.text();
  } catch {
    throw new ApiError(ctl.signal.aborted ? 'BilloMind is taking too long to answer. Check the internet connection and try again.'
      : 'Cannot reach BilloMind. Check the internet connection.', 0);
  } finally {
    clearTimeout(timer);
  }
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
  if (!res.ok) {
    if (res.status === 401 && session.token) onUnauthorized?.();
    const message = json?.message || (res.status === 403 ? 'You do not have permission for this.' : res.status === 404 ? 'Not found.' : `Server error (${res.status}).`);
    throw new ApiError(message, res.status, json?.errors ?? {});
  }
  if (text && json === null) {
    // An HTML page instead of data: usually a website that has not been updated for the app yet.
    throw new ApiError('BilloMind sent an unexpected answer. The website may need its latest update for the app.', 502);
  }
  return json as T;
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>('GET', path, undefined, query),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body ?? {}),
  del: <T>(path: string) => request<T>('DELETE', path),
};

/** The full address and sign-in header for a download the phone does itself (a backup file). */
export function downloadTarget(path: string): { url: string; headers: Record<string, string> } {
  return { url: url(path), headers: session.token ? { Authorization: 'Bearer ' + session.token, Accept: 'application/octet-stream' } : {} };
}

/** For a FormData photo field in React Native. */
export function photoPart(uri: string, name = 'photo.jpg'): any {
  const ext = (uri.split('.').pop() || 'jpg').toLowerCase().split('?')[0];
  const type = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
  return { uri, name: name.replace(/\.[a-z]+$/, '') + '.' + (ext === 'png' || ext === 'webp' ? ext : 'jpg'), type };
}

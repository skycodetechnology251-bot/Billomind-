import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/** Small saved values: in the phone's secure storage, or localStorage in the browser preview. */
export const storage = {
  async get(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      try { return globalThis.localStorage?.getItem(key) ?? null; } catch { return null; }
    }
    return SecureStore.getItemAsync(key);
  },
  async set(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      try { globalThis.localStorage?.setItem(key, value); } catch { /* private mode */ }
      return;
    }
    await SecureStore.setItemAsync(key, value);
  },
  async remove(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      try { globalThis.localStorage?.removeItem(key); } catch { /* ignore */ }
      return;
    }
    await SecureStore.deleteItemAsync(key);
  },
  async getJson<T>(key: string, fallback: T): Promise<T> {
    const raw = await this.get(key);
    if (!raw) return fallback;
    try {
      const v = JSON.parse(raw) as unknown;
      // Objects are merged over the defaults (new fields keep their default); plain values (true, 'dark') come back as saved.
      const isObj = (x: unknown) => typeof x === 'object' && x !== null && !Array.isArray(x);
      return (isObj(fallback) && isObj(v) ? { ...(fallback as object), ...(v as object) } : v) as T;
    } catch { return fallback; }
  },
  async setJson(key: string, value: unknown): Promise<void> {
    await this.set(key, JSON.stringify(value));
  },
};

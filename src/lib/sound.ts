/**
 * A soft "pop" as an item goes on the bill. On unless switched off in More → Sounds (remembered on this phone).
 * It follows the phone's silent switch and plays alongside other apps' audio.
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useSyncExternalStore } from 'react';

import { storage } from './storage';

const KEY = 'billomind.sound';
let on = true;
let player: AudioPlayer | null = null;
let ready = false;
const listeners = new Set<() => void>();
storage.getJson<boolean>(KEY, true).then((v) => { if (v !== on) { on = v; listeners.forEach((l) => l()); } }).catch(() => undefined);

export function setAddSound(v: boolean): void {
  on = v;
  storage.setJson(KEY, v).catch(() => undefined);
  listeners.forEach((l) => l());
  if (v) playAddSound();
}

export function useAddSound(): boolean {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => on, () => on);
}

export function playAddSound(): void {
  if (!on) return;
  try {
    if (!ready) {
      ready = true;
      setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => undefined);
    }
    player ??= createAudioPlayer(require('../../assets/sounds/add.wav'));
    player.volume = 0.6;
    player.seekTo(0).catch(() => undefined);
    player.play();
  } catch {
    // No sound on this device: billing goes on as normal.
  }
}

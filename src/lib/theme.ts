import { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';

import { storage } from './storage';
import type { Theme } from './types';

/**
 * BilloMind's look: Google Material "Crane". The colours come from the admin's choice for the shop's type of business
 * (Admin → Colours on the website); Crane's plum and berry red until the shop is loaded.
 */
export const DEFAULT_THEME: Theme = {
  key: 'crane', c50: '#F8F0F6', c100: '#ECDBE8', c500: '#7A3F6B', c600: '#5D1049', c700: '#480C39', accent: '#E30425',
  accent_text: '#C50420', accent_soft: '#FCE1E5', dark_bg: '#0F030C', dark_surface: '#1F0719', dark_line: '#3C0D30', dark_text: '#CCB0C6',
};

export type Palette = ReturnType<typeof palette>;

export function palette(theme: Theme, dark: boolean) {
  const surface = theme.dark_surface ?? DEFAULT_THEME.dark_surface!;
  const bg = theme.dark_bg ?? DEFAULT_THEME.dark_bg!;
  const accent = theme.accent ?? theme.c500;
  return {
    dark,
    brand: theme.c600,
    brandStrong: theme.c700,
    brandSoft: dark ? hexA(theme.dark_text ?? '#ffffff', 0.12) : theme.c50,
    brandChip: dark ? hexA(theme.dark_text ?? '#ffffff', 0.18) : theme.c100,
    /** Text in the brand colour that reads on the background (light: the colour; dark: a light tint of it). */
    brandText: dark ? (theme.dark_text ?? '#e9d5e4') : theme.c600,
    accent,
    /** Totals and discounts (Crane's berry red), dark enough to read. */
    accentText: dark ? lighten(accent) : (theme.accent_text ?? accent),
    accentSoft: dark ? hexA(accent, 0.16) : (theme.accent_soft ?? hexA(accent, 0.12)),
    /** The Material top app bar. */
    appBar: dark ? surface : theme.c600,
    onAppBar: '#ffffff',
    bg: dark ? bg : '#FCFAFB',
    surface: dark ? surface : '#ffffff',
    text: dark ? '#F5EEF3' : '#1C1219',
    muted: dark ? '#B9A9B5' : '#6E6169',
    border: dark ? (theme.dark_line ?? 'rgba(255,255,255,0.12)') : 'rgba(40,10,35,0.09)',
    line: dark ? (theme.dark_line ?? 'rgba(255,255,255,0.08)') : 'rgba(40,10,35,0.07)',
    glass: dark ? hexA(surface, 0.82) : 'rgba(255,255,255,0.86)',
    glassStrong: dark ? hexA(surface, 0.96) : 'rgba(255,255,255,0.98)',
    input: dark ? 'rgba(0,0,0,0.28)' : '#F6F1F5',
    danger: '#dc2626',
    good: dark ? '#6ee7b7' : '#047857',
    warn: dark ? '#fcd34d' : '#b45309',
    // The background: clean white, with a faint wash of the shop's colour at the top for the frosted cards to pick up.
    gradient: dark
      ? [bg, bg, bg] as const
      : ['#FFFFFF', '#FCFAFB', '#FFFFFF'] as const,
    blobs: dark
      ? [hexA(theme.c500, 0.22), hexA(accent, 0.08), 'rgba(0,0,0,0)']
      : [hexA(theme.c500, 0.12), hexA(accent, 0.05), 'rgba(148,163,184,0.06)'],
    // Soft shadow under every card: a wide gentle one plus a tight one at the edge.
    // Material elevation: a tight edge shadow plus a soft wide one.
    shadow: dark ? '0 8px 24px rgba(0,0,0,0.45)' : '0 1px 2px rgba(0,0,0,0.06), 0 6px 18px rgba(40,10,35,0.08)',
    shadowSmall: dark ? '0 4px 12px rgba(0,0,0,0.4)' : '0 1px 2px rgba(0,0,0,0.06), 0 3px 10px rgba(40,10,35,0.07)',
    // The menu bar: frosted, with a light shade of the shop's colour.
    bar: dark ? hexA(surface, 0.92) : hexA(theme.c50, 0.85),
    barLine: hexA(theme.c500, 0.16),
    barPill: hexA(theme.c500, 0.14),
  };
}

// ── Light or dark: chosen in More → Appearance (light unless changed), remembered on this phone. ──
export type Appearance = 'light' | 'dark' | 'system';
const KEY = 'billomind.appearance';
let mode: Appearance = 'light';
const listeners = new Set<() => void>();
storage.getJson<Appearance>(KEY, 'light').then((m) => { if (m !== mode) { mode = m; listeners.forEach((l) => l()); } }).catch(() => undefined);

export function setAppearance(m: Appearance): void {
  mode = m;
  storage.setJson(KEY, m).catch(() => undefined);
  listeners.forEach((l) => l());
}

export function useAppearance(): Appearance {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => mode, () => mode);
}

export function useDark(): boolean {
  const m = useAppearance();
  const system = useColorScheme();
  return m === 'dark' || (m === 'system' && system === 'dark');
}

/** A light tint of a colour, for text on the dark theme. */
function lighten(hex: string): string {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  const mix = (v: number) => Math.round(v + (255 - v) * 0.35);
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => mix(v).toString(16).padStart(2, '0')).join('');
}

function hexA(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

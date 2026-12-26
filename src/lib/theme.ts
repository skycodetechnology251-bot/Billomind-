import { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';

import { storage } from './storage';
import type { Theme } from './types';

/**
 * BilloMind's look: coral #FF3654 header and deal badges; orange #FF553A main buttons; blue #2258B5 links and chips;
 * light peach #FFD8AD for the chosen tab and #FDBD99 at night. The colours come from the admin's choice for the
 * shop's type of business (Admin → Colours on the website).
 */
export const DEFAULT_THEME: Theme = {
  key: 'coral', c50: '#FFF3E6', c100: '#FFD8AD', c500: '#4A7BD0', c600: '#2258B5', c700: '#1A4690', accent: '#FF553A',
  accent_text: '#2258B5', accent_soft: '#FFE9D9', dark_bg: '#0A1630', dark_surface: '#122247', dark_line: '#23396B', dark_text: '#FDBD99',
  header: '#FF3654', on_header: '#10223B', cta: '#FF553A', on_cta: '#10223B', bg: '#FFF6EE', deal: '#FF3654',
};

export type Palette = ReturnType<typeof palette>;

export function palette(theme: Theme, dark: boolean) {
  const surface = theme.dark_surface ?? DEFAULT_THEME.dark_surface!;
  const night = theme.dark_bg ?? DEFAULT_THEME.dark_bg!;
  const nightText = theme.dark_text ?? DEFAULT_THEME.dark_text!;
  // Older websites (before 1.14.3) send no header or button colours: work them out.
  const header = theme.header ?? theme.c600;
  const cta = theme.cta ?? theme.accent ?? theme.c500;
  const deal = theme.deal ?? '#FF3654';
  return {
    dark,
    /** Blue: secondary buttons, chosen chips and links, with white text. */
    brand: theme.c600,
    brandStrong: theme.c700,
    brandSoft: dark ? hexA(nightText, 0.1) : theme.c50,
    /** The chosen tab background: light peach. */
    brandChip: dark ? hexA(nightText, 0.16) : theme.c100,
    /** Brand-coloured text that reads on the background (dark: a light tint). */
    brandText: dark ? nightText : theme.c600,
    /** Main buttons (Pay, Buy now, offers): orange, with dark or white text, whichever reads. */
    cta,
    onCta: theme.on_cta ?? onColour(cta),
    /** Deal badges: coral with dark text. */
    deal,
    onDeal: '#10223B',
    /** Quiet neutrals: soft fills, placeholders and switch tracks. */
    neutralSoft: dark ? 'rgba(255,255,255,0.08)' : '#FBF0E6',
    placeholder: dark ? '#A39A93' : '#8A8F9E',
    track: dark ? '#2C4466' : '#E6D3C6',
    /** Kept for older code: the main-button colour. */
    accent: cta,
    /** The header colour as text on white (made dark enough to read). */
    accentText: dark ? nightText : (theme.accent_text ?? '#2258B5'),
    accentSoft: dark ? hexA(deal, 0.16) : (theme.accent_soft ?? '#FFE9D9'),
    /** The header: coral with dark text (night: a deep surface with a line of the header colour). */
    appBar: dark ? surface : header,
    onAppBar: dark ? '#FFF1E6' : (theme.on_header ?? onColour(header)),
    appBarLine: header,
    bg: dark ? night : (theme.bg ?? '#FFF6EE'),
    surface: dark ? surface : '#FFFFFF',
    text: dark ? '#FFF1E6' : '#1B2540',
    muted: dark ? '#C9B8AE' : '#4E5874',
    border: dark ? (theme.dark_line ?? 'rgba(255,255,255,0.12)') : '#EED6C3',
    line: dark ? (theme.dark_line ?? 'rgba(255,255,255,0.08)') : '#F6E4D5',
    glass: dark ? surface : '#FFFFFF',
    glassStrong: dark ? surface : '#FFFFFF',
    input: dark ? 'rgba(0,0,0,0.28)' : '#FFFFFF',
    danger: dark ? '#FFB4AB' : '#BA1A1A',
    good: dark ? '#8FD694' : '#388E3C',
    warn: dark ? '#FDBD99' : '#A33A00',
    // The page: soft peach.
    gradient: dark ? [night, night, night] as const : [theme.bg ?? '#FFF6EE', theme.bg ?? '#FFF6EE', theme.bg ?? '#FFF6EE'] as const,
    blobs: ['rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)'],
    // Cards: 8px corners and a soft shadow.
    radius: 8,
    shadow: dark ? '0 2px 6px rgba(0,0,0,0.35)' : '0 2px 6px rgba(0,0,0,0.06)',
    shadowSmall: dark ? '0 1px 4px rgba(0,0,0,0.3)' : '0 1px 4px rgba(0,0,0,0.06)',
    // The menu bar: white, the chosen tab on light peach.
    bar: dark ? surface : '#FFFFFF',
    barLine: dark ? (theme.dark_line ?? 'rgba(255,255,255,0.1)') : '#EED6C3',
    barPill: dark ? hexA(nightText, 0.16) : theme.c100,
  };
}

/** Dark brown text on light colours, white on dark ones: whichever reads better. */
export function onColour(hex: string): string {
  return contrast(hex, '#10223B') >= contrast(hex, '#FFFFFF') ? '#10223B' : '#FFFFFF';
}

function luminance(hex: string): number {
  const n = parseInt(hex.replace('#', ''), 16);
  const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
}

export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a) + 0.05, luminance(b) + 0.05];
  return Math.max(x, y) / Math.min(x, y);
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

function hexA(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

import { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';

import { storage } from './storage';
import type { Theme } from './types';

/**
 * BilloMind's look: a navy header, yellow main buttons, green links and chips on a light blue page. The colours come
 * from the admin's choice for the shop's type of business (Admin → Colours on the website).
 */
export const DEFAULT_THEME: Theme = {
  key: 'navy', c50: '#F3F9FE', c100: '#D7EBFA', c500: '#43A047', c600: '#2E7D32', c700: '#1B5E20', accent: '#FFC629',
  accent_text: '#14365D', accent_soft: '#E3F1FC', dark_bg: '#08121F', dark_surface: '#0F1E33', dark_line: '#22395A', dark_text: '#8EC5F0',
  header: '#14365D', on_header: '#FFFFFF', cta: '#FFC629', on_cta: '#10223B', bg: '#EEF6FC', deal: '#FFD43B',
};

export type Palette = ReturnType<typeof palette>;

export function palette(theme: Theme, dark: boolean) {
  const surface = theme.dark_surface ?? DEFAULT_THEME.dark_surface!;
  const night = theme.dark_bg ?? DEFAULT_THEME.dark_bg!;
  const nightText = theme.dark_text ?? DEFAULT_THEME.dark_text!;
  // Older websites (before 1.14.3) send no header or button colours: work them out.
  const header = theme.header ?? theme.c600;
  const cta = theme.cta ?? theme.accent ?? theme.c500;
  const deal = theme.deal ?? '#FFD43B';
  return {
    dark,
    /** Green: secondary buttons, chosen chips and links, with white text. */
    brand: theme.c600,
    brandStrong: theme.c700,
    brandSoft: dark ? hexA(nightText, 0.1) : theme.c50,
    /** The chosen tab background: light blue. */
    brandChip: dark ? hexA(nightText, 0.16) : theme.c100,
    /** Brand-coloured text that reads on the background (dark: a light tint). */
    brandText: dark ? nightText : theme.c600,
    /** Main buttons (Pay, Buy now, offers): yellow, with dark navy or white text, whichever reads. */
    cta,
    onCta: theme.on_cta ?? onColour(cta),
    /** Deal badges: bright yellow with dark text. */
    deal,
    onDeal: '#10223B',
    /** Quiet neutrals: soft fills, placeholders and switch tracks. */
    neutralSoft: dark ? 'rgba(255,255,255,0.08)' : '#EEF3F8',
    placeholder: dark ? '#8C9DB0' : '#7C8DA2',
    track: dark ? '#2C4466' : '#C9D6E3',
    /** Kept for older code: the main-button colour. */
    accent: cta,
    /** The header colour as text on white (made dark enough to read). */
    accentText: dark ? nightText : (theme.accent_text ?? '#14365D'),
    accentSoft: dark ? hexA(deal, 0.14) : (theme.accent_soft ?? '#E3F1FC'),
    /** The header: navy with white text (night: a deep surface with a line of the header colour). */
    appBar: dark ? surface : header,
    onAppBar: dark ? '#EAF2FA' : (theme.on_header ?? onColour(header)),
    appBarLine: header,
    bg: dark ? night : (theme.bg ?? '#EEF6FC'),
    surface: dark ? surface : '#FFFFFF',
    text: dark ? '#EAF2FA' : '#0F1E33',
    muted: dark ? '#A9BACC' : '#4A5A70',
    border: dark ? (theme.dark_line ?? 'rgba(255,255,255,0.12)') : '#CFDDEA',
    line: dark ? (theme.dark_line ?? 'rgba(255,255,255,0.08)') : '#E1E9F1',
    glass: dark ? surface : '#FFFFFF',
    glassStrong: dark ? surface : '#FFFFFF',
    input: dark ? 'rgba(0,0,0,0.28)' : '#FFFFFF',
    danger: dark ? '#FFB4AB' : '#BA1A1A',
    good: dark ? '#8FD694' : '#388E3C',
    warn: dark ? '#FFD43B' : '#8A5A00',
    // The page: plain light blue.
    gradient: dark ? [night, night, night] as const : [theme.bg ?? '#EEF6FC', theme.bg ?? '#EEF6FC', theme.bg ?? '#EEF6FC'] as const,
    blobs: ['rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)'],
    // Cards: 8px corners and a soft shadow.
    radius: 8,
    shadow: dark ? '0 2px 6px rgba(0,0,0,0.35)' : '0 2px 6px rgba(0,0,0,0.06)',
    shadowSmall: dark ? '0 1px 4px rgba(0,0,0,0.3)' : '0 1px 4px rgba(0,0,0,0.06)',
    // The menu bar: white, the chosen tab on light blue.
    bar: dark ? surface : '#FFFFFF',
    barLine: dark ? (theme.dark_line ?? 'rgba(255,255,255,0.1)') : '#CFDDEA',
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

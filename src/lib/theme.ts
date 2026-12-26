import { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';

import { storage } from './storage';
import type { Theme } from './types';

/**
 * BilloMind's look: red wine. The colours come from the admin's choice for the shop's type of business (Admin → Colours
 * on the website): a wine header, crimson main buttons and deep burgundy links and chips on a blush page.
 */
export const DEFAULT_THEME: Theme = {
  key: 'redwine', c50: '#FCF6F7', c100: '#F3E1E4', c500: '#8A3A4A', c600: '#6D2232', c700: '#521825', accent: '#A4243B',
  accent_text: '#722F37', accent_soft: '#FBEFF1', dark_bg: '#0E0407', dark_surface: '#1C090D', dark_line: '#3F141D', dark_text: '#B18D91',
  header: '#722F37', on_header: '#FFFFFF', cta: '#A4243B', on_cta: '#FFFFFF', bg: '#F9F1F2', deal: '#F5C451',
};

export type Palette = ReturnType<typeof palette>;

export function palette(theme: Theme, dark: boolean) {
  const surface = theme.dark_surface ?? DEFAULT_THEME.dark_surface!;
  const night = theme.dark_bg ?? DEFAULT_THEME.dark_bg!;
  const nightText = theme.dark_text ?? DEFAULT_THEME.dark_text!;
  // Older websites (before 1.14.3) send no header or button colours: work them out.
  const header = theme.header ?? theme.c600;
  const cta = theme.cta ?? theme.accent ?? theme.c500;
  const deal = theme.deal ?? '#F5C451';
  return {
    dark,
    /** Deep burgundy: secondary buttons, chosen chips and links, with white text. */
    brand: theme.c600,
    brandStrong: theme.c700,
    brandSoft: dark ? hexA(nightText, 0.1) : theme.c50,
    /** The chosen side-menu / tab background: light blush. */
    brandChip: dark ? hexA(nightText, 0.16) : theme.c100,
    /** Brand-coloured text that reads on the background (dark: a light tint). */
    brandText: dark ? nightText : theme.c600,
    /** Main buttons (Pay, Buy now, offers): crimson, with white or dark text, whichever reads. */
    cta,
    onCta: theme.on_cta ?? onColour(cta),
    /** Deal badges: gold with dark text. */
    deal,
    onDeal: '#2B1D00',
    /** Quiet neutrals: soft fills, placeholders and switch tracks. */
    neutralSoft: dark ? 'rgba(255,255,255,0.08)' : '#F5ECED',
    placeholder: dark ? '#9C8489' : '#8F777C',
    track: dark ? '#4A2E35' : '#DCC6CA',
    /** Kept for older code: the main-button colour. */
    accent: cta,
    /** The header colour as text on white (made dark enough to read). */
    accentText: dark ? nightText : (theme.accent_text ?? '#722F37'),
    accentSoft: dark ? hexA(deal, 0.14) : (theme.accent_soft ?? '#FBEFF1'),
    /** The header: wine with white text (night: a deep surface with a line of the header colour). */
    appBar: dark ? surface : header,
    onAppBar: dark ? '#F5E9EB' : (theme.on_header ?? onColour(header)),
    appBarLine: header,
    bg: dark ? night : (theme.bg ?? '#F9F1F2'),
    surface: dark ? surface : '#FFFFFF',
    text: dark ? '#F5E9EB' : '#2A1A1E',
    muted: dark ? '#C2A9AE' : '#5E4A4F',
    border: dark ? (theme.dark_line ?? 'rgba(255,255,255,0.12)') : '#E6D3D6',
    line: dark ? (theme.dark_line ?? 'rgba(255,255,255,0.08)') : '#EEDFE1',
    glass: dark ? surface : '#FFFFFF',
    glassStrong: dark ? surface : '#FFFFFF',
    input: dark ? 'rgba(0,0,0,0.28)' : '#FFFFFF',
    danger: dark ? '#FFB4AB' : '#BA1A1A',
    good: dark ? '#8FD694' : '#388E3C',
    warn: dark ? '#F5C451' : '#8A5A00',
    // The page: plain light blush.
    gradient: dark ? [night, night, night] as const : [theme.bg ?? '#F9F1F2', theme.bg ?? '#F9F1F2', theme.bg ?? '#F9F1F2'] as const,
    blobs: ['rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)'],
    // Cards: 8px corners and a soft shadow.
    radius: 8,
    shadow: dark ? '0 2px 6px rgba(0,0,0,0.35)' : '0 2px 6px rgba(0,0,0,0.06)',
    shadowSmall: dark ? '0 1px 4px rgba(0,0,0,0.3)' : '0 1px 4px rgba(0,0,0,0.06)',
    // The menu bar: white, the chosen tab on light blush.
    bar: dark ? surface : '#FFFFFF',
    barLine: dark ? (theme.dark_line ?? 'rgba(255,255,255,0.1)') : '#E6D3D6',
    barPill: dark ? hexA(nightText, 0.16) : theme.c100,
  };
}

/** Dark brown text on light colours, white on dark ones: whichever reads better. */
export function onColour(hex: string): string {
  return contrast(hex, '#2B1D00') >= contrast(hex, '#FFFFFF') ? '#2B1D00' : '#FFFFFF';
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

import { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';

import { storage } from './storage';
import type { Theme } from './types';

/**
 * BilloMind's look: a coral #FF3654 header and orange #FF553A main buttons, both with white text; deeper coral
 * #CF2C44 links and chips; peach #FFD8AD / #FDBD99 highlights on a near-white page; blue #2258B5 only at night.
 * The colours come from the admin's choice for the shop's type of business (Admin → Colours on the website).
 */
export const DEFAULT_THEME: Theme = {
  key: 'coral', c50: '#FFF4EA', c100: '#FFD8AD', c500: '#E0485D', c600: '#CF2C44', c700: '#A8203A', accent: '#FF553A',
  accent_text: '#CF2C44', accent_soft: '#FFF0E3', dark_bg: '#0A1630', dark_surface: '#122247', dark_line: '#2258B5', dark_text: '#FDBD99',
  header: '#FF3654', on_header: '#FFFFFF', cta: '#FF553A', on_cta: '#FFFFFF', bg: '#FFFAF5', deal: '#FDBD99',
};

export type Palette = ReturnType<typeof palette>;

export function palette(theme: Theme, dark: boolean) {
  const surface = theme.dark_surface ?? DEFAULT_THEME.dark_surface!;
  const night = theme.dark_bg ?? DEFAULT_THEME.dark_bg!;
  const nightText = theme.dark_text ?? DEFAULT_THEME.dark_text!;
  // Older websites (before 1.14.3) send no header or button colours: work them out.
  const header = theme.header ?? theme.c600;
  const cta = theme.cta ?? theme.accent ?? theme.c500;
  const deal = theme.deal ?? '#FDBD99';
  return {
    dark,
    /** Deeper coral: secondary buttons, chosen chips and links, with white text. */
    brand: theme.c600,
    brandStrong: theme.c700,
    brandSoft: dark ? hexA(nightText, 0.1) : theme.c50,
    /** The chosen tab background: light peach. */
    brandChip: dark ? hexA(nightText, 0.16) : theme.c100,
    /** Brand-coloured text that reads on the background (dark: a light tint). */
    brandText: dark ? nightText : theme.c600,
    /** Main buttons (Pay, Buy now, offers): orange with white text (dark on very light colours). */
    cta,
    onCta: theme.on_cta ?? onColour(cta),
    /** Deal badges: peach with dark text. */
    deal,
    onDeal: '#10223B',
    /** Quiet neutrals: soft fills, placeholders and switch tracks. */
    neutralSoft: dark ? 'rgba(255,255,255,0.08)' : '#FBF0E6',
    placeholder: dark ? '#A39A93' : '#8A8F9E',
    track: dark ? '#2C4466' : '#E6D3C6',
    /** Kept for older code: the main-button colour. */
    accent: cta,
    /** The header colour as text on white (made dark enough to read). */
    accentText: dark ? nightText : (theme.accent_text ?? '#CF2C44'),
    accentSoft: dark ? hexA(deal, 0.16) : (theme.accent_soft ?? '#FFF0E3'),
    /** The header: coral with white text (night: a deep blue surface with a line of the header colour). */
    appBar: dark ? surface : header,
    onAppBar: dark ? '#FFF1E6' : (theme.on_header ?? onColour(header)),
    appBarLine: header,
    bg: dark ? night : (theme.bg ?? '#FFFAF5'),
    surface: dark ? surface : '#FFFFFF',
    text: dark ? '#FFF1E6' : '#1B2540',
    muted: dark ? '#C9B8AE' : '#4E5874',
    border: dark ? (theme.dark_line ?? 'rgba(255,255,255,0.12)') : '#F1DDCD',
    line: dark ? (theme.dark_line ?? 'rgba(255,255,255,0.08)') : '#F6E4D5',
    // Glass: see-through panels over the colourful background (blurred where the phone can).
    glass: dark ? 'rgba(18,34,71,0.62)' : 'rgba(255,255,255,0.64)',
    glassStrong: dark ? 'rgba(18,34,71,0.82)' : 'rgba(255,255,255,0.82)',
    glassEdge: dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.85)',
    input: dark ? 'rgba(0,0,0,0.28)' : '#FFFFFF',
    danger: dark ? '#FFB4AB' : '#BA1A1A',
    good: dark ? '#8FD694' : '#388E3C',
    warn: dark ? '#FDBD99' : '#A33A00',
    // The page: a soft colourful wash (coral, peach, sky) with three glowing blobs behind the glass.
    gradient: dark ? ['#0A1630', '#101D3F', '#1A1238'] as const : ['#FFE4E9', '#FFF3E6', '#E6F0FF'] as const,
    blobs: dark ? ['rgba(255,54,84,0.30)', 'rgba(34,88,181,0.45)', 'rgba(0,184,148,0.22)'] : ['rgba(255,54,84,0.30)', 'rgba(37,125,224,0.24)', 'rgba(0,184,148,0.22)'],
    // Top bars and hero cards.
    barGradient: (dark ? ['#1A2A57', '#122247'] : ['#FF3654', '#FF553A']) as readonly [string, string],
    // Cards: rounded glass with a soft coloured shadow.
    radius: 18,
    // Two soft layers: a close one for the edge and a wide one for depth.
    shadow: dark ? '0 1px 2px rgba(0,0,0,0.4), 0 10px 28px rgba(0,0,0,0.38)' : '0 1px 3px rgba(27,37,64,0.06), 0 12px 30px rgba(207,44,68,0.12)',
    shadowSmall: dark ? '0 1px 4px rgba(0,0,0,0.3)' : '0 1px 4px rgba(0,0,0,0.06)',
    // The menu bar: white, the chosen tab on light peach.
    bar: dark ? 'rgba(18,34,71,0.72)' : 'rgba(255,255,255,0.72)',
    barLine: dark ? (theme.dark_line ?? 'rgba(255,255,255,0.1)') : '#F1DDCD',
    barPill: dark ? hexA(nightText, 0.16) : theme.c100,
  };
}

/** White text where it reads (3 : 1, for the bold text on headers and buttons); dark text on light colours. */
export function onColour(hex: string): string {
  return contrast(hex, '#FFFFFF') >= 3 ? '#FFFFFF' : '#10223B';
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

/**
 * Personal (family money) accounts have a look of their own: violet and blue instead of the shop coral, with a soft
 * lavender, sky and mint background, so home use never feels like the shop till.
 */
export function personalize<C extends ReturnType<typeof palette>>(c: C): C {
  return {
    ...c,
    brand: c.dark ? '#9C86F5' : '#6A4CE2',
    brandText: c.dark ? '#C3B6FA' : '#5638C9',
    brandSoft: c.dark ? 'rgba(156,134,245,0.16)' : '#EEE9FF',
    brandChip: c.dark ? 'rgba(156,134,245,0.22)' : '#E3DBFF',
    cta: c.dark ? '#8B72F2' : '#6A4CE2',
    onCta: '#FFFFFF',
    accent: c.dark ? '#8B72F2' : '#6A4CE2',
    appBar: c.dark ? c.appBar : '#6A4CE2',
    onAppBar: c.dark ? c.onAppBar : '#FFFFFF',
    gradient: c.dark ? ['#0B1433', '#141B45', '#0E2A3A'] as const : ['#EEE8FF', '#EAF3FF', '#E6FAF3'] as const,
    blobs: c.dark ? ['rgba(122,92,240,0.34)', 'rgba(37,125,224,0.34)', 'rgba(0,184,148,0.22)'] : ['rgba(122,92,240,0.26)', 'rgba(37,125,224,0.22)', 'rgba(0,184,148,0.20)'],
    barGradient: (c.dark ? ['#241E5C', '#122247'] : ['#6A4CE2', '#2F7FE0']) as readonly [string, string],
    shadow: c.dark ? c.shadow : '0 1px 3px rgba(27,37,64,0.06), 0 12px 30px rgba(90,60,200,0.14)',
  };
}

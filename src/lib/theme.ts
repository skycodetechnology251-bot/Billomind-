import { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';

import { storage } from './storage';
import type { Theme } from './types';

/**
 * BilloMind's look (the BrewBill colours): brand coral #FA384A header and coral-crimson #B80E2C main buttons, both with
 * white text; terracotta-rose #A13D41 links and chips; white cards with soft rose outlines on a blush-ivory #FFF8F7
 * page; espresso #271717 text; teal #0D7A5F for paid and synced. At night: espresso #1E0F0F with rose #FFB3B2.
 * The colours come from the admin's choice for the shop's type of business (Admin → Colours on the website).
 */
export const DEFAULT_THEME: Theme = {
  key: 'coral', c50: '#FFF0EF', c100: '#FFDAD9', c500: '#DC2F41', c600: '#A13D41', c700: '#751C23', accent: '#B80E2C',
  accent_text: '#B80E2C', accent_soft: '#FFF0EF', dark_bg: '#1E0F0F', dark_surface: '#2C1B1B', dark_line: '#5B403F', dark_text: '#FFB3B2',
  header: '#FA384A', on_header: '#FFFFFF', cta: '#B80E2C', on_cta: '#FFFFFF', bg: '#FFF8F7', deal: '#FFE0B2',
};

export type Palette = ReturnType<typeof palette>;

export function palette(theme: Theme, dark: boolean) {
  const surface = theme.dark_surface ?? DEFAULT_THEME.dark_surface!;
  const night = theme.dark_bg ?? DEFAULT_THEME.dark_bg!;
  const nightText = theme.dark_text ?? DEFAULT_THEME.dark_text!;
  // Older websites (before 1.14.3) send no header or button colours: work them out.
  const header = theme.header ?? theme.c600;
  const cta = theme.cta ?? theme.accent ?? theme.c500;
  const deal = theme.deal ?? '#FFE0B2';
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
    onDeal: '#78350F',
    /** Quiet neutrals: soft fills, placeholders and switch tracks. */
    neutralSoft: dark ? 'rgba(255,255,255,0.08)' : '#FFF0EF',
    placeholder: dark ? '#AB8887' : '#8F6F6E',
    track: dark ? '#5B403F' : '#F9DCDA',
    /** Kept for older code: the main-button colour. */
    accent: cta,
    /** The header colour as text on white (made dark enough to read). */
    accentText: dark ? nightText : (theme.accent_text ?? '#B80E2C'),
    accentSoft: dark ? hexA(deal, 0.16) : (theme.accent_soft ?? '#FFF0EF'),
    /** The header: coral with white text (night: a deep blue surface with a line of the header colour). */
    appBar: dark ? surface : header,
    onAppBar: dark ? '#F9DCDA' : (theme.on_header ?? onColour(header)),
    appBarLine: header,
    bg: dark ? night : (theme.bg ?? '#FFF8F7'),
    surface: dark ? surface : '#FFFFFF',
    text: dark ? '#F9DCDA' : '#271717',
    muted: dark ? '#E4BDBC' : '#5B403F',
    border: dark ? (theme.dark_line ?? '#5B403F') : '#E4BDBC',
    line: dark ? 'rgba(249,220,218,0.10)' : '#FFE1E0',
    // Glass: see-through panels over the colourful background (blurred where the phone can).
    // Cards: near-white paper with a soft rose outline (BrewBill: white on blush-ivory, low-contrast outline).
    glass: dark ? 'rgba(44,27,27,0.84)' : 'rgba(255,255,255,0.86)',
    glassStrong: dark ? '#2C1B1B' : '#FFFFFF',
    glassEdge: dark ? '#5B403F' : '#F4D3D2',
    input: dark ? '#271717' : '#FFFFFF',
    danger: dark ? '#FFB4AB' : '#BA1A1A',
    good: dark ? '#72D7CE' : '#0D7A5F',
    warn: dark ? '#FBBF77' : '#B45309',
    // The page: a soft colourful wash (coral, peach, sky) with three glowing blobs behind the glass.
    // The page: warm blush-ivory tones with soft coral, tangerine and cream glows.
    gradient: dark ? ['#1E0F0F', '#271717', '#2C1B1B'] as const : ['#FFF8F7', '#FFF0EF', '#FFE9E8'] as const,
    blobs: dark ? ['rgba(255,82,93,0.20)', 'rgba(255,90,54,0.14)', 'rgba(114,215,206,0.10)'] : ['rgba(250,56,74,0.16)', 'rgba(255,90,54,0.12)', 'rgba(255,224,178,0.45)'],
    // Top bars and hero cards.
    barGradient: (dark ? ['#372625', '#271717'] : ['#FA384A', '#FF5A36']) as readonly [string, string],
    // Cards: rounded glass with a soft coloured shadow.
    radius: 16,
    // Two soft layers: a close one for the edge and a wide one for depth.
    shadow: dark ? '0 1px 2px rgba(0,0,0,0.4), 0 10px 26px rgba(0,0,0,0.36)' : '0 1px 2px rgba(39,23,23,0.05), 0 8px 24px rgba(184,14,44,0.09)',
    shadowSmall: dark ? '0 1px 4px rgba(0,0,0,0.3)' : '0 1px 4px rgba(0,0,0,0.06)',
    // The menu bar: white, the chosen tab on light peach.
    bar: dark ? 'rgba(39,23,23,0.92)' : 'rgba(255,255,255,0.94)',
    barLine: dark ? (theme.dark_line ?? '#5B403F') : '#F4D3D2',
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

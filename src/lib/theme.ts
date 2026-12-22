import { useColorScheme } from 'react-native';

import type { Theme } from './types';

/** BilloMind's colourful glass look: a bright gradient behind frosted panels, in the business's brand colour. */
export const DEFAULT_THEME: Theme = { key: 'teal', c50: '#eefbf6', c100: '#d5f5e8', c500: '#12a37a', c600: '#0b8565', c700: '#0a6a52', accent: null };

export type Palette = ReturnType<typeof palette>;

export function palette(theme: Theme, dark: boolean) {
  return {
    dark,
    brand: theme.c600,
    brandStrong: theme.c700,
    brandSoft: dark ? 'rgba(255,255,255,0.08)' : theme.c50,
    accent: theme.accent ?? theme.c500,
    text: dark ? '#f5f5f4' : '#1c1917',
    muted: dark ? '#a8a29e' : '#78716c',
    border: dark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.75)',
    line: dark ? 'rgba(255,255,255,0.08)' : 'rgba(28,25,23,0.08)',
    glass: dark ? 'rgba(17,24,39,0.45)' : 'rgba(255,255,255,0.55)',
    glassStrong: dark ? 'rgba(17,24,39,0.75)' : 'rgba(255,255,255,0.85)',
    input: dark ? 'rgba(0,0,0,0.28)' : 'rgba(255,255,255,0.8)',
    danger: '#dc2626',
    good: dark ? '#6ee7b7' : '#047857',
    warn: dark ? '#fcd34d' : '#b45309',
    // The colourful background (top-left → bottom-right).
    gradient: dark
      ? ['#090c19', '#1e1b4b', '#0b1220'] as const
      : ['#bae6fd', '#fbcfe8', '#fef08a'] as const,
    blobs: dark
      ? ['rgba(56,189,248,0.22)', 'rgba(236,72,153,0.2)', hexA(theme.c500, 0.25)]
      : ['rgba(56,189,248,0.55)', 'rgba(244,114,182,0.5)', hexA(theme.c500, 0.35)],
  };
}

export function useDark(): boolean {
  return useColorScheme() === 'dark';
}

function hexA(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

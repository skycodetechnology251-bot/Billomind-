import type { Theme } from './types';

/** BilloMind's look: white with frosted-glass panels, in the business's brand colour. */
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
    border: dark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.07)',
    line: dark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)',
    glass: dark ? 'rgba(17,24,39,0.45)' : 'rgba(255,255,255,0.72)',
    glassStrong: dark ? 'rgba(17,24,39,0.75)' : 'rgba(255,255,255,0.94)',
    input: dark ? 'rgba(0,0,0,0.28)' : '#f6f8fb',
    danger: '#dc2626',
    good: dark ? '#6ee7b7' : '#047857',
    warn: dark ? '#fcd34d' : '#b45309',
    // The background: clean white, with a faint wash of the shop's colour at the top for the frosted cards to pick up.
    gradient: dark
      ? ['#090c19', '#111827', '#0b1220'] as const
      : ['#ffffff', '#fbfcfe', '#ffffff'] as const,
    blobs: dark
      ? [hexA(theme.c500, 0.18), 'rgba(56,189,248,0.10)', 'rgba(148,163,184,0.06)']
      : [hexA(theme.c500, 0.16), hexA(theme.accent ?? theme.c500, 0.09), 'rgba(148,163,184,0.07)'],
    // Soft shadow under every card: a wide gentle one plus a tight one at the edge.
    shadow: dark ? '0 8px 24px rgba(0,0,0,0.35)' : '0 10px 28px rgba(15,23,42,0.09), 0 2px 6px rgba(15,23,42,0.05)',
    shadowSmall: dark ? '0 4px 12px rgba(0,0,0,0.3)' : '0 4px 14px rgba(15,23,42,0.08), 0 1px 3px rgba(15,23,42,0.05)',
    // The menu bar: frosted, with a light shade of the shop's colour.
    bar: dark ? 'rgba(17,24,39,0.8)' : hexA(theme.c50, 0.8),
    barLine: hexA(theme.c500, 0.16),
    barPill: hexA(theme.c500, 0.14),
  };
}

/** The app is always light (white); the dark palette is kept for a later switch in Settings. */
export function useDark(): boolean {
  return false;
}

function hexA(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

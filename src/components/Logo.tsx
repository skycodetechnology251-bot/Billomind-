/**
 * The BilloMind logo (Receipt B): a bill with a torn edge shaped like a B, with a spark for the AI.
 * `on="coral"` is the version for coral backgrounds (white tile, coral bill).
 */
import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { font } from '@/lib/fonts';

const B = 'M40 22 H63 C77 22 85 30 85 40 C85 47 81 52 75 54 C84 56 90 63 90 72 C90 84 80 90 68 90 L64 98 L58 90 L52 98 L46 90 L40 98 L34 90 V28 C34 24.7 36.7 22 40 22 Z';
const LINES = 'M45 39 H66 M45 55 H70 M45 71 H73';
const SPARK = 'M97 14 C98.2 21.5 99.5 22.8 107 24 C99.5 25.2 98.2 26.5 97 34 C95.8 26.5 94.5 25.2 87 24 C94.5 22.8 95.8 21.5 97 14 Z';

export function LogoMark({ size = 64, on = 'light' }: { size?: number; on?: 'light' | 'coral' }) {
  const coral = on === 'coral';
  const small = size < 32; // lines and spark drop out when tiny, so the B stays clear
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" accessibilityLabel="BilloMind" accessibilityRole="image">
      <Rect width={120} height={120} rx={30} fill={coral ? '#FFFFFF' : '#FF3654'} />
      <Path d={B} fill={coral ? '#FF3654' : '#FFFFFF'} />
      {small ? null : <Path d={LINES} stroke={coral ? '#FFFFFF' : '#FF553A'} strokeWidth={6} strokeLinecap="round" fill="none" />}
      {small ? null : <Path d={SPARK} fill={coral ? '#FF553A' : '#FFD8AD'} />}
    </Svg>
  );
}

/** "BilloMind" in the logo's type: Mind in coral on light backgrounds, all white on coral. */
export function Wordmark({ size = 28, on = 'light', dark }: { size?: number; on?: 'light' | 'coral'; dark?: boolean }) {
  const base = on === 'coral' ? '#FFFFFF' : dark ? '#FFFFFF' : '#1B2540';
  const mind = on === 'coral' ? '#FFFFFF' : dark ? '#FDBD99' : '#CF2C44';
  return (
    <View style={{ flexDirection: 'row' }} accessible accessibilityLabel="BilloMind">
      <Text style={[{ fontSize: size, color: base, letterSpacing: -0.5 }, font('800')]}>Billo</Text>
      <Text style={[{ fontSize: size, color: mind, letterSpacing: -0.5 }, font('800')]}>Mind</Text>
    </View>
  );
}

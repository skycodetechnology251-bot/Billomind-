import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';

import { T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { rupees } from '@/lib/money';

/** Categorical colours in a fixed order (validated for colour-blind separation); the 8th slot is "Other" in grey. */
const LIGHT = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2'];
const DARK = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef'];
const OTHER = '#9AA0A6';

export type Slice = { label: string; value: number; color: string };

/** Top 7 categories by amount; the rest fold into "Other". Colours follow the category's place in the list. */
export function slices(data: Record<string, number>, dark: boolean): Slice[] {
  const pal = dark ? DARK : LIGHT;
  const rows = Object.entries(data).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const top = rows.slice(0, 7).map(([label, value], i) => ({ label, value, color: pal[i] }));
  const rest = rows.slice(7).reduce((s, [, v]) => s + v, 0);
  return rest > 0 ? [...top, { label: 'Other', value: rest, color: OTHER }] : top;
}

function arc(cx: number, cy: number, r: number, a0: number, a1: number) {
  const p = (a: number) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  return `M ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1}`;
}

/**
 * Donut chart with a legend that doubles as the table (name, amount, share). Tap a slice or a row to pick it;
 * the centre then shows that category instead of the total.
 */
export function Pie({ data, total, centreLabel, size = 220 }: { data: Slice[]; total: number; centreLabel: string; size?: number }) {
  const { colors } = useAuth();
  const [pick, setPick] = useState<number | null>(null);
  const sum = data.reduce((s, d) => s + d.value, 0);
  const stroke = size * 0.16;
  const r = size / 2 - stroke / 2 - 4;
  const c = size / 2;
  const gap = data.length > 1 ? 2 / r : 0;   // 2px surface gap between slices
  let a = -Math.PI / 2;
  const arcs = data.map((d, i) => {
    const span = sum ? (d.value / sum) * Math.PI * 2 : 0;
    const seg = { i, d, a0: a + gap / 2, a1: a + span - gap / 2 };
    a += span;
    return seg;
  });
  const chosen = pick !== null ? data[pick] : null;
  if (!sum) return <T muted>Nothing yet this month.</T>;
  return (
    <View>
      <View style={{ alignItems: 'center' }} accessibilityRole="image" accessibilityLabel={`${centreLabel}: ${data.map((d) => `${d.label} ${Math.round((d.value / sum) * 100)}%`).join(', ')}`}>
        <Svg width={size} height={size}>
          <G>
            {data.length === 1
              ? <Circle cx={c} cy={c} r={r} stroke={data[0].color} strokeWidth={stroke} fill="none" onPress={() => setPick(pick === 0 ? null : 0)} />
              : arcs.map(({ i, d, a0, a1 }) => (
                <Path key={d.label} d={arc(c, c, r, a0, Math.max(a0 + 0.001, a1))} stroke={d.color} strokeWidth={pick === i ? stroke + 8 : stroke} fill="none"
                  opacity={pick === null || pick === i ? 1 : 0.35} onPress={() => setPick(pick === i ? null : i)} />
              ))}
          </G>
          <SvgText x={c} y={c - 6} fontSize={12} fontFamily="Inter_400Regular" fill={colors.muted} textAnchor="middle">{chosen ? chosen.label : centreLabel}</SvgText>
          <SvgText x={c} y={c + 16} fontSize={19} fontFamily="PlusJakartaSans_800ExtraBold" fill={colors.text} textAnchor="middle">{rupees(chosen ? chosen.value : total, { decimals: false })}</SvgText>
          {chosen ? <SvgText x={c} y={c + 34} fontSize={12} fontFamily="Inter_400Regular" fill={colors.muted} textAnchor="middle">{Math.round((chosen.value / sum) * 100)}%</SvgText> : null}
        </Svg>
      </View>
      <View style={{ marginTop: 8 }}>
        {data.map((d, i) => (
          <Pressable key={d.label} accessibilityRole="button" accessibilityLabel={`${d.label}, ${rupees(d.value)}, ${Math.round((d.value / sum) * 100)} percent`} onPress={() => setPick(pick === i ? null : i)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7, borderRadius: 8, paddingHorizontal: 6, backgroundColor: pick === i ? colors.neutralSoft : 'transparent' }}>
            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: d.color }} />
            <T size={14} style={{ flex: 1 }}>{d.label}</T>
            <T size={13} muted style={{ width: 44, textAlign: 'right' }}>{Math.round((d.value / sum) * 100)}%</T>
            <T size={14} weight="700" style={{ minWidth: 86, textAlign: 'right' }}>{rupees(d.value, { decimals: false })}</T>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

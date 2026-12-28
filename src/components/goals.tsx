import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';

import { Button, ErrorNote, Field, IconButton, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { NATIVE, useReducedMotion } from '@/lib/motion';

/** ₹ in the Indian way, short: ₹950, ₹15,237, ₹2.5 L, ₹1.2 Cr. */
export function shortRupees(paise: number | null | undefined): string {
  const v = Math.round((paise ?? 0) / 100);
  const a = Math.abs(v);
  const s = v < 0 ? '−' : '';
  const trim = (n: number) => (Math.round(n * 10) / 10).toString();
  if (a >= 1_00_00_000) return `${s}₹${trim(a / 1_00_00_000)} Cr`;
  if (a >= 1_00_000) return `${s}₹${trim(a / 1_00_000)} L`;
  return `${s}₹${a.toLocaleString('en-IN')}`;
}

/** Smooth curve through the points (Catmull-Rom as cubic Béziers). */
function curve(pts: [number, number][]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M${pts[0][0]},${pts[0][1]}`;
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

/**
 * One series as a soft area under a smooth 2px line, with a ringed dot on the highlighted point (the last by
 * default). Fits the width it is given. Values with no spread draw a flat line in the middle.
 */
export function AreaTrend({ values, color, height = 90, mark, ring = '#FFFFFF', fillOpacity = 0.28, label }: {
  values: number[]; color: string; height?: number; mark?: number; ring?: string; fillOpacity?: number; label: string;
}) {
  const [w, setW] = useState(0);
  const id = React.useId().replace(/:/g, '');
  const max = Math.max(...values, 0);
  const min = Math.min(...values, 0);
  const pad = 8;
  const span = max - min || 1;
  const pts: [number, number][] = values.map((v, i) => [
    values.length === 1 ? w / 2 : pad + (i * (w - pad * 2)) / (values.length - 1),
    max === min ? height / 2 : pad + (1 - (v - min) / span) * (height - pad * 2),
  ]);
  const line = curve(pts);
  const at = pts[mark ?? pts.length - 1];
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height }} accessible accessibilityLabel={label}>
      {w > 0 && pts.length ? (
        <Svg width={w} height={height}>
          <Defs>
            <SvgGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={fillOpacity} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </SvgGradient>
          </Defs>
          {pts.length > 1 ? <Path d={`${line} L${pts[pts.length - 1][0]},${height} L${pts[0][0]},${height} Z`} fill={`url(#g${id})`} /> : null}
          <Path d={line} stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" />
          {at ? <Circle cx={at[0]} cy={at[1]} r={5} fill={color} stroke={ring} strokeWidth={2.5} /> : null}
        </Svg>
      ) : null}
    </View>
  );
}

/** A progress track that fills from the left when it shows. */
export function Progress({ pct, color, track, height = 10, gradient }: { pct: number; color: string; track: string; height?: number; gradient?: readonly [string, string] }) {
  const still = useReducedMotion();
  const [v] = useState(() => new Animated.Value(0));
  const to = Math.max(0, Math.min(100, pct)) / 100;
  useEffect(() => {
    if (still) { v.setValue(to); return; }
    const a = Animated.timing(v, { toValue: to, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE });
    a.start();
    return () => a.stop();
  }, [v, to, still]);
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }} accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}>
      <Animated.View style={{ height, width: '100%', borderRadius: height / 2, transformOrigin: 'left', transform: [{ scaleX: v }] }}>
        {gradient ? <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1, borderRadius: height / 2 }} />
          : <View style={{ flex: 1, backgroundColor: color, borderRadius: height / 2 }} />}
      </Animated.View>
    </View>
  );
}

/** A sheet to set a monthly amount (sales target, savings target), with Remove when one is set. */
export function AmountSheet({ open, title, text, current, onClose, onSave }: {
  open: boolean; title: string; text: string; current: number | null; onClose: () => void; onSave: (rupees: number) => Promise<void>;
}) {
  const { colors } = useAuth();
  const insets = useSafeAreaInsets();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async (r: number) => {
    setBusy(true); setError(null);
    try { await onSave(r); setValue(''); onClose(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  const n = parseFloat(value.replace(/[^0-9.]/g, ''));
  return (
    <Modal visible={open} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={onClose} accessibilityLabel="Close" />
        <View style={{ backgroundColor: colors.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, paddingBottom: insets.bottom + 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
            <T size={19} weight="800" style={{ flex: 1 }}>{title}</T>
            <IconButton icon="close" label="Close" onPress={onClose} />
          </View>
          <T muted size={13} style={{ marginBottom: 12 }}>{text}</T>
          <Field label="Amount for the month (₹)" value={value} onChangeText={setValue} keyboardType="decimal-pad" autoFocus
            placeholder={current ? String(Math.round(current / 100)) : 'e.g. 50000'} />
          {error ? <ErrorNote message={error} /> : null}
          <Button title="Save" icon="checkmark" busy={busy} disabled={!(n > 0)} onPress={() => save(n)} />
          {current ? <Button title="Remove target" kind="ghost" disabled={busy} onPress={() => save(0)} style={{ marginTop: 8 }} /> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

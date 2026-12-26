import { Ionicons } from '@expo/vector-icons';
import { BlurTargetView, BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useColors } from '@/lib/auth';
import { font } from '@/lib/fonts';
import { Appear, PressScale } from '@/lib/motion';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

// The backdrops on screen, newest last: a frosted card blurs the backdrop of its own screen (Android needs to be told which view).
type TargetRef = React.RefObject<React.ComponentRef<typeof View> | null>;
const backdrops: TargetRef[] = [];
const ANDROID_BLUR = Platform.OS === 'android';
function newBackdrop(): TargetRef {
  const r = React.createRef<React.ComponentRef<typeof View>>();
  backdrops.push(r);
  return r;
}

/** The background behind every screen: white, with a faint wash of the shop's colour at the top. */
export function Backdrop() {
  const c = useColors();
  // Registered when first rendered, so cards rendered after it on the same screen find it.
  const [ref] = useState(newBackdrop);
  useEffect(() => () => { const i = backdrops.indexOf(ref); if (i >= 0) backdrops.splice(i, 1); }, [ref]);
  const glows = [
    { cx: '0%', cy: '0%', r: '70%', color: c.blobs[0] },
    { cx: '100%', cy: '8%', r: '55%', color: c.blobs[1] },
    { cx: '50%', cy: '100%', r: '60%', color: c.blobs[2] },
  ];
  const art = (
    <>
      <LinearGradient colors={c.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          {glows.map((g, i) => (
            <RadialGradient key={i} id={`glow${i}`} cx={g.cx} cy={g.cy} rx={g.r} ry={g.r} fx={g.cx} fy={g.cy} gradientUnits="objectBoundingBox">
              <Stop offset="0" stopColor={g.color} stopOpacity={1} />
              <Stop offset="1" stopColor={g.color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {glows.map((_, i) => <Rect key={i} x="0" y="0" width="100%" height="100%" fill={`url(#glow${i})`} />)}
      </Svg>
    </>
  );
  return ANDROID_BLUR
    ? <BlurTargetView ref={ref} style={StyleSheet.absoluteFill} pointerEvents="none">{art}</BlurTargetView>
    : <View style={StyleSheet.absoluteFill} pointerEvents="none">{art}</View>;
}

/** Real blur behind a panel. On Android it blurs the screen's backdrop (Android 12+; older phones get plain frosted white). */
export function Frost({ target, intensity = 40 }: { target?: TargetRef | null; intensity?: number }) {
  const c = useColors();
  if (ANDROID_BLUR && !target) return null;
  return (
    <BlurView intensity={intensity} tint={c.dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill}
      {...(ANDROID_BLUR ? { blurTarget: target!, blurMethod: 'dimezisBlurViewSdk31Plus' as const, blurReductionFactor: 3 } : {})} />
  );
}

type ScreenProps = {
  children: React.ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  padded?: boolean;
  edges?: ('top' | 'bottom')[];
  footer?: React.ReactNode;
};

export function Screen({ children, scroll = true, refreshing, onRefresh, padded = true, edges = [], footer }: ScreenProps) {
  const c = useColors();
  const body = scroll ? (
    <ScrollView contentContainerStyle={[padded && s.pad, { paddingBottom: 32 }]} keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={c.brandText} /> : undefined}>
      {children}
    </ScrollView>
  ) : <View style={[{ flex: 1 }, padded && s.pad]}>{children}</View>;
  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <SafeAreaView style={{ flex: 1 }} edges={edges}>
        {body}
        {footer}
      </SafeAreaView>
    </View>
  );
}

/**
 * Frosted glass panel: blurs what is behind it, white on top, soft shadow; slides in when it first shows.
 * Rows of long lists pass blur={false} (same look on white, smoother scrolling).
 */
export function Glass({ children, style, strong, padded = true, blur = true, appear = true }: {
  children: React.ReactNode; style?: StyleProp<ViewStyle>; strong?: boolean; padded?: boolean; blur?: boolean; appear?: boolean;
}) {
  const c = useColors();
  const [target] = useState(() => backdrops[backdrops.length - 1] ?? null);
  const panel = (
    <View style={[s.glassWrap, { borderColor: c.border, boxShadow: c.shadow }, style]}>
      <View style={[StyleSheet.absoluteFill, s.clip]}>
        {blur ? <Frost target={target} /> : null}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: strong || !blur ? c.glassStrong : c.glass }]} />
      </View>
      <View style={padded ? s.glassPad : undefined}>{children}</View>
    </View>
  );
  return appear ? <Appear>{panel}</Appear> : panel;
}

export function T({ children, style, muted, size = 15, weight, numberOfLines, color }: {
  children: React.ReactNode; style?: StyleProp<TextStyle>; muted?: boolean; size?: number; weight?: TextStyle['fontWeight']; numberOfLines?: number; color?: string;
}) {
  const c = useColors();
  // A weight given in style (fontWeight) picks the matching Raleway file too.
  const w = (StyleSheet.flatten(style)?.fontWeight as TextStyle['fontWeight']) ?? weight;
  return <Text numberOfLines={numberOfLines} style={[{ color: color ?? (muted ? c.muted : c.text), fontSize: size }, style, font(w), { fontWeight: undefined }]}>{children}</Text>;
}

export function H({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <T size={22} weight="700" style={[{ marginBottom: 4 }, style]}>{children}</T>;
}

export function Section({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: 18 }}>
      <View style={s.sectionHead}><T size={13} weight="700" muted style={{ textTransform: 'uppercase', letterSpacing: 0.8 }}>{title}</T>{right}</View>
      {children}
    </View>
  );
}

type BtnProps = { title: string; onPress?: () => void; icon?: IconName; kind?: 'primary' | 'ghost' | 'danger'; disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle>; small?: boolean };

export function Button({ title, onPress, icon, kind = 'primary', disabled, busy, style, small }: BtnProps) {
  const c = useColors();
  const bg = kind === 'primary' ? c.brand : kind === 'danger' ? c.danger : c.glassStrong;
  const fg = kind === 'ghost' ? c.text : '#fff';
  return (
    <PressScale accessibilityRole="button" accessibilityLabel={title} onPress={onPress} disabled={disabled || busy}
      style={[s.btn, small && s.btnSmall, { backgroundColor: bg, borderColor: kind === 'ghost' ? c.border : bg, opacity: disabled ? 0.5 : 1 },
        kind === 'primary' && !disabled ? { boxShadow: `0 6px 16px ${c.brand}40` } : kind === 'ghost' ? { boxShadow: c.shadowSmall } : null, style]}>
      {busy ? <ActivityIndicator color={fg} /> : icon ? <Ionicons name={icon} size={small ? 16 : 18} color={fg} /> : null}
      <Text style={[{ color: fg, fontSize: small ? 12 : 14, letterSpacing: 0.6, textTransform: 'uppercase' }, font('700')]}>{title}</Text>
    </PressScale>
  );
}

export function IconButton({ icon, onPress, label, color, size = 22 }: { icon: IconName; onPress: () => void; label: string; color?: string; size?: number }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={10} style={({ pressed }) => [s.iconBtn, { opacity: pressed ? 0.6 : 1 }]}>
      <Ionicons name={icon} size={size} color={color ?? c.text} />
    </Pressable>
  );
}

export function Field({ label, error, hint, style, ...props }: TextInputProps & { label?: string; error?: string; hint?: string }) {
  const c = useColors();
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? <T size={13} weight="600" style={{ marginBottom: 6 }}>{label}</T> : null}
      <TextInput placeholderTextColor={c.muted} accessibilityLabel={label} {...props}
        style={[s.input, { backgroundColor: c.input, borderColor: error ? c.danger : c.line, color: c.text }, font('500'), style]} />
      {error ? <T size={12} color={c.danger} style={{ marginTop: 4 }}>{error}</T> : hint ? <T size={12} muted style={{ marginTop: 4 }}>{hint}</T> : null}
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <PressScale onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!active }} scaleTo={0.93}
      style={[s.chip, { backgroundColor: active ? c.brand : c.glassStrong, borderColor: active ? c.brand : c.border, boxShadow: active ? `0 4px 12px ${c.brand}38` : c.shadowSmall }]}>
      <Text style={[{ color: active ? '#fff' : c.text, fontSize: 13 }, font('600')]}>{label}</Text>
    </PressScale>
  );
}

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'good' | 'warn' | 'bad' | 'brand' }) {
  const c = useColors();
  const map = { neutral: [c.glassStrong, c.muted], good: ['rgba(16,185,129,0.16)', c.good], warn: ['rgba(245,158,11,0.18)', c.warn], bad: ['rgba(220,38,38,0.14)', c.danger], brand: [c.brandSoft, c.brand] } as const;
  const [bg, fg] = map[tone];
  return <View style={[s.badge, { backgroundColor: bg }]}><Text style={[{ color: fg, fontSize: 11 }, font('700')]}>{label}</Text></View>;
}

export function Row({ title, subtitle, right, onPress, icon, image }: { title: string; subtitle?: string; right?: React.ReactNode; onPress?: () => void; icon?: IconName; image?: React.ReactNode }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [s.row, { borderBottomColor: c.line, opacity: pressed ? 0.7 : 1 }]}>
      {image ?? (icon ? <View style={[s.rowIcon, { backgroundColor: c.brandSoft }]}><Ionicons name={icon} size={18} color={c.brandText} /></View> : null)}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T weight="600" numberOfLines={1}>{title}</T>
        {subtitle ? <T size={13} muted numberOfLines={2}>{subtitle}</T> : null}
      </View>
      {right}
      {onPress ? <Ionicons name="chevron-forward" size={16} color={c.muted} /> : null}
    </Pressable>
  );
}

export function Empty({ icon, title, text, action }: { icon: IconName; title: string; text?: string; action?: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 36, gap: 8 }}>
      <Ionicons name={icon} size={40} color={c.muted} />
      <T weight="700" size={16}>{title}</T>
      {text ? <T muted style={{ textAlign: 'center', maxWidth: 300 }}>{text}</T> : null}
      {action}
    </View>
  );
}

export function Loading() {
  const c = useColors();
  return <View style={{ padding: 40, alignItems: 'center' }}><ActivityIndicator color={c.brandText} size="large" /></View>;
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const c = useColors();
  return (
    <Glass style={{ borderColor: 'rgba(220,38,38,0.35)' }}>
      <T color={c.danger} weight="600">{message}</T>
      {onRetry ? <Button title="Try again" kind="ghost" small onPress={onRetry} style={{ marginTop: 10, alignSelf: 'flex-start' }} /> : null}
    </Glass>
  );
}

/** The web build's switch takes its knob colour from a web-only prop. */
export const WEB_SWITCH = { activeThumbColor: '#ffffff' } as object;

/** An on/off switch in the shop's colour, with a label (and an optional line under it). */
export function Toggle({ label, value, onChange, hint, disabled }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string; disabled?: boolean }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12, opacity: disabled ? 0.5 : 1 }}>
      <View style={{ flex: 1 }}>
        <T>{label}</T>
        {hint ? <T size={12} muted style={{ marginTop: 2 }}>{hint}</T> : null}
      </View>
      <Switch value={value} onValueChange={onChange} disabled={disabled} accessibilityLabel={label}
        trackColor={{ true: c.brand, false: '#d4d4d8' }} thumbColor="#ffffff" {...WEB_SWITCH} ios_backgroundColor="#d4d4d8" />
    </View>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: string }) {
  const c = useColors();
  return (
    <Glass style={{ flex: 1, minWidth: 100 }}>
      <T size={12} muted weight="600" style={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>{label}</T>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[{ marginTop: 4, fontSize: 22, color: tone ?? c.text }, font('800')]}>{value}</Text>
      {hint ? <T size={12} muted style={{ marginTop: 2 }}>{hint}</T> : null}
    </Glass>
  );
}

const s = StyleSheet.create({
  pad: { padding: 16 },
  glassWrap: { borderRadius: 20, borderWidth: 1, marginBottom: 12 },
  clip: { borderRadius: 20, overflow: 'hidden' },
  glassPad: { padding: 16 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, paddingHorizontal: 4 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, borderWidth: 1, paddingVertical: 13, paddingHorizontal: 18 },
  btnSmall: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10 },
  iconBtn: { padding: 6 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: Platform.OS === 'ios' ? 13 : 10, fontSize: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, marginRight: 8, marginBottom: 8 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, alignSelf: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  rowIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});

import { BlurTargetView, BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { useColors } from '@/lib/auth';
import { font } from '@/lib/fonts';
import { Appear, PressScale } from '@/lib/motion';
import { fs, MAX_TEXT_SCALE } from '@/lib/scale';
import { Icon, type IconName } from './Icon';

export type { IconName };

// The backdrops on screen, newest last: a frosted card blurs the backdrop of its own screen (Android needs to be told which view).
type TargetRef = React.RefObject<React.ComponentRef<typeof View> | null>;
const backdrops: TargetRef[] = [];
const ANDROID_BLUR = Platform.OS === 'android';
function newBackdrop(): TargetRef {
  const r = React.createRef<React.ComponentRef<typeof View>>();
  backdrops.push(r);
  return r;
}

/** The background behind every screen: a soft coral–peach–sky wash with glowing colour blobs (deep navy at night). */
export function Backdrop() {
  const c = useColors();
  // Registered when first rendered, so panels rendered after it on the same screen find it.
  const [ref] = useState(newBackdrop);
  useEffect(() => () => { const i = backdrops.indexOf(ref); if (i >= 0) backdrops.splice(i, 1); }, [ref]);
  const art = (
    <View style={StyleSheet.absoluteFill}>
      <LinearGradient colors={c.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 180" preserveAspectRatio="xMidYMid slice">
        <Defs>
          {c.blobs.map((col, i) => (
            <RadialGradient key={i} id={`blob${i}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={col} stopOpacity={1} /><Stop offset="1" stopColor={col} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        <Circle cx="92" cy="12" r="48" fill="url(#blob0)" />
        <Circle cx="4" cy="86" r="52" fill="url(#blob1)" />
        <Circle cx="88" cy="168" r="50" fill="url(#blob2)" />
      </Svg>
    </View>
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

/**
 * The yellow header at the top of a main screen: title in dark brown, optional buttons on the right and a row below it
 * (search, chips). At night it is deep brown with a yellow line.
 */
export function TopBar({ title, subtitle, left, right, children, inset = true }: { title?: string; subtitle?: string; left?: React.ReactNode; right?: React.ReactNode; children?: React.ReactNode; inset?: boolean }) {
  const c = useColors();
  const top = useSafeAreaInsets().top;
  return (
    <LinearGradient colors={c.barGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={[s.topBar, { paddingTop: (inset ? top : 0) + 10, borderBottomLeftRadius: 22, borderBottomRightRadius: 22, boxShadow: c.dark ? `inset 0 -2px 0 ${c.appBarLine}` : '0 6px 18px rgba(255,54,84,0.25)' }]}>
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
          {left}
          <View style={{ flex: 1, minWidth: 0 }}>
            {subtitle ? <T size={12} weight="500" color={c.onAppBar} style={{ opacity: 0.78 }} numberOfLines={1}>{subtitle}</T> : null}
            <T size={22} weight="800" color={c.onAppBar} numberOfLines={1}>{title}</T>
          </View>
          {right}
        </View>
      ) : null}
      {children ? <View style={{ marginTop: title ? 10 : 0 }}>{children}</View> : null}
    </LinearGradient>
  );
}

/** A white search pill (in the yellow header or on the page). */
export function SearchBox({ value, onChangeText, placeholder, label, onSubmit, right }: { value: string; onChangeText: (v: string) => void; placeholder: string; label: string; onSubmit?: () => void; right?: React.ReactNode }) {
  const c = useColors();
  const [focus, setFocus] = useState(false);
  return (
    <View style={[s.search, { backgroundColor: c.dark ? 'rgba(255,255,255,0.08)' : '#FFFFFF', borderColor: focus ? c.brand : c.dark ? c.border : 'transparent' },
      focus ? { boxShadow: `0 0 0 4px ${c.brand}26` } : { boxShadow: '0 1px 3px rgba(27,37,64,0.12)' }]}>
      <Icon name="search" size={20} color={c.muted} />
      <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={c.placeholder} autoCorrect={false}
        onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onSubmitEditing={onSubmit} returnKeyType="search"
        style={[{ flex: 1, color: c.text, fontSize: fs(15), paddingVertical: 10 }, font('400')]} accessibilityLabel={label} />
      {value ? <IconButton icon="close-circle" label="Clear search" onPress={() => onChangeText('')} size={18} color={c.muted} /> : null}
      {right}
    </View>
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
  /** Shown above the content, outside the scroll (e.g. a TopBar). */
  header?: React.ReactNode;
};

export function Screen({ children, scroll = true, refreshing, onRefresh, padded = true, edges = [], footer, header }: ScreenProps) {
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
      {header}
      <SafeAreaView style={{ flex: 1 }} edges={edges}>
        {body}
        {footer}
      </SafeAreaView>
    </View>
  );
}

/**
 * A card: white, 8px corners, a sandal border and a soft shadow; rises in when it first shows.
 * (blur and strong are kept for callers; cards are solid white in this look.)
 */
export function Glass({ children, style, padded = true, appear = true, strong, blur }: {
  children: React.ReactNode; style?: StyleProp<ViewStyle>; strong?: boolean; padded?: boolean; blur?: boolean; appear?: boolean;
}) {
  const c = useColors();
  // Real blur on iOS and the web for every card; on Android only for strong panels (blurring many cards is slow there).
  const frosted = blur ?? (!ANDROID_BLUR || !!strong);
  const panel = (
    <View style={[s.glassWrap, { backgroundColor: strong ? c.glassStrong : c.glass, borderColor: c.glassEdge, boxShadow: c.shadow, borderRadius: c.radius }, style]}>
      {frosted ? <View style={[StyleSheet.absoluteFill, { borderRadius: c.radius, overflow: 'hidden' }]} pointerEvents="none"><Frost target={backdrops[backdrops.length - 1]} intensity={strong ? 50 : 35} /></View> : null}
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
  const own = StyleSheet.flatten(style)?.fontSize;
  return <Text numberOfLines={numberOfLines} maxFontSizeMultiplier={MAX_TEXT_SCALE}
    style={[{ color: color ?? (muted ? c.muted : c.text), fontSize: fs(size) }, style, own ? { fontSize: fs(own) } : null, font(w), { fontWeight: undefined }]}>{children}</Text>;
}

export function H({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <T size={22} weight="700" style={[{ marginBottom: 4 }, style]}>{children}</T>;
}

/** The small colour bar before a section title. */
function SectionMark() {
  const c = useColors();
  return <View style={{ width: 4, height: 14, borderRadius: 2, backgroundColor: c.brand }} />;
}

export function Section({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: 18 }}>
      <View style={s.sectionHead}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <SectionMark />
          <T size={13} weight="700" muted style={{ textTransform: 'uppercase', letterSpacing: 0.8 }}>{title}</T>
        </View>
        {right}
      </View>
      {children}
    </View>
  );
}

type BtnProps = { title: string; onPress?: () => void; icon?: IconName; kind?: 'primary' | 'secondary' | 'ghost' | 'danger'; disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle>; small?: boolean };

/**
 * Pill buttons in Plus Jakarta Sans bold. primary: amber with dark brown text and a soft amber glow (Pay, Save, Buy now);
 * secondary: sandalwood with white text; ghost: white with a sandal outline; danger: red.
 */
export function Button({ title, onPress, icon, kind = 'primary', disabled, busy, style, small }: BtnProps) {
  const c = useColors();
  const bg = kind === 'primary' ? c.cta : kind === 'secondary' ? c.brand : kind === 'danger' ? (c.dark ? '#93000A' : c.danger) : c.surface;
  const fg = kind === 'primary' ? c.onCta : kind === 'ghost' ? c.text : '#fff';
  return (
    <PressScale accessibilityRole="button" accessibilityLabel={title} onPress={onPress} disabled={disabled || busy} scaleTo={0.96}
      style={[s.btn, small && s.btnSmall, { backgroundColor: bg, borderColor: kind === 'ghost' ? c.border : bg, opacity: disabled ? 0.5 : 1 },
        kind === 'primary' && !disabled ? { boxShadow: `0 2px 4px ${c.cta}33, 0 8px 20px ${c.cta}55` } : kind === 'ghost' ? { boxShadow: c.dark ? 'none' : '0 1px 3px rgba(0,0,0,0.06)' } : null, style]}>
      {busy ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={small ? 16 : 20} color={fg} /> : null}
      <Text maxFontSizeMultiplier={MAX_TEXT_SCALE} numberOfLines={2} style={[{ color: fg, fontSize: fs(small ? 13 : 15), textAlign: 'center', flexShrink: 1 }, font('700')]}>{title}</Text>
    </PressScale>
  );
}

export function IconButton({ icon, onPress, label, color, size = 22 }: { icon: IconName; onPress: () => void; label: string; color?: string; size?: number }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={10} style={({ pressed }) => [s.iconBtn, { opacity: pressed ? 0.6 : 1 }]}>
      <Icon name={icon} size={size} color={color ?? c.text} />
    </Pressable>
  );
}

/** A text box: white, 8px corners, sandal border; on focus a brown border and a soft brown ring. */
export function Field({ label, error, hint, style, onFocus, onBlur, ...props }: TextInputProps & { label?: string; error?: string; hint?: string }) {
  const c = useColors();
  const [focus, setFocus] = useState(false);
  // Layout (flex, width) belongs to the whole field, so two fields can share a row; the rest styles the box.
  const { flex, flexGrow, flexShrink, flexBasis, width, minWidth, maxWidth, alignSelf, ...box } = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  return (
    <View style={{ marginBottom: 12, flex, flexGrow, flexShrink, flexBasis, width, minWidth, maxWidth, alignSelf }}>
      {label ? <T size={13} weight="700" style={{ marginBottom: 6 }}>{label}</T> : null}
      <TextInput placeholderTextColor={c.placeholder} accessibilityLabel={label} {...props}
        onFocus={(e) => { setFocus(true); onFocus?.(e); }} onBlur={(e) => { setFocus(false); onBlur?.(e); }}
        style={[s.input, { backgroundColor: c.input, borderColor: error ? c.danger : focus ? c.brand : c.border, color: c.text },
          focus ? { boxShadow: `0 0 0 4px ${c.brand}26` } : null, font('400'), box]} />
      {error ? <T size={12} color={c.danger} style={{ marginTop: 4 }}>{error}</T> : hint ? <T size={12} muted style={{ marginTop: 4 }}>{hint}</T> : null}
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <PressScale onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!active }} scaleTo={0.93}
      style={[s.chip, { backgroundColor: active ? (c.dark ? c.brandText : c.brand) : c.surface, borderColor: active ? (c.dark ? c.brandText : c.brand) : c.border }]}>
      <Text style={[{ color: active ? (c.dark ? '#1B2540' : '#fff') : c.text, fontSize: fs(13) }, font('700')]}>{label}</Text>
    </PressScale>
  );
}

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'good' | 'warn' | 'bad' | 'brand' }) {
  const c = useColors();
  const map = { neutral: [c.neutralSoft, c.muted], good: ['rgba(56,142,60,0.14)', c.good], warn: [c.dark ? 'rgba(253,189,153,0.14)' : '#FFE9D9', c.warn], bad: ['rgba(186,26,26,0.12)', c.danger], brand: [c.brandChip, c.brandText] } as const;
  const [bg, fg] = map[tone];
  return <View style={[s.badge, { backgroundColor: bg }]}><Text style={[{ color: fg, fontSize: fs(11) }, font('700')]}>{label}</Text></View>;
}

export function Row({ title, subtitle, right, onPress, icon, image }: { title: string; subtitle?: string; right?: React.ReactNode; onPress?: () => void; icon?: IconName; image?: React.ReactNode }) {
  const c = useColors();
  return (
    <PressScale onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} scaleTo={0.98}
      style={[s.row, { borderBottomColor: c.line }]}>
      {image ?? (icon ? <View style={[s.rowIcon, { backgroundColor: c.brandSoft, boxShadow: c.dark ? 'none' : `0 2px 6px ${c.brand}22` }]}><Icon name={icon} size={18} color={c.brandText} /></View> : null)}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T weight="600" numberOfLines={1}>{title}</T>
        {subtitle ? <T size={13} muted numberOfLines={2}>{subtitle}</T> : null}
      </View>
      {right}
      {onPress ? <Icon name="chevron-forward" size={16} color={c.muted} /> : null}
    </PressScale>
  );
}

export function Empty({ icon, title, text, action }: { icon: IconName; title: string; text?: string; action?: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 36, gap: 8 }}>
      <Icon name={icon} size={40} color={c.muted} />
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
    <Glass style={{ borderColor: 'rgba(186,26,26,0.35)' }}>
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
        trackColor={{ true: c.brand, false: c.track }} thumbColor="#ffffff" {...WEB_SWITCH} ios_backgroundColor={c.track} />
    </View>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: string }) {
  const c = useColors();
  return (
    <Glass style={{ flex: 1, minWidth: 100, overflow: 'hidden' }}>
      <LinearGradient colors={statTint(label, c.dark)} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} pointerEvents="none" />
      <T size={12} muted weight="600" style={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>{label}</T>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[{ marginTop: 4, fontSize: fs(24), color: tone ?? c.text }, font('800')]}>{value}</Text>
      {hint ? <T size={12} muted style={{ marginTop: 2 }}>{hint}</T> : null}
    </Glass>
  );
}

/** A soft colour wash for each stat tile, picked from its label so the same tile keeps its colour. */
const TINTS = ['#FA384A', '#257de0', '#00b894', '#f2a600', '#6a4ce2', '#f47230'];
function statTint(label: string, dark: boolean): [string, string] {
  let h = 0;
  for (const ch of label) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const col = TINTS[h % TINTS.length];
  return [col + (dark ? '40' : '22'), col + '00'];
}

const s = StyleSheet.create({
  pad: { padding: 16 },
  topBar: { paddingHorizontal: 16, paddingBottom: 12 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 999, borderWidth: 1, paddingHorizontal: 14 },
  glassWrap: { borderRadius: 18, borderWidth: 1, marginBottom: 12 },
  glassPad: { padding: 16 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, paddingHorizontal: 4 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, borderWidth: 1, paddingVertical: 13, paddingHorizontal: 22 },
  btnSmall: { paddingVertical: 8, paddingHorizontal: 14 },
  iconBtn: { padding: 6 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: Platform.OS === 'ios' ? 13 : 10, fontSize: fs(16) },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, marginRight: 8, marginBottom: 8 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, alignSelf: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  rowIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});

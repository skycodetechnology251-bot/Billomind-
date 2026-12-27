import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GoogleButton, GoogleG } from '@/components/GoogleButton';
import { Icon, type IconName } from '@/components/Icon';
import { LogoMark } from '@/components/Logo';
import { Select } from '@/components/Select';
import { Backdrop, Button, ErrorNote, Field, Glass, Loading, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { storage } from '@/lib/storage';

type Options = { types: { key: string; label: string; hint: string | null }[]; states: Record<string, string>; countries?: string[]; trial_days: number };
type Mode = 'business' | 'personal' | 'join';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n: number) => String(n).padStart(2, '0');

function Choice({ icon, title, text, onPress }: { icon: IconName; title: string; text: string; onPress: () => void }) {
  const { colors } = useAuth();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 14, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface, marginBottom: 12 }}>
      <View style={{ width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brandSoft }}><Icon name={icon} size={28} color={colors.brandText} /></View>
      <View style={{ flex: 1 }}><T size={17} weight="800">{title}</T><T size={13} muted>{text}</T></View>
      <Icon name="chevron-forward" size={22} color={colors.muted} />
    </Pressable>
  );
}

/**
 * Create an account in the app. First: for a business, for personal use, or joining a family with a code.
 * Business: shop name and type, the owner (name, date of birth, mobile), the place from the phone's location
 * (city, state, country), GSTIN (optional) and the full address. Then email and password, or Google.
 */
export default function SignUp() {
  const { signUp, signInWithGoogle, colors } = useAuth();
  const insets = useSafeAreaInsets();
  const p = useLocalSearchParams<{ gEmail?: string; gName?: string; gTicket?: string }>();
  const [g, setG] = useState(p.gTicket ? { email: String(p.gEmail ?? ''), name: String(p.gName ?? ''), ticket: String(p.gTicket) } : null);
  const [mode, setMode] = useState<Mode | null>(null);
  const [opts, setOpts] = useState<Options | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [f, setF] = useState({ shop: '', type: '', name: g?.name ?? '', day: '', month: '', year: '', phone: '', city: '', state: '', country: 'India', pincode: '',
    gstin: '', address: '', email: '', password: '', password2: '', code: '', lat: null as number | null, lng: null as number | null });
  const [gps, setGps] = useState<{ busy: boolean; note: string | null; cities: string[]; tried: boolean }>({ busy: false, note: null, cities: [], tried: false });
  const [busy, setBusy] = useState(false);
  const [gBusy, setGBusy] = useState(false);
  const [err, setErr] = useState<ApiError | null>(null);
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));

  const load = () => {
    api.get<Options>('/auth/signup').then(setOpts).catch((e) => setLoadErr(e instanceof ApiError && e.status === 404
      ? 'The BilloMind website needs its latest update before accounts can be made in the app.' : String(e instanceof Error ? e.message : e)));
  };
  useEffect(load, []);

  const stateOptions = useMemo(() => Object.entries(opts?.states ?? {}).map(([value, label]) => ({ value, label })), [opts]);
  const years = useMemo(() => { const y = new Date().getFullYear(); return Array.from({ length: 90 }, (_, i) => String(y - 10 - i)); }, []);

  /** The phone's location fills city, state, country and PIN code (the person can change them). */
  const locate = async () => {
    setGps((x) => ({ ...x, busy: true, note: null, tried: true }));
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) { setGps({ busy: false, note: 'Location is off for BilloMind — choose your city and state below.', cities: [], tried: true }); return; }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const places = await Location.reverseGeocodeAsync({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      const a = places[0];
      const stateCode = Object.entries(opts?.states ?? {}).find(([, n]) => a?.region && n.toLowerCase() === a.region.toLowerCase())?.[0] ?? '';
      const cities = [...new Set(places.flatMap((x) => [x.city, x.subregion, x.district]).filter((x): x is string => !!x))];
      setF((x) => ({ ...x, lat: pos.coords.latitude, lng: pos.coords.longitude, city: a?.city ?? cities[0] ?? x.city, state: stateCode || x.state, country: a?.country ?? x.country,
        pincode: a?.postalCode ?? x.pincode, address: x.address || [a?.name, a?.street, a?.district].filter(Boolean).join(', ') }));
      setGps({ busy: false, note: a ? `Found: ${[a.city, a.region].filter(Boolean).join(', ')}` : 'Could not read the place — choose below.', cities, tried: true });
    } catch {
      setGps({ busy: false, note: 'Could not get your location — choose your city and state below.', cities: [], tried: true });
    }
  };
  const choose = (m: Mode) => { setMode(m); if (m !== 'join' && !gps.tried) locate(); };

  const google = async () => {
    setGBusy(true); setErr(null);
    try { const r = await signInWithGoogle(); if (r && r !== 'signed-in') { setG(r); set({ name: f.name || r.name }); } }
    catch (e) { setErr(e instanceof ApiError ? e : new ApiError(String(e), 0)); } finally { setGBusy(false); }
  };

  const dob = f.year && f.month && f.day ? `${f.year}-${f.month}-${f.day}` : null;
  const signInOk = !!g || (f.email.includes('@') && f.password.length >= 8 && f.password === f.password2);
  const ready = signInOk && f.name.trim().length > 1 && (mode === 'join' ? f.code.trim().length >= 8 : !!f.state && (mode === 'personal' || (!!f.shop.trim() && !!f.type)));

  const submit = async () => {
    setBusy(true); setErr(null);
    try {
      await signUp({
        account_type: mode, name: f.name.trim(), phone: f.phone.trim() || null, date_of_birth: dob,
        ...(mode === 'join' ? { invite_code: f.code.trim() } : {
          state_code: f.state, city: f.city || null, country: f.country || null, pincode: f.pincode || null, latitude: f.lat, longitude: f.lng,
          ...(mode === 'business' ? { business_name: f.shop.trim(), business_types: [f.type], gstin: f.gstin.trim() || null, address: f.address.trim() || null } : {}),
        }),
        ...(g ? { google_ticket: g.ticket } : { email: f.email.trim(), password: f.password, password_confirmation: f.password2 }),
      });
      await storage.set('billomind.lastEmail', g ? g.email : f.email.trim());
    } catch (e) {
      setErr(e instanceof ApiError ? e : new ApiError(String(e), 0));
    } finally { setBusy(false); }
  };
  const fe = (k: string) => err?.field(k);
  const known = ['business_name', 'business_types', 'state_code', 'gstin', 'phone', 'name', 'email', 'password', 'invite_code', 'date_of_birth', 'address'];
  const otherErr = err && !known.some((k) => err.field(k));

  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 24 }}>
          <View style={{ backgroundColor: '#FF3654', paddingTop: insets.top + 24, paddingBottom: 64, paddingHorizontal: 20, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <LogoMark size={56} on="coral" />
              <View style={{ flex: 1 }}>
                <T color="#FFFFFF" size={22} weight="800">{mode === 'business' ? 'Your business' : mode === 'personal' ? 'Personal use' : mode === 'join' ? 'Join your family' : 'Create your account'}</T>
                <T color="#FFFFFF" size={13} style={{ opacity: 0.92 }}>{mode === 'personal' ? 'Free · income, expenses and grocery lists' : `Free${opts ? ` ${opts.trial_days}-day` : ''} trial · no card, no paperwork`}</T>
              </View>
            </View>
          </View>
          <View style={{ paddingHorizontal: 16, marginTop: -40 }}>
            {loadErr ? <ErrorNote message={loadErr} onRetry={() => { setLoadErr(null); load(); }} /> : null}
            {!opts && !loadErr ? <Glass strong><Loading /></Glass> : null}
            {opts && !mode ? (
              <Glass strong>
                <T weight="800" size={16} style={{ marginBottom: 12 }}>How will you use BilloMind?</T>
                <Choice icon="storefront" title="For business" text="Bills, stock, GST, staff — for your shop or office" onPress={() => choose('business')} />
                <Choice icon="home" title="For personal use" text="Daily income and expenses, grocery lists with family" onPress={() => choose('personal')} />
                <Pressable onPress={() => choose('join')} accessibilityRole="button" style={{ alignSelf: 'center', padding: 8 }}>
                  <T size={14} weight="700" color={colors.brandText}>I have a family invite code</T>
                </Pressable>
              </Glass>
            ) : null}
            {opts && mode ? (
              <>
                {mode === 'business' ? (
                  <Glass strong>
                    <T weight="800" size={16} style={{ marginBottom: 8 }}>Your shop</T>
                    <Field label="Shop name" value={f.shop} onChangeText={(v) => set({ shop: v })} maxLength={150} placeholder="e.g. Kovai Fresh Mart" error={fe('business_name')} />
                    <Select label="Shop type" value={f.type || null} onChange={(v) => set({ type: v })} options={opts.types.map((t) => ({ value: t.key, label: t.label, hint: t.hint }))} />
                    {fe('business_types') ? <T size={12} color={colors.danger}>{fe('business_types')}</T> : null}
                  </Glass>
                ) : null}
                {mode === 'join' ? (
                  <Glass strong>
                    <Field label="Family invite code" value={f.code} onChangeText={(v) => set({ code: v.toUpperCase() })} autoCapitalize="characters" maxLength={12} placeholder="ABCD-1234" error={fe('invite_code')}
                      hint="Ask the family owner: More → Family → Invite" />
                  </Glass>
                ) : null}
                <Glass strong>
                  <T weight="800" size={16} style={{ marginBottom: 8 }}>{mode === 'business' ? 'About you (the owner)' : 'About you'}</T>
                  <Field label="Full name" value={f.name} onChangeText={(v) => set({ name: v })} maxLength={100} autoComplete="name" error={fe('name')} />
                  <T size={13} weight="600" style={{ marginBottom: 6 }}>Date of birth</T>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <View style={{ flex: 1 }}><Select label="Day" value={f.day || null} onChange={(v) => set({ day: v })} options={Array.from({ length: 31 }, (_, i) => ({ value: pad(i + 1), label: String(i + 1) }))} placeholder="DD" /></View>
                    <View style={{ flex: 1.3 }}><Select label="Month" value={f.month || null} onChange={(v) => set({ month: v })} options={MONTHS.map((m, i) => ({ value: pad(i + 1), label: m }))} placeholder="MM" /></View>
                    <View style={{ flex: 1.3 }}><Select label="Year" value={f.year || null} onChange={(v) => set({ year: v })} options={years.map((y) => ({ value: y, label: y }))} placeholder="YYYY" /></View>
                  </View>
                  {fe('date_of_birth') ? <T size={12} color={colors.danger}>{fe('date_of_birth')}</T> : null}
                  <Field label="Mobile number" value={f.phone} onChangeText={(v) => set({ phone: v })} keyboardType="phone-pad" maxLength={20} autoComplete="tel" error={fe('phone')} />
                </Glass>
                {mode !== 'join' ? (
                  <Glass strong>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                      <T weight="800" size={16} style={{ flex: 1 }}>{mode === 'business' ? 'Where is the shop?' : 'Where do you live?'}</T>
                      <Button title="Use my location" small kind="ghost" icon="radio" busy={gps.busy} onPress={locate} />
                    </View>
                    {gps.note ? <T size={12} muted style={{ marginBottom: 8 }}>{gps.note}</T> : null}
                    {gps.cities.length > 1
                      ? <Select label="City" value={f.city || null} onChange={(v) => set({ city: v })} options={[...new Set([f.city, ...gps.cities].filter(Boolean))].map((c) => ({ value: c, label: c }))} />
                      : <Field label="City" value={f.city} onChangeText={(v) => set({ city: v })} maxLength={80} />}
                    <Select label="State" value={f.state || null} onChange={(v) => set({ state: v })} options={stateOptions} />
                    {fe('state_code') ? <T size={12} color={colors.danger}>{fe('state_code')}</T> : null}
                    <Select label="Country" value={f.country || null} onChange={(v) => set({ country: v })} options={[...new Set([...(opts.countries ?? ['India']), f.country].filter(Boolean))].map((c) => ({ value: c, label: c }))} />
                    {mode === 'business' ? (
                      <>
                        <Field label="GSTIN (optional)" value={f.gstin} onChangeText={(v) => { const s = v.toUpperCase(); set({ gstin: s, ...(opts.states[s.slice(0, 2)] ? { state: s.slice(0, 2) } : {}) }); }}
                          autoCapitalize="characters" maxLength={15} placeholder="33ABCDE1234F1Z5" error={fe('gstin')} />
                        <Field label="Shop full address" value={f.address} onChangeText={(v) => set({ address: v })} multiline maxLength={500} placeholder="Door no., street, area" error={fe('address')} />
                        <Field label="PIN code" value={f.pincode} onChangeText={(v) => set({ pincode: v })} keyboardType="number-pad" maxLength={6} />
                      </>
                    ) : null}
                  </Glass>
                ) : null}
                <Glass strong>
                  <T weight="800" size={16} style={{ marginBottom: 8 }}>Your sign-in</T>
                  {g ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 10, backgroundColor: colors.brandSoft, marginBottom: 12 }}>
                      <GoogleG />
                      <View style={{ flex: 1 }}><T weight="700">{g.email}</T><T size={12} muted>Confirmed by Google — no password needed.</T></View>
                    </View>
                  ) : (
                    <>
                      <GoogleButton title="Continue with Google" onPress={google} busy={gBusy} />
                      <T muted size={12} style={{ textAlign: 'center', marginVertical: 10 }}>or use your email</T>
                      <Field label="Email" value={f.email} onChangeText={(v) => set({ email: v })} autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="you@example.com" error={fe('email')} />
                      <Field label="Password" value={f.password} onChangeText={(v) => set({ password: v })} secureTextEntry autoComplete="new-password" hint="At least 8 characters, with letters and numbers" error={fe('password')} />
                      <Field label="Password again" value={f.password2} onChangeText={(v) => set({ password2: v })} secureTextEntry autoComplete="new-password"
                        error={f.password2 && f.password2 !== f.password ? 'The two passwords are not the same' : undefined} />
                    </>
                  )}
                  {otherErr ? <T color={colors.danger} style={{ marginBottom: 10 }}>{err?.message}</T> : null}
                  <Button title={mode === 'join' ? 'Join the family' : 'Create account and start'} icon="checkmark-circle-outline" onPress={submit} busy={busy} disabled={!ready} />
                  {mode === 'business' ? <T muted size={12} style={{ marginTop: 8 }}>Selling on CrazyShoppe? Use the same email — we will offer to link your store.</T> : null}
                </Glass>
                <Button title="Back" kind="ghost" icon="arrow-back" onPress={() => setMode(null)} />
              </>
            ) : null}
            <Button title="I already have an account" kind="ghost" icon="log-in-outline" onPress={() => router.back()} style={{ marginTop: 4 }} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

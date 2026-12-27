import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GoogleButton, GoogleG } from '@/components/GoogleButton';
import { LogoMark } from '@/components/Logo';
import { Backdrop, Button, Chip, ErrorNote, Field, Glass, Loading, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { storage } from '@/lib/storage';

type Options = { types: { key: string; label: string; hint: string | null }[]; states: Record<string, string>; trial_days: number };

/** Create a BilloMind account from the app: the business, its type, and the owner's sign-in. Starts the free trial. */
export default function SignUp() {
  const { signUp, signInWithGoogle, colors } = useAuth();
  // Coming from "Continue with Google": the email is Google's and no password is needed.
  const p = useLocalSearchParams<{ gEmail?: string; gName?: string; gTicket?: string }>();
  const [g, setG] = useState(p.gTicket ? { email: String(p.gEmail ?? ''), name: String(p.gName ?? ''), ticket: String(p.gTicket) } : null);
  const [gBusy, setGBusy] = useState(false);
  const insets = useSafeAreaInsets();
  const [opts, setOpts] = useState<Options | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [f, setF] = useState({ business_name: '', types: [] as string[], state_code: '', gstin: '', phone: '', name: g?.name ?? '', email: '', password: '', password2: '' });
  const [stateQ, setStateQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiError | null>(null);
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));

  const load = () => {
    api.get<Options>('/auth/signup').then(setOpts).catch((e) => setLoadErr(e instanceof ApiError && e.status === 404
      ? 'The BilloMind website needs its latest update before accounts can be made in the app. You can sign up on the website for now.' : String(e instanceof Error ? e.message : e)));
  };
  useEffect(load, []);

  // A GSTIN starts with the state code.
  const setGstin = (v: string) => {
    const g = v.toUpperCase(); const code = g.trim().slice(0, 2);
    set(opts && /^\d{2}$/.test(code) && opts.states[code] ? { gstin: g, state_code: code } : { gstin: g });
  };

  const states = useMemo(() => Object.entries(opts?.states ?? {}).filter(([, n]) => !stateQ || n.toLowerCase().includes(stateQ.toLowerCase())), [opts, stateQ]);
  const toggle = (k: string) => set({ types: f.types.includes(k) ? f.types.filter((t) => t !== k) : [...f.types, k] });
  const ready = f.business_name.trim() && f.types.length && f.state_code && f.name.trim() && (g || (f.email.includes('@') && f.password.length >= 8 && f.password === f.password2));

  const google = async () => {
    setGBusy(true); setErr(null);
    try {
      const r = await signInWithGoogle();
      if (r && r !== 'signed-in') { setG(r); set({ name: f.name || r.name }); }
    } catch (e) { setErr(e instanceof ApiError ? e : new ApiError(String(e), 0)); } finally { setGBusy(false); }
  };

  const submit = async () => {
    setBusy(true); setErr(null);
    try {
      await signUp({ business_name: f.business_name.trim(), business_types: f.types, state_code: f.state_code, gstin: f.gstin.trim() || null, phone: f.phone.trim() || null,
        name: f.name.trim(), ...(g ? { google_ticket: g.ticket } : { email: f.email.trim(), password: f.password, password_confirmation: f.password2 }) });
      await storage.set('billomind.lastEmail', g ? g.email : f.email.trim());
    } catch (e) {
      setErr(e instanceof ApiError ? e : new ApiError(String(e), 0));
    } finally { setBusy(false); }
  };

  const fieldErr = (k: string) => err?.field(k);
  const otherErr = err && !['business_name', 'business_types', 'state_code', 'gstin', 'phone', 'name', 'email', 'password'].some((k) => err.field(k));

  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 24 }}>
          <View style={{ backgroundColor: '#FF3654', paddingTop: insets.top + 24, paddingBottom: 64, paddingHorizontal: 20, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <LogoMark size={56} on="coral" />
              <View style={{ flex: 1 }}>
                <T color="#FFFFFF" size={22} weight="800">Create your account</T>
                <T color="#FFFFFF" size={13} style={{ opacity: 0.92 }}>{opts ? `${opts.trial_days}-day free trial · no card needed` : 'Free trial · no card needed'}</T>
              </View>
            </View>
          </View>
          <View style={{ paddingHorizontal: 16, marginTop: -40 }}>
            {loadErr ? <ErrorNote message={loadErr} onRetry={() => { setLoadErr(null); load(); }} /> : null}
            {!opts && !loadErr ? <Glass strong><Loading /></Glass> : null}
            {opts ? (
              <>
                <Glass strong>
                  <T weight="800" size={16} style={{ marginBottom: 8 }}>Your business</T>
                  <Field label="Business name" value={f.business_name} onChangeText={(v) => set({ business_name: v })} maxLength={150} placeholder="e.g. Kovai Fresh Mart" error={fieldErr('business_name')} />
                  <T size={13} weight="600">Type of business <T size={12} muted>(pick one or more)</T></T>
                  <View style={{ marginTop: 6, marginBottom: 6, gap: 6 }}>
                    {opts.types.map((t) => {
                      const on = f.types.includes(t.key);
                      return (
                        <Pressable key={t.key} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={t.label} onPress={() => toggle(t.key)}
                          style={{ borderWidth: 1.5, borderColor: on ? colors.brandText : colors.border, backgroundColor: on ? colors.brandSoft : 'transparent', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 }}>
                          <T weight="700" size={14} color={on ? colors.brandText : undefined}>{on ? '✓ ' : ''}{t.label}</T>
                          {t.hint ? <T size={12} muted>{t.hint}</T> : null}
                        </Pressable>
                      );
                    })}
                  </View>
                  {fieldErr('business_types') ? <T size={12} color={colors.danger}>{fieldErr('business_types')}</T> : null}
                  <Field label="GSTIN (optional)" value={f.gstin} onChangeText={setGstin} autoCapitalize="characters" maxLength={15} placeholder="33ABCDE1234F1Z5" error={fieldErr('gstin')} />
                  <T size={13} weight="600">State{f.state_code ? `: ${opts.states[f.state_code]}` : ''}</T>
                  {!f.state_code ? (
                    <>
                      <Field value={stateQ} onChangeText={setStateQ} placeholder="Search your state" accessibilityLabel="Search state" style={{ marginTop: 6 }} />
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                        {states.slice(0, stateQ ? 12 : 8).map(([code, n]) => <Chip key={code} label={n} onPress={() => { set({ state_code: code }); setStateQ(''); }} />)}
                      </View>
                    </>
                  ) : <Button title="Change state" small kind="ghost" style={{ alignSelf: 'flex-start', marginVertical: 6 }} onPress={() => set({ state_code: '' })} />}
                  {fieldErr('state_code') ? <T size={12} color={colors.danger}>{fieldErr('state_code')}</T> : null}
                  <Field label="Business phone (optional)" value={f.phone} onChangeText={(v) => set({ phone: v })} keyboardType="phone-pad" maxLength={20} error={fieldErr('phone')} />
                </Glass>
                <Glass strong>
                  <T weight="800" size={16} style={{ marginBottom: 8 }}>Your sign-in</T>
                  <Field label="Your name" value={f.name} onChangeText={(v) => set({ name: v })} maxLength={100} autoComplete="name" error={fieldErr('name')} />
                  {g ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 10, backgroundColor: colors.brandSoft, marginBottom: 12 }}>
                      <GoogleG />
                      <View style={{ flex: 1 }}>
                        <T weight="700">{g.email}</T>
                        <T size={12} muted>Confirmed by Google. You sign in with Google — no password needed.</T>
                      </View>
                    </View>
                  ) : (
                    <>
                      <GoogleButton title="Sign up with Google" onPress={google} busy={gBusy} />
                      <T muted size={12} style={{ textAlign: 'center', marginVertical: 10 }}>or use your email</T>
                      <Field label="Email" value={f.email} onChangeText={(v) => set({ email: v })} autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="you@shop.com" error={fieldErr('email')} />
                      <Field label="Password" value={f.password} onChangeText={(v) => set({ password: v })} secureTextEntry autoComplete="new-password" hint="At least 8 characters, with letters and numbers" error={fieldErr('password')} />
                      <Field label="Password again" value={f.password2} onChangeText={(v) => set({ password2: v })} secureTextEntry autoComplete="new-password"
                        error={f.password2 && f.password2 !== f.password ? 'The two passwords are not the same' : undefined} />
                    </>
                  )}
                  {otherErr ? <T color={colors.danger} style={{ marginBottom: 10 }}>{err?.message}</T> : null}
                  <Button title="Create account and start" icon="checkmark-circle-outline" onPress={submit} busy={busy} disabled={!ready} />
                  <T muted size={12} style={{ marginTop: 8 }}>You are the owner. Add your staff later from More → Staff and roles.</T>
                </Glass>
              </>
            ) : null}
            <Button title="I already have an account" kind="ghost" icon="log-in-outline" onPress={() => router.back()} style={{ marginTop: 4 }} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

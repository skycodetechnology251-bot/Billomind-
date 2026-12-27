import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GoogleButton } from '@/components/GoogleButton';
import { LogoMark, Wordmark } from '@/components/Logo';
import { Backdrop, Button, Field, Glass, T } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { storage } from '@/lib/storage';

export default function Login() {
  const { signIn, signInWithGoogle, colors } = useAuth();
  const [gBusy, setGBusy] = useState(false);
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiError | null>(null);

  useEffect(() => {
    storage.get('billomind.lastEmail').then((e) => e && setEmail(e));
  }, []);

  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      await signIn(email, password);
      await storage.set('billomind.lastEmail', email.trim());
    } catch (e) {
      setErr(e instanceof ApiError ? e : new ApiError(String(e), 0));
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setGBusy(true); setErr(null);
    try {
      const r = await signInWithGoogle();
      if (r && r !== 'signed-in') router.push({ pathname: '/signup', params: { gEmail: r.email, gName: r.name, gTicket: r.ticket } });
    } catch (e) {
      setErr(e instanceof ApiError ? e : new ApiError(String(e), 0));
    } finally { setGBusy(false); }
  };

  // Welcome: the BilloMind logo on a coral band, the sign-in card over its lower edge.
  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 24 }}>
          <View style={{ backgroundColor: '#FF3654', paddingTop: insets.top + 56, paddingBottom: 88, alignItems: 'center', borderBottomLeftRadius: 32, borderBottomRightRadius: 32 }}>
            <View style={{ borderRadius: 30, boxShadow: '0 10px 28px rgba(120,0,20,0.28)' }}>
              <LogoMark size={104} on="coral" />
            </View>
            <View style={{ marginTop: 18 }}><Wordmark size={34} on="coral" /></View>
            <T color="#FFFFFF" size={15} style={{ marginTop: 6, opacity: 0.92 }}>Billing, stock and GST on your phone</T>
          </View>
          <View style={{ paddingHorizontal: 16, marginTop: -56 }}>
            <Glass strong style={{ paddingTop: 4 }}>
              <T size={20} weight="800" style={{ marginBottom: 2 }}>Welcome back</T>
              <T muted size={13} style={{ marginBottom: 14 }}>Sign in to your shop</T>
              <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address"
                textContentType="username" placeholder="you@shop.com" error={err?.field('email')} />
              <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" textContentType="password"
                onSubmitEditing={submit} returnKeyType="go" error={err?.field('password')} />
              {err && !err.field('email') && !err.field('password') ? <T color={colors.danger} style={{ marginBottom: 10 }}>{err.message}</T> : null}
              <Button title="Sign in" icon="log-in-outline" onPress={submit} busy={busy} disabled={!email || !password} />
              <T muted size={12} style={{ textAlign: 'center', marginVertical: 10 }}>or</T>
              <GoogleButton title="Continue with Google" onPress={google} busy={gBusy} />
            </Glass>
            <T muted size={12} style={{ textAlign: 'center', marginTop: 8 }}>Use your BilloMind email and password. Staff see only what their role allows.</T>
            <Glass style={{ marginTop: 14, alignItems: 'center' }}>
              <T weight="700">New to BilloMind?</T>
              <T muted size={13} style={{ marginBottom: 10, textAlign: 'center' }}>Create your business account here in the app. The free trial starts straight away.</T>
              <Button title="Create a free account" kind="ghost" icon="person-add-outline" onPress={() => router.push('/signup')} style={{ alignSelf: 'stretch' }} />
            </Glass>
            <Pressable accessibilityRole="link" onPress={() => router.push('/about')} style={{ alignSelf: 'center', padding: 10, marginTop: 4 }}>
              <T size={13} color={colors.brandText} weight="600">About us</T>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

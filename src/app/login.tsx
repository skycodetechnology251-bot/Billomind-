import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { Button, Field, Glass, Screen, T } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { storage } from '@/lib/storage';

export default function Login() {
  const { signIn, server: savedServer, colors } = useAuth();
  const [server, setServer] = useState(savedServer || 'billing.crazyshoppe.com');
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
      await signIn(server, email, password);
      await storage.set('billomind.lastEmail', email.trim());
    } catch (e) {
      setErr(e instanceof ApiError ? e : new ApiError(String(e), 0));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ alignItems: 'center', marginTop: 48, marginBottom: 24 }}>
          <View style={{ width: 72, height: 72, borderRadius: 22, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="receipt" size={36} color="#fff" />
          </View>
          <T size={28} weight="800" style={{ marginTop: 14 }}>BilloMind</T>
          <T muted>Billing, stock and GST on your phone</T>
        </View>
        <Glass strong>
          <Field label="BilloMind website" value={server} onChangeText={setServer} autoCapitalize="none" autoCorrect={false} keyboardType="url"
            placeholder="billing.yourshop.com" error={err?.field('server')} hint="The address you open BilloMind with in the browser." />
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address"
            textContentType="username" placeholder="you@shop.com" error={err?.field('email')} />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" textContentType="password"
            onSubmitEditing={submit} returnKeyType="go" error={err?.field('password')} />
          {err && !err.field('email') && !err.field('server') && !err.field('password') ? <T color={colors.danger} style={{ marginBottom: 10 }}>{err.message}</T> : null}
          <Button title="Sign in" icon="log-in-outline" onPress={submit} busy={busy} disabled={!email || !password || !server} />
        </Glass>
        <T muted size={12} style={{ textAlign: 'center', marginTop: 8 }}>Use the same email and password as the BilloMind website. Staff see only what their role allows.</T>
      </KeyboardAvoidingView>
    </Screen>
  );
}

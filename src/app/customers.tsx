import { router } from 'expo-router';
import React, { useState } from 'react';
import { Linking, Pressable, TextInput, View } from 'react-native';

import { Badge, Button, Chip, Empty, ErrorNote, Field, Glass, Loading, Row, Screen, Section, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { rupees, shortDate } from '@/lib/money';
import { waNumber } from '@/lib/share';
import type { ClientRow, Customer } from '@/lib/types';
import { useApi } from '@/lib/useApi';
import { Icon } from '@/components/Icon';

export default function Customers() {
  const { colors, boot, can } = useAuth();
  const [q, setQ] = useState('');
  const services = !!boot?.features.it_services;
  const [tab, setTab] = useState<'shoppers' | 'clients'>(services ? 'clients' : 'shoppers');
  const { data, error, loading, reload } = useApi<{ customers: Customer[]; clients: ClientRow[] }>('/mobile/customers', { q });
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', email: '', gstin: '' });
  const [err, setErr] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);

  const addClient = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api.post<{ data: { id: number } }>('/mobile/clients', { ...form, state_code: form.gstin.slice(0, 2) || boot?.business.state_code });
      setAdding(false);
      setForm({ name: '', phone: '', email: '', gstin: '' });
      router.push({ pathname: '/client/[id]', params: { id: r.data.id } });
    } catch (e) {
      setErr(e instanceof ApiError ? e : new ApiError(String(e), 0));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.glassStrong, boxShadow: colors.shadowSmall, borderRadius: 14, paddingHorizontal: 12, marginBottom: 10 }}>
        <Icon name="search" size={18} color={colors.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder="Name or phone" placeholderTextColor={colors.muted} style={{ flex: 1, color: colors.text, fontSize: 16, paddingVertical: 10 }} accessibilityLabel="Search customers" />
      </View>
      {services ? (
        <View style={{ flexDirection: 'row' }}>
          <Chip label="Service clients" active={tab === 'clients'} onPress={() => setTab('clients')} />
          <Chip label="Shoppers" active={tab === 'shoppers'} onPress={() => setTab('shoppers')} />
        </View>
      ) : null}
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}

      {data && tab === 'clients' ? (
        <>
          {can('customers.manage') ? (adding ? (
            <Glass>
              <Field label="Client / company name" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} error={err?.field('name')} />
              <Field label="Phone" value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} keyboardType="phone-pad" error={err?.field('phone')} />
              <Field label="Email" value={form.email} onChangeText={(v) => setForm({ ...form, email: v })} keyboardType="email-address" autoCapitalize="none" error={err?.field('email')} />
              <Field label="GSTIN (optional)" value={form.gstin} onChangeText={(v) => setForm({ ...form, gstin: v.toUpperCase() })} autoCapitalize="characters" maxLength={15} error={err?.field('gstin')} />
              {err && !Object.keys(err.errors).length ? <T color={colors.danger}>{err.message}</T> : null}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Button title="Cancel" kind="ghost" style={{ flex: 1 }} onPress={() => setAdding(false)} />
                <Button title="Add client" style={{ flex: 1 }} onPress={addClient} busy={busy} disabled={!form.name} />
              </View>
            </Glass>
          ) : <Button title="Add a client" icon="person-add-outline" kind="ghost" onPress={() => setAdding(true)} style={{ marginBottom: 12 }} />) : null}
          <Glass padded={false} style={{ paddingHorizontal: 14 }}>
            {data.clients.length === 0 ? <Empty icon="people-outline" title="No clients" /> : data.clients.map((c) => (
              <Row key={c.id} title={c.name} subtitle={[c.contact, c.phone, `${c.services} service(s)`].filter(Boolean).join(' · ')}
                right={c.due > 0 ? <Badge label={'Due ' + rupees(c.due, { decimals: false })} tone="warn" /> : null}
                onPress={can('customers.manage') ? () => router.push({ pathname: '/client/[id]', params: { id: c.id } }) : undefined} />
            ))}
          </Glass>
        </>
      ) : null}

      {data && tab === 'shoppers' ? (
        <Section title={`From bills (${data.customers.length})`}>
          <Glass padded={false} style={{ paddingHorizontal: 14 }}>
            {data.customers.length === 0 ? <Empty icon="people-outline" title="No customers yet" text="Add the customer's phone on a bill to see them here." /> : data.customers.map((c) => (
              <Row key={c.phone} title={c.name} subtitle={`${c.phone} · ${c.bills} bill(s) · last ${shortDate(c.last_at)}`}
                onPress={can('customers.manage') ? () => router.push({ pathname: '/crm/[phone]', params: { phone: c.phone } }) : undefined}
                right={<View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <T weight="700">{rupees(c.spent, { decimals: false })}</T>
                  <Pressable onPress={() => Linking.openURL(`https://wa.me/${waNumber(c.phone)}`)} accessibilityRole="button" accessibilityLabel={`WhatsApp ${c.name}`} hitSlop={8}>
                    <Icon name="logo-whatsapp" size={20} color="#388E3C" />
                  </Pressable>
                </View>} />
            ))}
          </Glass>
        </Section>
      ) : null}
    </Screen>
  );
}

import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Linking, View } from 'react-native';

import { Badge, Button, ErrorNote, Glass, Loading, Row, Screen, Section, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { rupees, shortDate } from '@/lib/money';
import { waNumber } from '@/lib/share';
import type { ClientDetail } from '@/lib/types';
import { useApi } from '@/lib/useApi';

export default function Client() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAuth();
  const { data, error, reload } = useApi<{ data: ClientDetail }>(`/mobile/clients/${id}`);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const c = data?.data;

  const remind = async (serviceId: number) => {
    setBusy(serviceId);
    setMsg(null);
    try {
      const r = await api.post<{ message: string }>(`/mobile/renewals/${serviceId}/remind`);
      setMsg({ ok: true, text: r.message });
      reload();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  };

  if (!c) return <Screen><View style={{ height: 90 }} />{error ? <ErrorNote message={error} onRetry={reload} /> : <Loading />}</Screen>;
  const due = c.documents.reduce((s, d) => s + (d.kind === 'invoice' && !['cancelled', 'draft'].includes(d.status) ? d.due : 0), 0);

  return (
    <Screen onRefresh={reload}>
      <Stack.Screen options={{ title: c.name }} />
      <View style={{ height: 90 }} />
      <Glass strong>
        <T size={20} weight="800">{c.name}</T>
        <T muted>{[c.contact, c.phone, c.email].filter(Boolean).join(' · ')}</T>
        {c.gstin ? <T size={13}>GSTIN {c.gstin}</T> : null}
        {due > 0 ? <T weight="800" color={colors.warn} style={{ marginTop: 6 }}>Owes {rupees(due)}</T> : <T color={colors.good} style={{ marginTop: 6 }}>Nothing due</T>}
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
          {c.phone ? <Button title="Call" icon="call-outline" kind="ghost" small style={{ flex: 1 }} onPress={() => Linking.openURL('tel:' + c.phone)} /> : null}
          {c.phone ? <Button title="WhatsApp" icon="logo-whatsapp" kind="ghost" small style={{ flex: 1 }} onPress={() => Linking.openURL(`https://wa.me/${waNumber(c.phone)}`)} /> : null}
          {c.email ? <Button title="Email" icon="mail-outline" kind="ghost" small style={{ flex: 1 }} onPress={() => Linking.openURL('mailto:' + c.email)} /> : null}
        </View>
      </Glass>
      {msg ? <T weight="600" color={msg.ok ? colors.good : colors.danger} style={{ marginBottom: 8 }}>{msg.text}</T> : null}
      <Section title={`Services (${c.services.length})`}>
        <Glass padded={false} style={{ paddingHorizontal: 14 }}>
          {c.services.map((s) => (
            <View key={s.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <T weight="700" style={{ flex: 1 }}>{s.name}</T>
                <Badge label={s.days < 0 ? `Expired ${-s.days}d` : `${s.days}d left`} tone={s.state === 'expired' ? 'bad' : s.state === 'soon' ? 'warn' : 'neutral'} />
              </View>
              <T size={13} muted>{s.type_label} · due {shortDate(s.due)} · {s.cycle} · {rupees(s.amount)}{s.invoiced ? ' · invoiced' : ''}</T>
              <Button title="Send reminder" small kind="ghost" icon="notifications-outline" busy={busy === s.id} onPress={() => remind(s.id)} style={{ alignSelf: 'flex-start', marginTop: 6 }} />
            </View>
          ))}
        </Glass>
      </Section>
      <Section title="Invoices and quotations">
        <Glass padded={false} style={{ paddingHorizontal: 14 }}>
          {c.documents.length === 0 ? <T muted style={{ paddingVertical: 12 }}>None yet.</T> : c.documents.map((d) => (
            <Row key={d.id} title={`${d.number} · ${rupees(d.total)}`} subtitle={`${d.kind} · ${d.status} · ${shortDate(d.date)}${d.due > 0 ? ' · due ' + rupees(d.due) : ''}`}
              onPress={d.link ? () => Linking.openURL(d.link!) : undefined} />
          ))}
        </Glass>
      </Section>
    </Screen>
  );
}

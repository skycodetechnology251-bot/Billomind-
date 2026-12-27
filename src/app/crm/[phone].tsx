import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Linking, View } from 'react-native';

import { Badge, Button, Chip, ErrorNote, Field, Glass, Loading, Row, Screen, Section, Stat, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { dateTime, rupees, shortDate } from '@/lib/money';
import { useApi } from '@/lib/useApi';

type Profile = {
  phone: string; name: string; bills: number; spent: number; owed: number; avg: number; points: number; first_at: string | null; tag: string | null;
  sales: { id: number; number: string; date: string; total: number; balance: number; status: string }[];
  notes: { id: number; note: string; tag: string | null; at: string }[];
  follow_ups: { id: number; title: string; due_on: string }[];
  points_log: { points: number; note: string; at: string }[];
  tags: Record<string, string>;
};
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

/** One customer (CRM): visits, spend, dues, loyalty points, notes, a tag and follow-ups. */
export default function CustomerProfile() {
  const { phone } = useLocalSearchParams<{ phone: string }>();
  const { colors } = useAuth();
  const { data, error, reload } = useApi<Profile>(`/mobile/crm/${encodeURIComponent(String(phone))}`);
  const [note, setNote] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const [follow, setFollow] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      await api.post(`/mobile/crm/${encodeURIComponent(String(phone))}/notes`, { note: note || null, tag, follow_up: follow ? plus(follow) : null });
      setNote(''); setTag(null); setFollow(null); setMsg({ ok: true, text: 'Saved.' }); reload();
    } catch (e) { setMsg({ ok: false, text: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : String(e) }); } finally { setBusy(false); }
  };

  return (
    <Screen onRefresh={reload}>
      <Stack.Screen options={{ title: data?.name ?? 'Customer' }} />
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data ? (
        <>
          <Glass>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <T size={18} weight="800">{data.name}</T>
                <T muted size={13}>{data.phone}{data.first_at ? ` · since ${shortDate(data.first_at)}` : ''}</T>
              </View>
              {data.tag ? <Badge label={data.tags[data.tag] ?? data.tag} tone="brand" /> : null}
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <Button title="WhatsApp" small icon="logo-whatsapp" onPress={() => Linking.openURL('https://wa.me/91' + data.phone.replace(/\D/g, '').slice(-10))} />
              <Button title="Call" small kind="ghost" icon="call-outline" onPress={() => Linking.openURL('tel:' + data.phone)} />
            </View>
          </Glass>
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
            <Stat label="Spent" value={rupees(data.spent, { decimals: false })} hint={`${data.bills} bills`} />
            <Stat label="Average" value={rupees(data.avg, { decimals: false })} />
            <Stat label="Owes" value={rupees(data.owed, { decimals: false })} tone={data.owed ? colors.danger : undefined} />
            <Stat label="Points" value={String(data.points)} />
          </View>
          <Section title="Note, tag or follow-up">
            <Glass>
              <Field label="Note" value={note} onChangeText={setNote} placeholder="e.g. Wants 25 kg rice every month" multiline maxLength={1000} />
              <T size={13} weight="600">Tag</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{Object.entries(data.tags).map(([k, l]) => <Chip key={k} label={l} active={tag === k} onPress={() => setTag(tag === k ? null : k)} />)}</View>
              <T size={13} weight="600">Follow up</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{[[1, 'Tomorrow'], [7, 'In a week'], [30, 'In a month']].map(([n, l]) => <Chip key={l} label={String(l)} active={follow === n} onPress={() => setFollow(follow === n ? null : Number(n))} />)}</View>
              {msg ? <T color={msg.ok ? colors.good : colors.danger} weight="600">{msg.text}</T> : null}
              <Button title="Save" icon="checkmark-circle-outline" busy={busy} disabled={!note && !tag && !follow} onPress={save} style={{ marginTop: 8 }} />
              {data.follow_ups.map((f) => <T key={f.id} size={13} style={{ marginTop: 6 }}>⏰ Follow up {shortDate(f.due_on)}</T>)}
            </Glass>
          </Section>
          {data.notes.length ? (
            <Section title="Notes">
              <Glass>{data.notes.map((n) => <View key={n.id} style={{ paddingVertical: 6 }}><T size={14}>{n.note}</T><T size={11} muted>{dateTime(n.at)}</T></View>)}</Glass>
            </Section>
          ) : null}
          <Section title="Bills">
            <Glass padded={false} style={{ paddingHorizontal: 14 }}>
              {data.sales.map((s) => (
                <Row key={s.id} title={s.number} subtitle={`${shortDate(s.date)}${s.balance ? ` · owes ${rupees(s.balance)}` : ''}${s.status === 'cancelled' ? ' · cancelled' : ''}`}
                  right={<T weight="700">{rupees(s.total)}</T>} onPress={() => router.push({ pathname: '/sale/[id]', params: { id: String(s.id) } })} />
              ))}
            </Glass>
          </Section>
        </>
      ) : null}
    </Screen>
  );
}

import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Linking, View } from 'react-native';

import { shortRupees } from '@/components/goals';
import { Icon } from '@/components/Icon';
import { Badge, Button, Chip, ErrorNote, Field, Glass, Loading, Screen, Section, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { followUpText, inDays, STATUS_TONE, type Lead } from '@/lib/leads';
import { dateTime } from '@/lib/money';
import { useApi } from '@/lib/useApi';

const STATUSES: [Lead['status'], string][] = [['new', 'New'], ['follow_up', 'Follow up'], ['quoted', 'Quoted'], ['won', 'Won'], ['lost', 'Lost']];
const WHEN: [string, number][] = [['Today', 0], ['Tomorrow', 1], ['In 3 days', 3], ['Next week', 7], ['In 2 weeks', 14]];
const QUICK = ['Called, no answer', 'Sent rates on WhatsApp', 'Will visit the shop', 'Asked for a better price', 'Order confirmed'];

/** One lead: call or WhatsApp, the next step (note, status, call-back date), make a quotation, and the history. */
export default function LeadDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, can } = useAuth();
  const { data, error, reload } = useApi<{ lead: Lead }>(`/mobile/leads/${id}`);
  const [text, setText] = useState('');
  const [status, setStatus] = useState<Lead['status'] | null>(null);
  const [when, setWhen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const l = data?.lead;
  if (error && !l) return <Screen><ErrorNote message={error} onRetry={reload} /></Screen>;
  if (!l) return <Screen><Loading /></Screen>;
  const fu = followUpText(l);
  const wa = l.phone ? `https://wa.me/${l.phone.replace(/\D/g, '').length === 10 ? '91' : ''}${l.phone.replace(/\D/g, '')}` : null;
  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      await api.post(`/mobile/leads/${l.id}/log`, { text: text.trim(), status: status ?? undefined, follow_up_on: when === null ? undefined : inDays(when) });
      setText(''); setStatus(null); setWhen(null); setMsg('Saved.'); reload();
    } catch (e) {
      setMsg(e instanceof ApiError ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen onRefresh={reload}>
      <Stack.Screen options={{ title: l.name }} />
      <Glass>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <T size={20} weight="800" style={{ flexShrink: 1 }}>{l.name}</T>
          <Badge label={l.status_label} tone={STATUS_TONE[l.status]} />
        </View>
        {l.need ? <T size={15} style={{ marginTop: 6 }}>{l.need}</T> : null}
        <T size={13} muted style={{ marginTop: 4 }}>{[l.site, l.source_label, l.phone].filter(Boolean).join(' · ')}</T>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
          <T size={13} weight="700" color={l.due ? colors.warn : colors.muted}>{fu ?? (l.status === 'won' ? 'Won' : l.status === 'lost' ? 'Lost' : 'No call-back date')}</T>
          {l.value ? <T size={15} weight="800">{shortRupees(l.value)}</T> : null}
        </View>
        {l.phone ? (
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            <Button title="Call" icon="call" onPress={() => Linking.openURL(`tel:${l.phone}`)} style={{ flex: 1 }} />
            {wa ? <Button title="WhatsApp" icon="logo-whatsapp" kind="ghost" onPress={() => Linking.openURL(wa)} style={{ flex: 1 }} /> : null}
          </View>
        ) : null}
        {can('sales.create') ? (
          <Button title="Make a quotation" icon="request-quote" kind="ghost" style={{ marginTop: 10 }}
            onPress={() => router.push({ pathname: '/documents/new', params: { kind: 'quotation', name: l.name, phone: l.phone ?? '', item: l.need ?? '' } })} />
        ) : null}
      </Glass>

      <Section title="After the call">
        <Glass>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 4 }}>
            {QUICK.map((qt) => <Chip key={qt} label={qt} active={text === qt} onPress={() => { setText(qt); if (qt === 'Order confirmed') setStatus('won'); }} />)}
          </View>
          <Field label="Note" value={text} onChangeText={setText} placeholder="What did they say?" multiline />
          <T weight="700">Status</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
            {STATUSES.map(([k, lab]) => <Chip key={k} label={lab} active={(status ?? l.status) === k} onPress={() => setStatus(k)} />)}
          </View>
          {(status ?? l.status) !== 'won' && (status ?? l.status) !== 'lost' ? (
            <>
              <T weight="700" style={{ marginTop: 6 }}>Call back</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
                {WHEN.map(([lab, n]) => <Chip key={lab} label={lab} active={when === n} onPress={() => setWhen(n)} />)}
              </View>
            </>
          ) : null}
          {msg ? <T size={13} color={msg === 'Saved.' ? colors.good : colors.danger} style={{ marginVertical: 6 }}>{msg}</T> : null}
          <Button title="Save" icon="checkmark" busy={busy} disabled={!text.trim()} onPress={save} style={{ marginTop: 8 }} />
        </Glass>
      </Section>

      <Section title="History">
        <Glass>
          {(l.log ?? []).length === 0 ? <T muted>Nothing yet.</T> : (l.log ?? []).map((e, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 10, paddingVertical: 8, borderBottomWidth: i < (l.log?.length ?? 0) - 1 ? 1 : 0, borderBottomColor: colors.line }}>
              <Icon name="history" size={18} color={colors.muted} />
              <View style={{ flex: 1 }}>
                <T size={14}>{e.text}</T>
                <T size={11} muted>{dateTime(e.at)}{e.by ? ` · ${e.by}` : ''}</T>
              </View>
            </View>
          ))}
        </Glass>
      </Section>
      <View style={{ height: 40 }} />
    </Screen>
  );
}

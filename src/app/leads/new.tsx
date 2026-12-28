import { router, Stack } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { Button, Chip, ErrorNote, Field, Glass, Screen, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { inDays } from '@/lib/leads';
import { toPaise } from '@/lib/money';

const SOURCES: [string, string][] = [['call', 'Phone call'], ['walk_in', 'Walk-in'], ['whatsapp', 'WhatsApp'], ['contractor', 'Contractor / builder'], ['referral', 'Referral'], ['other', 'Other']];
const WHEN: [string, number | null][] = [['Today', 0], ['Tomorrow', 1], ['In 3 days', 3], ['Next week', 7], ['No date', null]];

/** A new enquiry: who called, what they need, for which site, roughly how big, and when to call back. */
export default function NewLead() {
  const [f, setF] = useState({ name: '', phone: '', need: '', site: '', value: '' });
  const [source, setSource] = useState('call');
  const [when, setWhen] = useState<number | null>(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const save = async () => {
    setBusy(true); setErr(null);
    try {
      const r = await api.post<{ lead: { id: number } }>('/mobile/leads', {
        name: f.name.trim(), phone: f.phone || null, need: f.need.trim() || null, site: f.site.trim() || null, source,
        value: f.value ? toPaise(f.value) : 0, follow_up_on: when === null ? null : inDays(when),
      });
      router.replace({ pathname: '/leads/[id]', params: { id: r.lead.id } });
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Add a lead' }} />
      <Glass>
        <Field label="Name" value={f.name} onChangeText={set('name')} placeholder="Customer, contractor or company" autoFocus />
        <Field label="Phone" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
        <Field label="What they need" value={f.need} onChangeText={set('need')} placeholder="e.g. 20 bags cement, 2 inch PVC pipes, 50 hinges" multiline />
        <Field label="Site / project" value={f.site} onChangeText={set('site')} placeholder="e.g. Anna Nagar villa, shop renovation" />
        <Field label="Expected order (₹)" value={f.value} onChangeText={set('value')} keyboardType="decimal-pad" placeholder="Rough amount" />
        <T weight="700" style={{ marginTop: 4 }}>How they came</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
          {SOURCES.map(([k, l]) => <Chip key={k} label={l} active={source === k} onPress={() => setSource(k)} />)}
        </View>
        <T weight="700" style={{ marginTop: 8 }}>Call back</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
          {WHEN.map(([l, n]) => <Chip key={l} label={l} active={when === n} onPress={() => setWhen(n)} />)}
        </View>
      </Glass>
      {err ? <ErrorNote message={err} /> : null}
      <Button title="Save lead" icon="checkmark" busy={busy} disabled={!f.name.trim()} onPress={save} />
    </Screen>
  );
}

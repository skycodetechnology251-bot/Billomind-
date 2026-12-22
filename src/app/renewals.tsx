import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { Badge, Button, Chip, Empty, ErrorNote, Glass, Loading, Screen, Stat, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { rupees, shortDate } from '@/lib/money';
import type { Renewal } from '@/lib/types';
import { useApi } from '@/lib/useApi';

export default function Renewals() {
  const { colors, can } = useAuth();
  const [days, setDays] = useState(30);
  const { data, error, loading, reload } = useApi<{ data: Renewal[]; summary: { expired: number; week: number; value: number } }>('/mobile/renewals', { days });
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const run = async (key: string, path: string, body?: unknown) => {
    setBusy(key);
    setMsg(null);
    try {
      const r = await api.post<{ message: string }>(path, body);
      setMsg({ ok: true, text: r.message });
      reload();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <View style={{ height: 90 }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {[7, 30, 60, 90].map((d) => <Chip key={d} label={`${d} days`} active={days === d} onPress={() => setDays(d)} />)}
      </View>
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data ? (
        <>
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
            <Stat label="Expired" value={String(data.summary.expired)} tone={data.summary.expired ? colors.danger : undefined} />
            <Stat label="This week" value={String(data.summary.week)} />
            <Stat label="Value" value={rupees(data.summary.value, { decimals: false })} />
          </View>
          {msg ? <T weight="600" color={msg.ok ? colors.good : colors.danger} style={{ marginBottom: 10 }}>{msg.text}</T> : null}
          {data.data.length === 0 ? <Empty icon="checkmark-circle-outline" title="Nothing due" text={`No renewals in the next ${days} days.`} /> : null}
          {data.data.map((s) => (
            <Glass key={s.id}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <T weight="700" style={{ flex: 1 }}>{s.name}</T>
                <Badge label={s.days < 0 ? `Expired ${-s.days}d ago` : s.days === 0 ? 'Due today' : `${s.days}d left`} tone={s.state === 'expired' ? 'bad' : s.state === 'soon' ? 'warn' : 'neutral'} />
              </View>
              <T size={13} muted>{s.type_label}{s.provider ? ` · ${s.provider}` : ''} · {s.cycle} · due {shortDate(s.due)}</T>
              <T size={14} style={{ marginTop: 2 }}>{s.client?.name} · <T weight="700">{rupees(s.amount)}</T> + GST{s.invoiced ? ' · invoice sent' : ''}</T>
              {s.last_reminded_at ? <T size={12} muted>Last reminded {shortDate(s.last_reminded_at)}</T> : null}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                {can('customers.manage') ? <Button title="Remind" small kind="ghost" icon="notifications-outline" busy={busy === 'r' + s.id} onPress={() => run('r' + s.id, `/mobile/renewals/${s.id}/remind`)} /> : null}
                {can('sales.create') && !s.invoiced ? <Button title="Renewal invoice" small icon="document-text-outline" busy={busy === 'i' + s.id} onPress={() => run('i' + s.id, '/mobile/renewals/invoice', { ids: [s.id] })} /> : null}
                {s.client && can('customers.manage') ? <Button title="Client" small kind="ghost" onPress={() => router.push({ pathname: '/client/[id]', params: { id: s.client!.id } })} /> : null}
              </View>
            </Glass>
          ))}
        </>
      ) : null}
    </Screen>
  );
}

import React, { useState } from 'react';
import { View } from 'react-native';

import { Button, Chip, Empty, ErrorNote, Field, Glass, IconButton, Loading, Row, Screen, Section, Stat, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { rupees, shortDate, toPaise } from '@/lib/money';
import { useApi } from '@/lib/useApi';

type Exp = { id: number; category: string; amount: number; gst: number; method: string; paid_to: string | null; note: string | null; spent_on: string };
type Data = { month: string; total: number; gst: number; by_category: Record<string, number>; data: Exp[]; categories: string[]; methods: Record<string, string> };
const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const today = () => new Date().toISOString().slice(0, 10);

/** Expenses: rent, salaries, electricity… They go into Profit & Loss; their GST counts as input tax. */
export default function Expenses() {
  const { colors } = useAuth();
  const [month, setMonth] = useState(ym(new Date()));
  const { data, error, loading, reload } = useApi<Data>('/mobile/expenses', { month });
  const [f, setF] = useState({ category: '', amount: '', gst: '', method: 'cash', paid_to: '', note: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const shift = (n: number) => { const [y, m] = month.split('-').map(Number); setMonth(ym(new Date(y, m - 1 + n, 1))); };

  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      const r = await api.post<{ message: string }>('/mobile/expenses', { spent_on: today(), category: f.category, amount: toPaise(f.amount), gst: f.gst ? toPaise(f.gst) : 0, method: f.method, paid_to: f.paid_to || null, note: f.note || null });
      setMsg({ ok: true, text: r.message }); setF({ ...f, category: '', amount: '', gst: '', paid_to: '', note: '' }); reload();
    } catch (e) { setMsg({ ok: false, text: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : String(e) }); } finally { setBusy(false); }
  };
  const remove = async (id: number) => { try { await api.del(`/mobile/expenses/${id}`); reload(); } catch { /* shown on reload */ } };

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <Glass>
        <T weight="700" style={{ marginBottom: 6 }}>Add an expense (today)</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{(data?.categories ?? []).slice(0, 8).map((c) => <Chip key={c} label={c} active={f.category === c} onPress={() => setF({ ...f, category: c })} />)}</View>
        <Field label="For" value={f.category} onChangeText={(v) => setF({ ...f, category: v })} placeholder="Rent, Electricity…" maxLength={60} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Field label="Amount (₹)" value={f.amount} onChangeText={(v) => setF({ ...f, amount: v })} keyboardType="decimal-pad" style={{ flex: 1 }} />
          <Field label="GST in it (₹)" value={f.gst} onChangeText={(v) => setF({ ...f, gst: v })} keyboardType="decimal-pad" placeholder="0" style={{ flex: 1 }} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{Object.entries(data?.methods ?? { cash: 'Cash' }).map(([k, l]) => <Chip key={k} label={l} active={f.method === k} onPress={() => setF({ ...f, method: k })} />)}</View>
        <Field label="Paid to (optional)" value={f.paid_to} onChangeText={(v) => setF({ ...f, paid_to: v })} maxLength={120} />
        {msg ? <T color={msg.ok ? colors.good : colors.danger} weight="600">{msg.text}</T> : null}
        <Button title="Save expense" icon="checkmark-circle-outline" busy={busy} disabled={!f.category || toPaise(f.amount) <= 0} onPress={save} style={{ marginTop: 6 }} />
      </Glass>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 6 }}>
        <IconButton icon="arrow-back" label="Previous month" onPress={() => shift(-1)} />
        <T weight="700">{new Date(month + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</T>
        <IconButton icon="chevron-forward" label="Next month" onPress={() => shift(1)} />
      </View>
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data ? (
        <>
          <View style={{ flexDirection: 'row', gap: 10 }}><Stat label="Spent" value={rupees(data.total, { decimals: false })} /><Stat label="GST paid" value={rupees(data.gst, { decimals: false })} /></View>
          <Section title="This month">
            <Glass padded={false} style={{ paddingHorizontal: 14 }}>
              {data.data.length === 0 ? <Empty icon="receipt-outline" title="No expenses" /> : data.data.map((e) => (
                <Row key={e.id} title={e.category} subtitle={[shortDate(e.spent_on), data.methods[e.method], e.paid_to].filter(Boolean).join(' · ')}
                  right={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><T weight="700">{rupees(e.amount)}</T><IconButton icon="trash-outline" label="Remove" size={18} onPress={() => remove(e.id)} /></View>} />
              ))}
            </Glass>
          </Section>
        </>
      ) : null}
    </Screen>
  );
}

import React, { useState } from 'react';
import { View } from 'react-native';

import { Pie, slices } from '@/components/personal/Pie';
import { Empty, ErrorNote, Glass, IconButton, Loading, Row, Screen, Section, Stat, T } from '@/components/ui';
import { MoneyEntry } from '@/components/MoneyEntry';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { openReceipt } from '@/lib/receipt';
import { rupees, shortDate } from '@/lib/money';
import { useApi } from '@/lib/useApi';

type Exp = { id: number; receipt_url?: string | null; category: string; amount: number; gst: number; method: string; paid_to: string | null; note: string | null; spent_on: string };
type Data = { month: string; total: number; gst: number; by_category: Record<string, number>; data: Exp[]; categories: string[]; methods: Record<string, string> };
const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

/** Expenses: rent, salaries, electricity… They go into Profit & Loss; their GST counts as input tax. */
export default function Expenses() {
  const { colors } = useAuth();
  const [month, setMonth] = useState(ym(new Date()));
  const { data, error, loading, reload } = useApi<Data>('/mobile/expenses', { month });
  const shift = (n: number) => { const [y, m] = month.split('-').map(Number); setMonth(ym(new Date(y, m - 1 + n, 1))); };

  const remove = async (id: number) => { try { await api.del(`/mobile/expenses/${id}`); reload(); } catch { /* shown on reload */ } };

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <MoneyEntry categories={data?.categories ?? []} methods={data?.methods ?? { cash: 'Cash' }} onSaved={reload} />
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
          {Object.keys(data.by_category).length > 0 ? (
            <Section title="Where the money went">
              <Glass><Pie data={slices(data.by_category, colors.dark)} total={data.total} centreLabel="Spent" /></Glass>
            </Section>
          ) : null}
          <Section title="This month">
            <Glass padded={false} style={{ paddingHorizontal: 14 }}>
              {data.data.length === 0 ? <Empty icon="receipt-outline" title="No expenses" /> : data.data.map((e) => (
                <Row key={e.id} title={e.category + (e.receipt_url ? ' 📎' : '')} onPress={e.receipt_url ? () => openReceipt(e.receipt_url!) : undefined} subtitle={[shortDate(e.spent_on), data.methods[e.method], e.paid_to].filter(Boolean).join(' · ')}
                  right={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><T weight="700">{rupees(e.amount)}</T><IconButton icon="trash-outline" label="Remove" size={18} onPress={() => remove(e.id)} /></View>} />
              ))}
            </Glass>
          </Section>
        </>
      ) : null}
    </Screen>
  );
}

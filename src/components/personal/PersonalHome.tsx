import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { MoneyEntry } from '@/components/MoneyEntry';
import { Button, ErrorNote, Glass, IconButton, Loading, Screen, Section, Stat, T, TopBar } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { rupees } from '@/lib/money';
import { useApi } from '@/lib/useApi';

type Report = {
  figures: { label: string; income: number; spent: number; saved: number; saving_rate: number | null; per_day: number; income_by_source: Record<string, number>; spent_by_category: Record<string, number>; entries: number };
  explain: { text: string; source: 'ai' | 'rules' | 'limit' } | null;
  limits: Record<string, number | null>; plus: boolean; entries_this_month: number;
};
type Lists = { categories: string[]; income_categories: string[]; methods: Record<string, string> };
const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

function Bars({ data, color }: { data: Record<string, number>; color: string }) {
  const { colors } = useAuth();
  const max = Math.max(1, ...Object.values(data));
  return (
    <View>
      {Object.entries(data).slice(0, 8).map(([k, v]) => (
        <View key={k} style={{ marginBottom: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T size={13}>{k}</T><T size={13} weight="700">{rupees(v, { decimals: false })}</T></View>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.neutralSoft, marginTop: 3 }}><View style={{ width: `${(v / max) * 100}%`, height: 8, borderRadius: 4, backgroundColor: color }} /></View>
        </View>
      ))}
    </View>
  );
}

/** Personal accounts' home: the month's money in and out, a report in plain words (by AI when set up), and quick entry. */
export function PersonalHome() {
  const { boot, colors } = useAuth();
  const [month, setMonth] = useState(ym(new Date()));
  const [explain, setExplain] = useState(false);
  const [adding, setAdding] = useState(false);
  const { data, error, reload } = useApi<Report>('/mobile/money/report', { month, explain: explain ? 1 : undefined });
  const lists = useApi<Lists>('/mobile/expenses', { month });
  const shift = (n: number) => { const [y, m] = month.split('-').map(Number); setMonth(ym(new Date(y, m - 1 + n, 1))); setExplain(false); };
  const f = data?.figures;
  const limit = data?.limits.entries_per_month;
  return (
    <Screen onRefresh={reload} header={<TopBar title={`Hello, ${boot?.user.name.split(' ')[0] ?? ''}`} subtitle="Your money and grocery lists" />}>
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {adding && lists.data ? <MoneyEntry income categories={lists.data.categories} incomeCategories={lists.data.income_categories} methods={lists.data.methods} onSaved={() => { reload(); lists.reload(); }} />
        : <Button title="Add money in or out" icon="add-circle-outline" onPress={() => setAdding(true)} style={{ marginBottom: 8 }} />}
      {adding ? <Button title="Done" small kind="ghost" onPress={() => setAdding(false)} style={{ alignSelf: 'flex-end', marginBottom: 4 }} /> : null}
      {limit && data ? <T size={12} muted style={{ marginBottom: 6 }}>{data.entries_this_month} of {limit} free entries this month · <T size={12} color={colors.brandText} weight="700" >Personal Plus has no limit</T></T> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 6 }}>
        <IconButton icon="arrow-back" label="Previous month" onPress={() => shift(-1)} />
        <T weight="800" size={16}>{f?.label ?? ''}</T>
        <IconButton icon="chevron-forward" label="Next month" onPress={() => shift(1)} />
      </View>
      {!data && !error ? <Loading /> : null}
      {f ? (
        <>
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
            <Stat label="Received" value={rupees(f.income, { decimals: false })} tone={colors.good} />
            <Stat label="Spent" value={rupees(f.spent, { decimals: false })} hint={`${rupees(f.per_day, { decimals: false })} a day`} />
            <Stat label={f.saved < 0 ? 'Over by' : 'Saved'} value={rupees(Math.abs(f.saved), { decimals: false })} tone={f.saved < 0 ? colors.danger : undefined} hint={f.saving_rate !== null ? `${f.saving_rate}%` : undefined} />
          </View>
          <Section title="Report">
            <Glass>
              {data?.explain ? (
                <>
                  <T size={15} style={{ lineHeight: 22 }}>{data.explain.text}</T>
                  <T size={11} muted style={{ marginTop: 6 }}>{data.explain.source === 'ai' ? '✨ Explained by AI from your totals' : data.explain.source === 'rules' ? 'Worked out by BilloMind from your totals' : ''}</T>
                </>
              ) : <Button title="Explain my month" icon="sparkles-outline" onPress={() => setExplain(true)} />}
            </Glass>
          </Section>
          {Object.keys(f.spent_by_category).length ? <Section title="Where it went"><Glass><Bars data={f.spent_by_category} color={colors.cta} /></Glass></Section> : null}
          {Object.keys(f.income_by_source).length ? <Section title="Where it came from"><Glass><Bars data={f.income_by_source} color={colors.good} /></Glass></Section> : null}
          <Button title="All entries" kind="ghost" onPress={() => router.push('/expenses')} />
        </>
      ) : null}
      <View style={{ height: 70 }} />
    </Screen>
  );
}

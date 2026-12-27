import React, { useState } from 'react';
import { View } from 'react-native';

import { Pie, slices } from '@/components/personal/Pie';
import { Chip, ErrorNote, Glass, Loading, Row, Screen, Section, Stat, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { rupees, shortDate } from '@/lib/money';
import type { Report } from '@/lib/types';
import { useApi } from '@/lib/useApi';

const RANGES = { today: 'Today', yesterday: 'Yesterday', '7d': '7 days', '30d': '30 days', month: 'This month' } as const;

export default function Reports() {
  const { colors } = useAuth();
  const [range, setRange] = useState<keyof typeof RANGES>('today');
  const { data, error, loading, reload } = useApi<Report>('/mobile/reports', { range });
  const r = data;
  const maxDay = Math.max(1, ...(r?.daily.map((d) => d.total) ?? [1]));

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {(Object.keys(RANGES) as (keyof typeof RANGES)[]).map((k) => <Chip key={k} label={RANGES[k]} active={range === k} onPress={() => setRange(k)} />)}
      </View>
      {error && !r ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!r && !error ? <Loading /> : null}
      {r ? (
        <>
          <T muted size={12} style={{ marginBottom: 8 }}>{shortDate(r.from)}{r.from !== r.to ? ' – ' + shortDate(r.to) : ''}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Stat label="Net sales" value={rupees(r.kpi.net_sales, { decimals: false })} hint={`${r.kpi.bills} bill(s)`} />
            <Stat label="Average bill" value={rupees(r.kpi.average_bill, { decimals: false })} />
            <Stat label="GST collected" value={rupees(r.kpi.tax, { decimals: false })} hint={`on ${rupees(r.kpi.taxable, { decimals: false })} taxable`} />
            {r.kpi.gross_profit !== null ? <Stat label="Gross profit" value={rupees(r.kpi.gross_profit, { decimals: false })} tone={r.kpi.gross_profit >= 0 ? colors.good : colors.danger} /> : null}
          </View>
          {r.kpi.cancelled_bills ? <T muted size={12}>{r.kpi.cancelled_bills} cancelled bill(s) worth {rupees(r.kpi.cancelled_value)} left out.</T> : null}

          {r.daily.length > 1 ? (
            <Glass style={{ marginTop: 12 }}>
              <T weight="700" style={{ marginBottom: 8 }}>By day</T>
              {r.daily.map((d) => (
                <View key={d.date} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <T size={12} muted style={{ width: 52 }}>{d.label}</T>
                  <View style={{ flex: 1, height: 12, backgroundColor: colors.brandSoft, borderRadius: 6, overflow: 'hidden' }}>
                    <View style={{ width: `${(d.total / maxDay) * 100}%`, height: '100%', backgroundColor: colors.brand, borderRadius: 6 }} />
                  </View>
                  <T size={12} style={{ width: 80, textAlign: 'right' }}>{rupees(d.total, { decimals: false })}</T>
                </View>
              ))}
            </Glass>
          ) : null}

          {r.categories.length > 0 ? (
            <Section title="Sales by category">
              <Glass><Pie data={slices(Object.fromEntries(r.categories.map((c) => [c.category, c.revenue])), colors.dark)} total={r.categories.reduce((t, c) => t + c.revenue, 0)} centreLabel="Sales" /></Glass>
            </Section>
          ) : null}
          {r.payments.length > 0 ? (
            <Section title="How customers paid">
              <Glass><Pie data={slices(Object.fromEntries(r.payments.map((p) => [p.method, p.amount])), colors.dark)} total={r.payments.reduce((t, p) => t + p.amount, 0)} centreLabel="Paid" /></Glass>
            </Section>
          ) : null}
          <Section title="Payments">
            <Glass padded={false} style={{ paddingHorizontal: 14 }}>
              {r.payments.length === 0 ? <T muted style={{ paddingVertical: 12 }}>No payments.</T> : r.payments.map((p, i) => (
                <Row key={i} title={p.method} subtitle={p.count ? `${p.count} payment(s)` : undefined} right={<T weight="700">{rupees(p.amount)}</T>} />
              ))}
            </Glass>
          </Section>
          <Section title="Top items">
            <Glass padded={false} style={{ paddingHorizontal: 14 }}>
              {r.items.length === 0 ? <T muted style={{ paddingVertical: 12 }}>Nothing sold.</T> : r.items.map((it, i) => (
                <Row key={i} title={`${i + 1}. ${it.name}`} subtitle={`${it.category} · qty ${it.qty} · ${it.bills} bill(s)`} right={<T weight="700">{rupees(it.revenue, { decimals: false })}</T>} />
              ))}
            </Glass>
          </Section>
          {r.categories.length > 1 ? (
            <Section title="Categories">
              <Glass padded={false} style={{ paddingHorizontal: 14 }}>
                {r.categories.map((c, i) => <Row key={i} title={c.category} subtitle={`${c.items} item(s) · qty ${c.qty}`} right={<T weight="700">{rupees(c.revenue, { decimals: false })}</T>} />)}
              </Glass>
            </Section>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

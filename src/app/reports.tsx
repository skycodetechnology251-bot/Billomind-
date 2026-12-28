import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { CoachCard } from '@/components/AiCoach';
import { AreaTrend, shortRupees } from '@/components/goals';
import { TargetCard } from '@/components/MonthGoal';
import { Pie, slices } from '@/components/personal/Pie';
import { Chip, ErrorNote, Glass, Loading, Row, Screen, Section, Stat, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { PressScale } from '@/lib/motion';
import { rupees, shortDate } from '@/lib/money';
import type { Report } from '@/lib/types';
import { useApi } from '@/lib/useApi';

const RANGES = { today: 'Today', yesterday: 'Yesterday', '7d': '7 days', '30d': '30 days', month: 'This month' } as const;

/** Reports: a Sale / Product switch. Sale has the trend, the figures and the month's target; Product has categories and best sellers. */
export default function Reports() {
  const { colors } = useAuth();
  const { coach } = useLocalSearchParams<{ coach?: string }>();
  const [tab, setTab] = useState<'sale' | 'product'>('sale');
  const [range, setRange] = useState<keyof typeof RANGES>('month');
  const [cat, setCat] = useState<string | null>(null);
  const { data, error, loading, reload } = useApi<Report>('/mobile/reports', { range });
  const r = data;
  const items = (r?.items ?? []).filter((it) => !cat || it.category === cat);
  const catMax = Math.max(1, ...(r?.categories.map((c) => c.revenue) ?? [1]));

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      {/* Sale / Product */}
      <View style={{ flexDirection: 'row', padding: 4, borderRadius: 16, backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: colors.glassEdge, boxShadow: colors.shadowSmall, marginBottom: 12 }}>
        {(['sale', 'product'] as const).map((k) => (
          <PressScale key={k} onPress={() => setTab(k)} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} outerStyle={{ flex: 1 }} scaleTo={0.97}
            style={{ alignItems: 'center', paddingVertical: 11, borderRadius: 12, backgroundColor: tab === k ? colors.cta : 'transparent', boxShadow: tab === k ? `0 4px 12px ${colors.cta}44` : undefined }}>
            <T weight="800" color={tab === k ? colors.onCta : colors.muted}>{k === 'sale' ? 'Sale' : 'Product'}</T>
          </PressScale>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {(Object.keys(RANGES) as (keyof typeof RANGES)[]).map((k) => <Chip key={k} label={RANGES[k]} active={range === k} onPress={() => { setRange(k); setCat(null); }} />)}
      </View>
      {error && !r ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!r && !error ? <Loading /> : null}
      {tab === 'sale' ? <CoachCard kind="sales" body={{ range }} auto={coach === '1'} title="AI sales coach" intro="How this period went, and steps to sell more" /> : null}
      {r && tab === 'sale' ? (
        <>
          <Glass>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <T weight="700">Sales statistics</T>
              <T muted size={12}>{shortDate(r.from)}{r.from !== r.to ? ' – ' + shortDate(r.to) : ''}</T>
            </View>
            <T size={30} weight="800" style={{ marginTop: 4 }}>{rupees(r.kpi.net_sales, { decimals: false })}</T>
            <T size={12} muted>{r.kpi.bills} {r.kpi.bills === 1 ? 'bill' : 'bills'} · {r.kpi.items_sold} items sold</T>
            {r.daily.length > 1 || r.hourly.some((h) => h.total > 0) ? (
              <View style={{ marginTop: 10 }}>
                {r.daily.length > 1 ? (
                  <>
                    <AreaTrend values={r.daily.map((d) => d.total)} color={colors.cta} ring={colors.surface} height={130}
                      mark={r.daily.reduce((b, d, i) => (d.total > r.daily[b].total ? i : b), 0)}
                      label={`Sales by day: ${r.daily.map((d) => `${d.label} ${rupees(d.total, { decimals: false })}`).join(', ')}`} />
                    <Axis labels={r.daily.map((d) => d.label)} />
                    <T size={11} muted style={{ marginTop: 4 }}>Dot: best day, {(() => { const b = r.daily.reduce((x, d) => (d.total > x.total ? d : x), r.daily[0]); return `${b.label} · ${rupees(b.total, { decimals: false })}`; })()}</T>
                  </>
                ) : (
                  <>
                    <AreaTrend values={r.hourly.slice(7, 23).map((h) => h.total)} color={colors.cta} ring={colors.surface} height={110}
                      mark={r.hourly.slice(7, 23).reduce((b, h, i, a) => (h.total > a[b].total ? i : b), 0)} label="Sales by hour, 7 am to 11 pm" />
                    <Axis labels={['7 am', '11 am', '3 pm', '6 pm', '10 pm']} />
                  </>
                )}
              </View>
            ) : null}
          </Glass>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Stat label="Average bill" value={rupees(r.kpi.average_bill, { decimals: false })} />
            <Stat label="GST collected" value={rupees(r.kpi.tax, { decimals: false })} hint={`on ${rupees(r.kpi.taxable, { decimals: false })} taxable`} />
            {r.kpi.gross_profit !== null ? <Stat label="Gross profit" value={rupees(r.kpi.gross_profit, { decimals: false })} tone={r.kpi.gross_profit >= 0 ? colors.good : colors.danger} /> : null}
            {r.kpi.discount ? <Stat label="Discounts" value={rupees(r.kpi.discount, { decimals: false })} /> : null}
          </View>
          {r.kpi.cancelled_bills ? <T muted size={12}>{r.kpi.cancelled_bills} cancelled bill(s) worth {rupees(r.kpi.cancelled_value)} left out.</T> : null}
          {r.goal?.target ? <Section title="Target prediction"><TargetCard goal={r.goal} /></Section> : null}
          {r.payments.length > 0 ? (
            <Section title="How customers paid">
              <Glass><Pie data={slices(Object.fromEntries(r.payments.map((p) => [p.label ?? p.method, p.amount])), colors.dark)} total={r.payments.reduce((t, p) => t + p.amount, 0)} centreLabel="Paid" /></Glass>
            </Section>
          ) : null}
        </>
      ) : null}
      {r && tab === 'product' ? (
        <>
          <Glass>
            <T weight="700" style={{ marginBottom: 10 }}>Product sale by category</T>
            {r.categories.length === 0 ? <T muted>Nothing sold in this time.</T> : r.categories.map((c) => (
              <View key={c.category} style={{ marginBottom: 10 }} accessible accessibilityLabel={`${c.category}: ${rupees(c.revenue, { decimals: false })}, quantity ${c.qty}`}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                  <T size={13} weight="600" numberOfLines={1} style={{ flex: 1 }}>{c.category}</T>
                  <T size={13} weight="700">{shortRupees(c.revenue)}</T>
                </View>
                <View style={{ height: 10, borderRadius: 5, backgroundColor: colors.line, overflow: 'hidden' }}>
                  <View style={{ width: `${Math.max(2, (c.revenue / catMax) * 100)}%`, height: '100%', borderRadius: 5, backgroundColor: colors.cta }} />
                </View>
                <T size={11} muted style={{ marginTop: 2 }}>qty {c.qty} · {c.items} {c.items === 1 ? 'item' : 'items'}</T>
              </View>
            ))}
          </Glass>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Stat label="Items sold" value={String(r.kpi.items_sold)} />
            <Stat label="Categories" value={String(r.categories.length)} />
          </View>
          <Section title="Best sellers">
            {r.categories.length > 1 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: -4 }}>
                <Chip label="All" active={!cat} onPress={() => setCat(null)} />
                {r.categories.map((c) => <Chip key={c.category} label={c.category} active={cat === c.category} onPress={() => setCat(c.category)} />)}
              </View>
            ) : null}
            <Glass padded={false} style={{ paddingHorizontal: 14 }}>
              {items.length === 0 ? <T muted style={{ paddingVertical: 12 }}>Nothing sold.</T> : items.map((it, i) => (
                <Row key={`${it.name}${i}`} title={`${i + 1}. ${it.name}`} subtitle={`${it.category} · ${it.bills} bill(s)`}
                  right={<View style={{ alignItems: 'flex-end' }}>
                    <View style={{ borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: colors.brandSoft }}><T size={12} weight="800" color={colors.brandText}>Sold {it.qty}</T></View>
                    <T size={12} muted style={{ marginTop: 2 }}>{rupees(it.revenue, { decimals: false })}</T>
                  </View>} />
              ))}
            </Glass>
          </Section>
        </>
      ) : null}
    </Screen>
  );
}

/** Up to five labels spread under a chart: first, last and evenly between. */
function Axis({ labels }: { labels: string[] }) {
  const n = Math.min(5, labels.length);
  const pick = n <= 1 ? labels : Array.from({ length: n }, (_, i) => labels[Math.round((i * (labels.length - 1)) / (n - 1))]);
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
      {pick.map((l, i) => <T key={i} size={11} muted>{l}</T>)}
    </View>
  );
}

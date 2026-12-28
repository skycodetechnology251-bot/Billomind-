import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/Icon';
import { MoneySheet } from '@/components/personal/MoneySheet';
import { SavingsCard, SubscriptionStack, type SavingsGoal, type Subscriptions } from '@/components/personal/Goals';
import { Pie, slices } from '@/components/personal/Pie';
import { Button, Chip, ErrorNote, Glass, IconButton, Loading, Screen, Section, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { rupees, shortDate } from '@/lib/money';
import { useApi } from '@/lib/useApi';

type Report = {
  figures: { label: string; income: number; spent: number; saved: number; saving_rate: number | null; per_day: number; income_by_source: Record<string, number>; spent_by_category: Record<string, number>; entries: number };
  explain: { text: string; source: 'ai' | 'rules' | 'limit' } | null;
  limits: Record<string, number | null>; plus: boolean; entries_this_month: number;
  goal?: SavingsGoal; subscriptions?: Subscriptions;
};
type Statement = { closing: number; lines: { id: number; date: string; kind: 'income' | 'expense'; category: string; amount: number; note: string | null }[] };
const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

function Action({ icon, label, tint, onPress }: { icon: IconName; label: string; tint: string; onPress: () => void }) {
  const { colors } = useAuth();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 6, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }}>
        <Icon name={icon} size={24} color={tint} />
      </View>
      <T size={12} weight="700">{label}</T>
    </Pressable>
  );
}

/** Personal accounts' home: a wallet card (balance, in, out), quick actions, the month in a pie chart, the report in words, latest entries. */
export function PersonalHome() {
  const { boot, colors } = useAuth();
  const insets = useSafeAreaInsets();
  const [month, setMonth] = useState(ym(new Date()));
  const [explain, setExplain] = useState(false);
  const [view, setView] = useState<'spent' | 'income'>('spent');
  const [sheet, setSheet] = useState<'income' | 'expense' | null>(null);
  const { data, error, reload } = useApi<Report>('/mobile/money/report', { month, explain: explain ? 1 : undefined });
  const st = useApi<Statement>('/mobile/money/statement', { month });
  const shift = (n: number) => { const [y, m] = month.split('-').map(Number); setMonth(ym(new Date(y, m - 1 + n, 1))); setExplain(false); };
  const f = data?.figures;
  const limit = data?.limits.entries_per_month;
  const refresh = () => { reload(); st.reload(); };
  const pie = f ? slices(view === 'spent' ? f.spent_by_category : f.income_by_source, !!colors.dark) : [];

  const header = (
    <LinearGradient colors={colors.barGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={{ paddingTop: insets.top + 14, paddingHorizontal: 18, paddingBottom: 22, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <T color="#FFFFFF" size={13} style={{ opacity: 0.9 }}>Hello, {boot?.user.name.split(' ')[0] ?? ''}</T>
          <T color="#FFFFFF" size={15} weight="700">{f?.label ?? ' '}</T>
        </View>
        <IconButton icon="arrow-back" label="Previous month" color="#FFFFFF" onPress={() => shift(-1)} />
        <IconButton icon="chevron-forward" label="Next month" color="#FFFFFF" onPress={() => shift(1)} />
      </View>
      <T color="#FFFFFF" size={12} style={{ opacity: 0.85, marginTop: 14 }}>Balance</T>
      <T color="#FFFFFF" size={38} weight="800" style={{ letterSpacing: -1 }}>{st.data ? rupees(st.data.closing, { decimals: false }) : '—'}</T>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
        {[['In', f?.income ?? 0, 'arrow-down'], ['Out', f?.spent ?? 0, 'arrow-up']].map(([l, v, ic]) => (
          <View key={String(l)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 14, padding: 10 }}>
            <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center' }}><Icon name={ic as IconName} size={18} color="#FFFFFF" /></View>
            <View><T color="#FFFFFF" size={11} style={{ opacity: 0.9 }}>{l === 'In' ? 'Money in' : 'Money out'}</T><T color="#FFFFFF" size={16} weight="800">{rupees(Number(v), { decimals: false })}</T></View>
          </View>
        ))}
      </View>
    </LinearGradient>
  );

  return (
    <Screen onRefresh={refresh} header={header}>
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      <Glass>
        <View style={{ flexDirection: 'row' }}>
          <Action icon="add-circle-outline" label="Money in" tint={colors.good} onPress={() => setSheet('income')} />
          <Action icon="remove" label="Money out" tint={colors.cta} onPress={() => setSheet('expense')} />
          <Action icon="receipt-outline" label="Statement" tint={colors.brandText} onPress={() => router.push('/(tabs)/statement')} />
          <Action icon="bag-handle-outline" label="Groceries" tint={colors.brandText} onPress={() => router.push('/(tabs)/groceries')} />
        </View>
      </Glass>
      {limit && data ? <T size={12} muted style={{ marginBottom: 6, textAlign: 'center' }}>{data.entries_this_month} of {limit} free entries this month · Personal Plus has no limit</T> : null}
      {!data && !error ? <Loading /> : null}
      {f ? (
        <>
          {data?.goal ? <SavingsCard goal={data.goal} current={month === ym(new Date())} onChanged={refresh} /> : null}
          <Section title="This month">
            <Glass>
              <View style={{ flexDirection: 'row', marginBottom: 8 }}>
                <Chip label="Spent" active={view === 'spent'} onPress={() => setView('spent')} />
                <Chip label="Received" active={view === 'income'} onPress={() => setView('income')} />
                <View style={{ flex: 1 }} />
                {f.saving_rate !== null ? <T size={12} muted style={{ alignSelf: 'center' }}>Saved {f.saving_rate}%</T> : null}
              </View>
              <Pie data={pie} total={view === 'spent' ? f.spent : f.income} centreLabel={view === 'spent' ? 'Spent' : 'Received'} />
            </Glass>
          </Section>
          {data?.subscriptions ? <SubscriptionStack subs={data.subscriptions} /> : null}
          <Section title="Your month in words">
            <Glass>
              {data?.explain ? (
                <>
                  <T size={15} style={{ lineHeight: 23 }}>{data.explain.text}</T>
                  <T size={11} muted style={{ marginTop: 8 }}>{data.explain.source === 'ai' ? '✨ Explained by AI from your totals' : data.explain.source === 'rules' ? 'Worked out by BilloMind from your totals' : ''}</T>
                </>
              ) : (
                <>
                  <T size={14} muted style={{ marginBottom: 10 }}>Get a short explanation of where your money came from and went, and how to save.</T>
                  <Button title="Explain my month" icon="sparkles-outline" onPress={() => setExplain(true)} />
                </>
              )}
            </Glass>
          </Section>
          <Section title="Latest">
            <Glass padded={false} style={{ paddingHorizontal: 14 }}>
              {(st.data?.lines ?? []).slice(0, 5).map((l) => (
                <View key={l.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.line, gap: 10 }}>
                  <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: l.kind === 'income' ? 'rgba(56,142,60,0.12)' : colors.brandSoft }}>
                    <Icon name={l.kind === 'income' ? 'arrow-down' : 'arrow-up'} size={16} color={l.kind === 'income' ? colors.good : colors.cta} />
                  </View>
                  <View style={{ flex: 1 }}><T weight="700">{l.category}</T><T size={12} muted>{shortDate(l.date)}{l.note ? ` · ${l.note}` : ''}</T></View>
                  <T weight="800" color={l.kind === 'income' ? colors.good : colors.text}>{l.kind === 'income' ? '+' : '−'}{rupees(l.amount, { decimals: false })}</T>
                </View>
              ))}
              {st.data && st.data.lines.length === 0 ? <T muted style={{ paddingVertical: 14 }}>Nothing yet. Tap Money in or Money out.</T> : null}
              <Button title="See full statement" kind="ghost" small onPress={() => router.push('/(tabs)/statement')} style={{ alignSelf: 'center', marginVertical: 10 }} />
            </Glass>
          </Section>
        </>
      ) : null}
      <View style={{ height: 70 }} />
      <MoneySheet kind={sheet} onClose={() => setSheet(null)} onSaved={refresh} />
    </Screen>
  );
}

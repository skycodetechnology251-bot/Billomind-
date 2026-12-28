import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { AmountSheet, Progress, shortRupees } from '@/components/goals';
import { Icon } from '@/components/Icon';
import { Glass, Section, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { shortDate } from '@/lib/money';
import { Appear, PressScale } from '@/lib/motion';

export type SavingsGoal = { target: number | null; saved: number; percent: number | null; left: number | null; days_left: number; per_day: number; streak: number };
export type Subscriptions = { items: { id: number; title: string; amount: number; repeat: string; due_on: string | null; days: number | null }[]; monthly: number };

/** The month's savings target: saved so far, a progress track, what is left, and the streak of months met. */
export function SavingsCard({ goal, current, onChanged }: { goal: SavingsGoal; current: boolean; onChanged: () => void }) {
  const { colors } = useAuth();
  const [edit, setEdit] = useState(false);
  const sheet = (
    <AmountSheet open={edit} title="Monthly savings target" current={goal.target} onClose={() => setEdit(false)}
      text="How much do you want to keep each month (money in minus money out)? Meet it month after month to grow your streak."
      onSave={async (r) => { await api.post('/mobile/money/goal', { amount: r }); onChanged(); }} />
  );
  if (!goal.target) {
    return (
      <>
        <PressScale onPress={() => setEdit(true)} accessibilityRole="button" accessibilityLabel="Set a savings target" scaleTo={0.98}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border, backgroundColor: colors.glassStrong }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.brandChip, alignItems: 'center', justifyContent: 'center' }}><Icon name="savings" size={22} color={colors.brandText} /></View>
          <View style={{ flex: 1 }}>
            <T weight="700">Set a savings target</T>
            <T size={12} muted>{goal.saved > 0 ? `You have kept ${shortRupees(goal.saved)} so far this month.` : 'Pick an amount to keep each month and track it here.'}</T>
          </View>
          <Icon name="chevron-forward" size={20} color={colors.muted} />
        </PressScale>
        {sheet}
      </>
    );
  }
  const pct = goal.percent ?? 0;
  const met = goal.saved >= goal.target;
  return (
    <Appear delay={80}>
      <View style={{ borderRadius: 20, backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: colors.glassEdge, boxShadow: colors.shadow, overflow: 'hidden', marginBottom: 12 }}>
        <View style={{ padding: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <T size={13} muted style={{ flex: 1 }}>Saved this month</T>
            <PressScale onPress={() => setEdit(true)} accessibilityRole="button" accessibilityLabel="Change the savings target" style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingLeft: 8 }}>
              <Icon name="edit" size={15} color={colors.brandText} /><T size={12} weight="700" color={colors.brandText}>Change</T>
            </PressScale>
          </View>
          <T size={34} weight="800" style={{ letterSpacing: -0.5 }}>{shortRupees(Math.max(0, goal.saved))}</T>
          <T size={13} muted>out of <T size={13} weight="800">{shortRupees(goal.target)}</T> target</T>
          <View style={{ marginTop: 14 }}>
            <Progress pct={pct} color={colors.cta} track={colors.line} height={12} gradient={met ? [colors.good, colors.good] as const : colors.barGradient} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
            <T size={12} muted>{current ? (met ? 'Target met' : `${goal.days_left} ${goal.days_left === 1 ? 'day' : 'days'} left · keep about ${shortRupees(goal.per_day)}/day`) : `${pct}% of the target`}</T>
            <T size={12} weight="800">{met ? `${shortRupees(goal.saved - goal.target)} extra` : `${shortRupees(goal.left)} to go`}</T>
          </View>
        </View>
        <LinearGradient colors={colors.barGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 11 }}>
          <T size={13} color="#FFFFFF" style={{ flex: 1 }} numberOfLines={1}>
            {goal.saved > 0 ? <>You kept <T size={13} weight="800" color="#FFFFFF">{shortRupees(goal.saved)}</T> this month</> : 'Spent more than came in so far'}
          </T>
          {goal.streak > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }} accessible accessibilityLabel={`${goal.streak} month streak`}>
              <Icon name="fire" size={17} color="#FFD27A" filled />
              <T size={13} weight="800" color="#FFFFFF">× {goal.streak}</T>
            </View>
          ) : null}
        </LinearGradient>
      </View>
      {sheet}
    </Appear>
  );
}

/**
 * Repeating bills (rent, Netflix, phone recharge) from reminders, stacked like cards: later ones as tabs at the
 * top, the next one due in front with its amount.
 */
export function SubscriptionStack({ subs }: { subs: Subscriptions }) {
  const { colors } = useAuth();
  const [first, ...rest] = subs.items;
  const go = () => router.push('/reminders');
  return (
    <Section title="Bills and subscriptions" right={<PressScale onPress={go} accessibilityRole="button"><T size={13} weight="700" color={colors.brandText}>{first ? 'See all' : 'Add'}</T></PressScale>}>
      {!first ? (
        <Glass>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.brandChip, alignItems: 'center', justifyContent: 'center' }}><Icon name="subscriptions" size={21} color={colors.brandText} /></View>
            <T size={13} muted style={{ flex: 1 }}>Add rent, Netflix, phone recharge or EMI as a repeating reminder with its amount. They show here, with what they cost each month.</T>
          </View>
        </Glass>
      ) : (
        <PressScale onPress={go} scaleTo={0.98} accessibilityRole="button"
          accessibilityLabel={`${subs.items.length} repeating bills, about ${shortRupees(subs.monthly)} a month. Next: ${first.title}, ${shortRupees(first.amount)}`}>
          {rest.slice(0, 2).reverse().map((s, i, a) => (
            <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 14, paddingBottom: 26, marginBottom: -14, borderTopLeftRadius: 20, borderTopRightRadius: 20,
              backgroundColor: i === a.length - 1 ? colors.brandChip : colors.surface, borderWidth: i === a.length - 1 ? 0 : 1, borderColor: colors.glassEdge }}>
              <T size={17} weight="800" color={colors.brandText} style={{ flex: 1 }} numberOfLines={1}>{s.title}</T>
              <T size={13} weight="700" color={colors.brandText}>{s.repeat}</T>
            </View>
          ))}
          <LinearGradient colors={colors.barGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 20, padding: 18, boxShadow: colors.shadow }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <T size={18} weight="800" color="#FFFFFF" style={{ flex: 1 }} numberOfLines={1}>{first.title}</T>
              <T size={13} weight="700" color="#FFFFFF">{first.repeat}</T>
            </View>
            <T size={40} weight="800" color="#FFFFFF" style={{ textAlign: 'center', marginVertical: 14, letterSpacing: -1 }}>{shortRupees(first.amount)}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <Icon name="calendar" size={15} color="#FFFFFF" />
              <T size={13} color="#FFFFFF">
                {first.days === null ? '' : first.days < 0 ? `Late by ${-first.days} ${first.days === -1 ? 'day' : 'days'}` : first.days === 0 ? 'Due today' : `Due in ${first.days} ${first.days === 1 ? 'day' : 'days'}`}
                {first.due_on ? ` · ${shortDate(first.due_on)}` : ''}
              </T>
            </View>
          </LinearGradient>
          <T size={12} muted style={{ textAlign: 'center', marginTop: 8 }}>{subs.items.length} repeating {subs.items.length === 1 ? 'bill' : 'bills'} · about {shortRupees(subs.monthly)} a month</T>
        </PressScale>
      )}
    </Section>
  );
}

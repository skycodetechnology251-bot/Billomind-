import React, { useState } from 'react';
import { View } from 'react-native';

import { AmountSheet, Progress, shortRupees } from '@/components/goals';
import { Icon, type IconName } from '@/components/Icon';
import { Glass, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Appear, PressScale } from '@/lib/motion';
import type { SalesGoal } from '@/lib/types';

/** Home, under today's card: four month tiles (with the change against last month) and the monthly target. */
export function MonthGoal({ goal, bills, onChanged }: { goal: SalesGoal; bills: number; onChanged: () => void }) {
  const [edit, setEdit] = useState(false);
  const now = new Date();
  const month = now.toLocaleDateString('en-IN', { month: 'long' });
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
        <Tile delay={90} icon="stats-chart" label={`${month} sales`} value={shortRupees(goal.total)} change={goal.change} note="vs last month, same days" />
        <Tile delay={130} icon="trending-up" label="Profit this month" value={goal.profit === null ? '—' : shortRupees(goal.profit)}
          note={goal.profit === null ? 'Add cost prices to products' : 'Before expenses, after GST'} />
        <Tile delay={170} icon="receipt" label="Bills this month" value={bills.toLocaleString('en-IN')} note={bills ? `Avg ${shortRupees(Math.round(goal.total / bills))}` : 'No bills yet'} />
        <Tile delay={210} icon="flag" label="Month forecast" value={shortRupees(goal.forecast)} note="At today's pace" />
      </View>
      <TargetCard goal={goal} onEdit={() => setEdit(true)} />
      <AmountSheet open={edit} title="Monthly sales target" current={goal.target} onClose={() => setEdit(false)}
        text="Set what you want to sell this month. Home and Reports show how far you are and what you need each day."
        onSave={async (r) => { await api.post('/mobile/target', { amount: r }); onChanged(); }} />
    </>
  );
}

/** Target prediction: the amount, a filling bar, the percentage and what is still needed per day. */
export function TargetCard({ goal, onEdit }: { goal: SalesGoal; onEdit?: () => void }) {
  const { colors } = useAuth();
  if (!goal.target) {
    return onEdit ? (
      <PressScale onPress={onEdit} accessibilityRole="button" accessibilityLabel="Set a monthly sales target" scaleTo={0.98}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border, backgroundColor: colors.glassStrong }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.brandChip, alignItems: 'center', justifyContent: 'center' }}><Icon name="flag" size={22} color={colors.brandText} /></View>
        <View style={{ flex: 1 }}>
          <T weight="700">Set a monthly target</T>
          <T size={12} muted>See how far you are, and what you need to sell each day.</T>
        </View>
        <Icon name="chevron-forward" size={20} color={colors.muted} />
      </PressScale>
    ) : null;
  }
  const pct = goal.percent ?? 0;
  const done = goal.total >= goal.target;
  return (
    <Appear delay={250}>
      <Glass>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <T weight="700" style={{ flex: 1 }}>Target for the month</T>
          {onEdit ? <PressScale onPress={onEdit} accessibilityRole="button" accessibilityLabel="Change the monthly target" style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 8 }}>
            <Icon name="edit" size={16} color={colors.brandText} /><T size={13} weight="700" color={colors.brandText}>Change</T>
          </PressScale> : null}
        </View>
        <View style={{ alignItems: 'center', marginVertical: 10, paddingVertical: 12, borderRadius: 14, backgroundColor: colors.brandSoft }}>
          <T size={28} weight="800">{shortRupees(goal.target)}</T>
          <T size={12} muted>{done ? 'Reached — well done!' : `${goal.days_left} ${goal.days_left === 1 ? 'day' : 'days'} left`}</T>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
          <T size={12} weight="700" color={done ? colors.good : colors.brandText}>{pct}%</T>
          <T size={12} weight="700">{shortRupees(goal.total)} sold</T>
        </View>
        <Progress pct={pct} color={colors.cta} track={colors.line} gradient={done ? [colors.good, colors.good] as const : colors.dark ? [colors.cta, colors.cta] as const : colors.barGradient} />
        <T size={12} muted style={{ marginTop: 8 }}>
          {done ? `You are ${shortRupees(goal.total - goal.target)} over the target.`
            : `Sell about ${shortRupees(goal.per_day_needed)} a day to reach it. At today's pace you'll make ${shortRupees(goal.forecast)}.`}
        </T>
      </Glass>
    </Appear>
  );
}

function Tile({ icon, label, value, change, note, delay }: { icon: IconName; label: string; value: string; change?: number | null; note: string; delay: number }) {
  const { colors } = useAuth();
  const up = (change ?? 0) >= 0;
  return (
    <Appear delay={delay} style={{ width: '48.4%', flexGrow: 1 }}>
      <View style={{ borderRadius: 16, backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: colors.glassEdge, boxShadow: colors.shadowSmall, overflow: 'hidden' }}>
        <View style={{ padding: 12, gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={icon} size={17} color={colors.brand} />
            </View>
            <T size={12} muted numberOfLines={1} style={{ flex: 1 }}>{label}</T>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <T size={22} weight="800" numberOfLines={1} style={{ flexShrink: 1 }}>{value}</T>
            {change !== undefined && change !== null ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: up ? 'rgba(13,122,95,0.12)' : 'rgba(186,26,26,0.1)' }}>
                <Icon name={up ? 'trending-up' : 'trending-down'} size={12} color={up ? colors.good : colors.danger} />
                <T size={11} weight="800" color={up ? colors.good : colors.danger}>{up ? '+' : ''}{change}%</T>
              </View>
            ) : null}
          </View>
        </View>
        <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingHorizontal: 12, paddingVertical: 7 }}>
          <T size={11} muted numberOfLines={1}>{note}</T>
        </View>
      </View>
    </Appear>
  );
}

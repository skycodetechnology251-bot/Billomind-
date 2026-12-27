import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Badge, Button, ErrorNote, Glass, Loading, Screen, Section, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { rupees, shortDate } from '@/lib/money';
import { useApi } from '@/lib/useApi';

type Limits = { branches: number | null; users: number | null; products: number | null; invoices_per_month: number | null };
type PlanRow = { code: string; name: string; monthly: number; yearly: number; limits: Limits; pay_monthly: boolean; pay_yearly: boolean; current: boolean };
type Billing = {
  current: { plan: string | null; plan_code?: string; status: string; cycle?: string; days_left?: number | null; has_access: boolean; ends_at?: string | null; autopay?: boolean };
  due: { label: string; state: string; amount: number; due_on: string | null; plan: string | null } | null;
  plans: PlanRow[];
  payments: { date: string | null; amount: number; status: string; reference: string | null; method: string | null }[];
  online: boolean;
};

const STATUS: Record<string, [string, 'good' | 'warn' | 'bad' | 'neutral']> = {
  active: ['Active', 'good'], trialing: ['Free trial', 'warn'], pending: ['Waiting for payment', 'warn'], past_due: ['Payment failed', 'bad'],
  halted: ['Payment failed', 'bad'], expired: ['Ended', 'bad'], cancelled: ['Cancelled', 'neutral'], none: ['No plan', 'neutral'],
};
const lim = (n: number | null, label: string) => `${n === null ? 'Unlimited' : n.toLocaleString('en-IN')} ${label}`;

/**
 * Plan and billing: the shop's plan, what is due, and paying for a plan with Razorpay. Paying opens Razorpay's own
 * secure page in the browser; the plan switches on when Razorpay confirms the payment (usually within a minute).
 */
export default function BillingScreen() {
  const { colors, reload: reloadBoot } = useAuth();
  const { data, error, loading, reload, setData } = useApi<Billing>('/mobile/billing');
  const [cycle, setCycle] = useState<'yearly' | 'monthly'>('monthly');
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);
  const polls = useRef(0);

  // After paying, check every 5 seconds (for about a minute) until Razorpay's confirmation arrives.
  useEffect(() => {
    if (!waiting) return;
    polls.current = 0;
    const t = setInterval(async () => {
      polls.current += 1;
      try {
        const d = await api.get<Billing>('/mobile/billing');
        setData(d);
        if (d.current.status === 'active' && d.current.has_access) {
          clearInterval(t);
          setWaiting(false);
          setNote('Payment confirmed. Your plan is active.');
          reloadBoot().catch(() => undefined);
          return;
        }
      } catch { /* offline for a moment: try again */ }
      if (polls.current >= 12) { clearInterval(t); setWaiting(false); }
    }, 5000);
    return () => clearInterval(t);
  }, [waiting, setData, reloadBoot]);
  // Coming back to the app (from the browser) refreshes the plan.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') reload(); });
    return () => sub.remove();
  }, [reload]);

  const pay = async (p: PlanRow) => {
    setBusy(p.code);
    setNote(null);
    try {
      const r = await api.post<{ url: string }>('/mobile/billing/checkout', { plan: p.code, cycle });
      await WebBrowser.openBrowserAsync(r.url, { toolbarColor: colors.appBar, controlsColor: colors.onAppBar, showTitle: true, enableBarCollapsing: true });
      setNote('If you finished paying, your plan switches on as soon as Razorpay confirms it, usually within a minute.');
      setWaiting(true);
      reload();
    } catch (e) {
      setNote(e instanceof ApiError ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  if (!data) return <Screen>{error ? <ErrorNote message={error} onRetry={reload} /> : <Loading />}</Screen>;
  const c = data.current;
  const [label, tone] = STATUS[c.status] ?? [c.status, 'neutral' as const];
  const hasYearly = data.plans.some((p) => p.yearly > 0);
  const saveMost = Math.max(0, ...data.plans.map((p) => (p.monthly > 0 && p.yearly > 0 ? Math.round(100 - (p.yearly * 100) / (p.monthly * 12)) : 0)));

  return (
    <Screen refreshing={loading} onRefresh={reload}>
      {/* The current plan */}
      <Glass>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brandChip, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="card" size={24} color={colors.brandText} />
          </View>
          <View style={{ flex: 1 }}>
            <T size={12} muted>Your plan</T>
            <T size={20} weight="800">{c.plan ?? 'No plan yet'}</T>
          </View>
          <Badge label={label} tone={tone} />
        </View>
        <T muted size={13} style={{ marginTop: 10 }}>
          {c.ends_at ? `${c.status === 'trialing' ? 'Trial ends' : c.autopay ? 'Renews' : 'Paid until'} ${shortDate(c.ends_at)}${typeof c.days_left === 'number' ? ` · ${c.days_left} day(s) left` : ''}` : 'Choose a plan below.'}
          {c.autopay ? ' · Razorpay renews it by itself.' : ''}
        </T>
        {data.due ? (
          <View style={{ marginTop: 12, borderRadius: 8, padding: 12, backgroundColor: data.due.state === 'soon' ? colors.accentSoft : 'rgba(186,26,26,0.08)' }}>
            <T weight="700" color={data.due.state === 'soon' ? colors.accentText : colors.danger}>{data.due.label}</T>
            <T size={13} muted>{data.due.plan && data.due.plan !== c.plan ? data.due.plan + ' plan · ' : ''}{data.due.amount ? rupees(data.due.amount) : ''}{data.due.due_on ? ` · due ${shortDate(data.due.due_on)}` : ''}</T>
          </View>
        ) : null}
      </Glass>

      {waiting ? (
        <Glass style={{ borderColor: colors.brand }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <ActivityIndicator color={colors.brandText} />
            <T style={{ flex: 1 }}>Waiting for Razorpay to confirm the payment…</T>
          </View>
        </Glass>
      ) : null}
      {note && !waiting ? <Glass><T>{note}</T></Glass> : null}

      <Section title="Choose a plan">
        {/* How often to pay: one switch for all plans. */}
        {hasYearly ? (
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', padding: 4, borderRadius: 26, marginBottom: 12, backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: colors.glassEdge }}>
            {(['monthly', 'yearly'] as const).map((k) => (
              <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: cycle === k }} onPress={() => setCycle(k)}
                style={{ flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 22, backgroundColor: cycle === k ? colors.brand : 'transparent' }}>
                <T weight="800" color={cycle === k ? '#FFFFFF' : colors.text}>{k === 'monthly' ? 'Pay monthly' : 'Pay yearly'}</T>
                {k === 'yearly' && saveMost > 0 ? <T size={11} weight="600" color={cycle === k ? '#FFFFFF' : colors.good}>Save up to {saveMost}%</T> : <T size={11} color={cycle === k ? '#FFFFFF' : colors.muted}>{k === 'monthly' ? 'Cancel any time' : 'One payment a year'}</T>}
              </Pressable>
            ))}
          </View>
        ) : null}
        {!data.online ? <T muted size={13} style={{ marginBottom: 10 }}>Online payment is not set up yet. Ask your BilloMind administrator, or pay on the website.</T> : null}
        {data.plans.map((p) => {
          const price = cycle === 'yearly' ? p.yearly : p.monthly;
          // A plan Razorpay already renews by itself is not paid again here (that would charge twice).
          const autoRenews = p.current && !!c.autopay;
          const canPay = (cycle === 'yearly' ? p.pay_yearly : p.pay_monthly) && !autoRenews;
          return (
            <Glass key={p.code} style={p.current ? { borderColor: colors.brand, borderWidth: 2 } : undefined}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <T size={17} weight="800">{p.name}</T>
                  <T size={13} muted style={{ marginTop: 4 }}>
                    {[lim(p.limits.branches, 'branch(es)'), lim(p.limits.users, 'users'), lim(p.limits.products, 'products'), lim(p.limits.invoices_per_month, 'bills a month')].join(' · ')}
                  </T>
                </View>
                {p.current ? <Badge label="Current" tone="brand" /> : null}
              </View>
              {/* Always the cost per month; yearly also shows the one payment and what it saves. */}
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 10 }}>
                <T size={26} weight="800">{rupees(cycle === 'yearly' ? Math.floor(p.yearly / 12) : p.monthly, { decimals: false })}</T>
                <T muted>/ month</T>
                {cycle === 'yearly' && p.monthly > 0 && p.yearly > 0 && p.yearly < p.monthly * 12
                  ? <View style={{ marginLeft: 'auto' }}><Badge label={`Save ${rupees(p.monthly * 12 - p.yearly, { decimals: false })}`} tone="good" /></View> : null}
              </View>
              <T size={12} muted>{cycle === 'yearly' ? `${rupees(p.yearly, { decimals: false })} paid once a year` : `Paid every month${p.yearly > 0 ? ` · or ${rupees(p.yearly, { decimals: false })} a year` : ''}`}</T>
              <Button title={autoRenews ? 'Renews by itself' : canPay ? `${p.current ? 'Renew' : 'Pay'} ${rupees(price, { decimals: false })} ${cycle === 'yearly' ? 'for a year' : 'for a month'}` : `${cycle === 'yearly' ? 'Yearly' : 'Monthly'} payment not available online`} icon={autoRenews ? 'checkmark-circle-outline' : 'card-outline'}
                disabled={!canPay || !!busy} busy={busy === p.code} onPress={() => pay(p)} style={{ marginTop: 12 }} />
            </Glass>
          );
        })}
        <T size={12} muted style={{ textAlign: 'center', marginTop: 4 }}>{"Payments are made on Razorpay's secure page: UPI, cards, net banking. BilloMind never sees your card."}</T>
      </Section>

      {data.payments.length ? (
        <Section title="Payments">
          <Glass padded={false} style={{ paddingHorizontal: 14 }}>
            {data.payments.map((x, i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 11, borderBottomWidth: i < data.payments.length - 1 ? 1 : 0, borderColor: colors.line }}>
                <View style={{ flex: 1 }}>
                  <T weight="600">{rupees(x.amount)}</T>
                  <T size={12} muted numberOfLines={1}>{[shortDate(x.date), x.method, x.reference].filter(Boolean).join(' · ')}</T>
                </View>
                <Badge label={x.status} tone={x.status === 'captured' || x.status === 'paid' ? 'good' : 'neutral'} />
              </View>
            ))}
          </Glass>
        </Section>
      ) : null}
      <View style={{ height: 40 }} />
    </Screen>
  );
}

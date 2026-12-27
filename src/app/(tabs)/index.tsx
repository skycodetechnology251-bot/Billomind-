import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, Text, View } from 'react-native';

import { Badge, Button, ErrorNote, Glass, Screen, Section, T, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { CrazyShoppeLink } from '@/components/CrazyShoppeLink';
import { PersonalHome } from '@/components/personal/PersonalHome';
import { useAuth } from '@/lib/auth';
import { font } from '@/lib/fonts';
import { dateTime, rupees, shortDate } from '@/lib/money';
import { useOrderAlerts } from '@/lib/orderAlerts';
import { alertsAllowed, scheduleReminders } from '@/lib/reminderAlerts';
import type { Dashboard, Permission, ReminderItem } from '@/lib/types';
import { Appear, NATIVE, PressScale, Skeleton, useCountUp, useReducedMotion } from '@/lib/motion';
import { useApi } from '@/lib/useApi';
import { Icon, type IconName } from '@/components/Icon';

type Action = { key: string; label: string; icon: IconName; tint: string; to: Href; need?: Permission; show?: boolean };

// Fixed colours per payment method, so a method keeps its colour whatever else was used today.
const label = (labels: Record<string, string> | undefined, m: string) => labels?.[m] ?? m.charAt(0).toUpperCase() + m.slice(1);
const METHOD_COLOURS: Record<string, string> = { cash: '#16a34a', upi: '#7c3aed', card: '#2563eb', credit: '#d97706', bank: '#0891b2', wallet: '#db2777' };

/** Home: today at a glance, quick actions, what needs attention, and the latest bills. */
/** Personal accounts get their money home; shops get the shop home. */
export default function Home() {
  const { boot } = useAuth();
  return boot?.features.personal ? <PersonalHome /> : <ShopHome />;
}

function ShopHome() {
  const { boot, colors, can } = useAuth();
  const { data, error, status, loading, reload } = useApi<Dashboard>('/mobile/dashboard');
  const { newOrders } = useOrderAlerts();
  // A new CrazyShoppe order arrived: refresh the numbers.
  useEffect(() => { if (newOrders) reload(); }, [newOrders]); // eslint-disable-line react-hooks/exhaustive-deps

  const online = !!boot?.features.online_store;
  const services = !!boot?.features.it_services;
  const first = boot?.user.name.split(' ')[0] ?? '';
  const initials = (boot?.business.name ?? 'B').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
  const alerts = (data?.online_orders_new ?? 0) + (data?.price_ideas ?? 0) + (data?.services?.renewals_30d ?? 0) + (data?.reminders?.due ?? 0);
  // Keep the phone's 9 a.m. reminder notifications up to date (only when the owner has allowed them).
  useEffect(() => {
    if (!data?.reminders) return;
    alertsAllowed().then((ok) => { if (ok) api.get<{ items: ReminderItem[] }>('/mobile/reminders').then((r) => scheduleReminders(r.items)).catch(() => undefined); });
  }, [data?.reminders]);

  const actions: Action[] = ([
    { key: 'bill', label: 'New bill', icon: 'receipt-outline', tint: colors.brand, to: '/(tabs)/bill', need: 'pos.use' },
    { key: 'scan', label: 'Scan', icon: 'scan-outline', tint: '#0284c7', to: { pathname: '/scan', params: { mode: 'bill' } }, need: 'pos.use' },
    { key: 'add', label: 'Add item', icon: 'add-circle-outline', tint: '#7c3aed', to: '/product/edit', need: 'products.manage' },
    { key: 'orders', label: 'Orders', icon: 'bag-handle-outline', tint: '#db2777', to: '/(tabs)/orders', show: online },
    { key: 'renewals', label: 'Renewals', icon: 'refresh-circle-outline', tint: '#db2777', to: '/renewals', show: services },
    { key: 'reports', label: 'Reports', icon: 'stats-chart-outline', tint: '#d97706', to: '/reports', show: !!boot?.user.is_owner },
    { key: 'customers', label: 'Customers', icon: 'people-outline', tint: '#0891b2', to: '/customers', need: 'sales.view' },
    { key: 'bills', label: 'Bills', icon: 'document-text-outline', tint: '#16a34a', to: '/(tabs)/sales', need: 'sales.view' },
    { key: 'stock', label: 'Products', icon: 'cube-outline', tint: '#4f46e5', to: '/(tabs)/products', need: 'products.view' },
  ] as Action[]).filter((a) => a.show !== false && (!a.need || can(a.need))).slice(0, 8);

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload} header={
      // Yellow header: shop, greeting and a bell for things to look at.
      <TopBar title={boot?.business.name} subtitle={`${greeting()}${first ? `, ${first}` : ''}`}
        left={<View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' }}>
          <T color="#fff" weight="800" size={16}>{initials}</T>
        </View>}
        right={<Pressable onPress={() => router.push(online ? '/(tabs)/orders' : '/(tabs)/more')} accessibilityRole="button"
          accessibilityLabel={alerts ? `${alerts} things need attention` : 'Notifications'}
          style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.dark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.55)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="notifications-outline" size={24} color={colors.onAppBar} />
          {alerts ? (
            <View style={{ position: 'absolute', top: 4, right: 4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.dark ? '#93000A' : '#BA1A1A', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
              <Text style={[{ color: '#fff', fontSize: 10 }, font('800')]}>{alerts > 99 ? '99+' : alerts}</Text>
            </View>
          ) : null}
        </Pressable>} />
    }>
      {error && !data && status === 402 ? (
        // The plan has ended: renew here (owners and billing managers) instead of an error.
        <Glass style={{ borderColor: colors.danger }}>
          <T size={17} weight="800">Your BilloMind plan has ended</T>
          <T muted style={{ marginTop: 4 }}>{can('billing.manage') ? 'Renew to keep billing. Pay with UPI, card or net banking on Razorpay.' : 'Ask the shop owner to renew the plan.'}</T>
          {can('billing.manage') ? <Button title="Renew plan" icon="card-outline" onPress={() => router.push('/billing')} style={{ marginTop: 12 }} /> : null}
        </Glass>
      ) : error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <HomeSkeleton /> : null}
      {data ? (
        <>
          {data.today ? <TodayCard data={data} /> : <ReadyCard />}

          {/* Quick actions */}
          <Glass style={{ paddingVertical: 14 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }}>
              {actions.map((a) => (
                <PressScale key={a.key} onPress={() => { if (a.key === 'scan') router.navigate('/(tabs)/bill'); router.push(a.to); }} accessibilityRole="button" accessibilityLabel={a.label}
                  scaleTo={0.88} outerStyle={{ width: '25%' }} style={{ alignItems: 'center', gap: 6 }}>
                  <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: a.key === 'bill' ? colors.cta : colors.brandChip, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name={a.icon} size={26} color={a.key === 'bill' ? colors.onCta : colors.brandText} />
                    {a.key === 'orders' && data.online_orders_new ? <Dot n={data.online_orders_new} /> : null}
                  </View>
                  <T size={12} weight="600" numberOfLines={1}>{a.label}</T>
                </PressScale>
              ))}
            </View>
          </Glass>

          <CrazyShoppeLink />
          <Attention data={data} />

          {data.payments_today && data.payments_today.length ? <PaymentsToday rows={data.payments_today} /> : null}

          {data.top_today && data.top_today.length ? (
            <Section title="Top sellers today">
              <Glass padded={false} style={{ paddingHorizontal: 14 }}>
                {data.top_today.map((t, i) => (
                  <View key={t.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderBottomWidth: i < data.top_today!.length - 1 ? 1 : 0, borderColor: colors.line }}>
                    <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: i === 0 ? colors.deal : colors.brandChip, alignItems: 'center', justifyContent: 'center' }}>
                      <T size={13} weight="800" color={i === 0 ? colors.onDeal : colors.brandText}>{i + 1}</T>
                    </View>
                    <View style={{ flex: 1 }}>
                      <T weight="600" numberOfLines={1}>{t.name}</T>
                      <T size={12} muted>{t.qty} {t.unit} sold</T>
                    </View>
                    <T weight="700">{rupees(t.revenue, { decimals: false })}</T>
                  </View>
                ))}
              </Glass>
            </Section>
          ) : null}

          {data.low_stock.count > 0 ? (
            <Section title={`Running low (${data.low_stock.count})`} right={<Pressable onPress={() => router.push({ pathname: '/(tabs)/products', params: { low: '1' } })}><T size={13} color={colors.brandText} weight="600">See all</T></Pressable>}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, marginTop: -8, marginBottom: 4 }} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8, gap: 10 }}>
                {data.low_stock.items.map((p) => (
                  <PressScale key={p.id} onPress={() => router.push({ pathname: '/product/[id]', params: { id: p.id } })} accessibilityRole="button"
                    style={{ width: 150, borderRadius: 18, padding: 12, backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: colors.border, boxShadow: colors.shadowSmall }}>
                    <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: '#f59e0b22', alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
                      <Icon name="alert-circle-outline" size={19} color={colors.warn} />
                    </View>
                    <T weight="700" numberOfLines={2} size={14}>{p.name}{p.variant ? ' · ' + p.variant : ''}</T>
                    <T size={12} color={colors.warn} weight="700" style={{ marginTop: 4 }}>{p.stock} {p.unit} left</T>
                    <T size={11} muted>Reorder at {p.reorder}</T>
                  </PressScale>
                ))}
              </ScrollView>
            </Section>
          ) : null}

          <Section title="Recent bills" right={can('sales.view') ? <Pressable onPress={() => router.push('/(tabs)/sales')}><T size={13} color={colors.brandText} weight="600">See all</T></Pressable> : undefined}>
            <Glass padded={false} style={{ paddingHorizontal: 14 }}>
              {data.recent.length === 0 ? (
                <View style={{ paddingVertical: 22, alignItems: 'center', gap: 6 }}>
                  <Icon name="receipt-outline" size={28} color={colors.muted} />
                  <T muted>No bills yet. Your first bill of the day shows here.</T>
                </View>
              ) : data.recent.map((s, i) => (
                <PressScale key={s.id} scaleTo={0.98} onPress={() => router.push({ pathname: '/sale/[id]', params: { id: s.id } })} accessibilityRole="button"
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderBottomWidth: i < data.recent.length - 1 ? 1 : 0, borderColor: colors.line }}>
                  <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: s.status === 'cancelled' ? '#dc262618' : colors.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
                    <T weight="800" color={s.status === 'cancelled' ? colors.danger : colors.brand}>{(s.customer || 'W')[0]!.toUpperCase()}</T>
                  </View>
                  <View style={{ flex: 1 }}>
                    <T weight="600" numberOfLines={1}>{s.customer || 'Walk-in customer'}</T>
                    <T size={12} muted numberOfLines={1}>{s.number} · {dateTime(s.date)}</T>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 2 }}>
                    <T weight="700" style={s.status === 'cancelled' ? { textDecorationLine: 'line-through', color: colors.muted } : undefined}>{rupees(s.total)}</T>
                    {s.status === 'cancelled' ? <Badge label="Cancelled" tone="bad" /> : <T size={11} muted>{s.methods.map((m) => label(boot?.payment_methods, m)).join(' + ')}</T>}
                  </View>
                </PressScale>
              ))}
            </Glass>
          </Section>

          {data.subscription && boot?.user.is_owner ? (
            <Pressable onPress={can('billing.manage') ? () => router.push('/billing') : undefined} accessibilityRole={can('billing.manage') ? 'button' : undefined}>
              <T muted size={12} style={{ textAlign: 'center', marginTop: 8 }}>
                {data.subscription.plan ?? 'Plan'}: {data.subscription.status === 'trialing' ? 'free trial' : data.subscription.status}{data.subscription.ends_at ? ` · till ${shortDate(data.subscription.ends_at)}` : ''}
                {can('billing.manage') ? <T size={12} weight="700" color={colors.brandText}>{'  ·  Plan and billing ›'}</T> : null}
              </T>
            </Pressable>
          ) : null}
        </>
      ) : null}
      <View style={{ height: 80 }} />
    </Screen>
  );
}

/** The coloured card: today's sales, change against yesterday, a 7-day chart, this month and the average bill. */
function TodayCard({ data }: { data: Dashboard }) {
  const { colors } = useAuth();
  const tdy = data.today ?? { bills: 0, total: 0 };
  const yday = data.yesterday ?? 0;
  const max = Math.max(1, ...data.last7.map((d) => d.total));
  const change = yday ? Math.round(((tdy.total - yday) / yday) * 100) : null;
  const avg = tdy.bills ? Math.round(tdy.total / tdy.bills) : 0;
  const week = data.last7.reduce((a, d) => a + d.total, 0);
  const today = useCountUp(tdy.total);
  const still = useReducedMotion();
  // Two soft circles drifting slowly behind the numbers.
  const [drift] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(drift, { toValue: 1, duration: 4200, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
      Animated.timing(drift, { toValue: 0, duration: 4200, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [drift, still]);
  const move = (x: number, y: number) => ({ transform: [
    { translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [0, x] }) },
    { translateY: drift.interpolate({ inputRange: [0, 1], outputRange: [0, y] }) },
  ] });
  return (
    <Appear delay={60}>
    <LinearGradient colors={[colors.brand, colors.brandStrong]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={{ borderRadius: 8, padding: 18, marginBottom: 12, overflow: 'hidden', boxShadow: colors.shadow }}>
      <Animated.View style={[{ position: 'absolute', right: -40, top: -50, width: 170, height: 170, borderRadius: 85, backgroundColor: 'rgba(255,255,255,0.12)' }, move(-18, 14)]} />
      <Animated.View style={[{ position: 'absolute', right: 40, bottom: -70, width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(255,255,255,0.08)' }, move(22, -10)]} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T color="rgba(255,255,255,0.85)" size={13} weight="600">Today{"'"}s sales</T>
        <T color="rgba(255,255,255,0.85)" size={12}>{new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</T>
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[{ color: '#fff', fontSize: 36, marginTop: 2 }, font('800')]}>
        {rupees(today, { decimals: false })}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
        <Pill icon="receipt-outline" text={`${tdy.bills} ${tdy.bills === 1 ? 'bill' : 'bills'}`} />
        {change !== null ? <Pill icon={change >= 0 ? 'trending-up' : 'trending-down'} text={`${change >= 0 ? '+' : ''}${change}% vs yesterday`} /> : null}
      </View>

      {/* Last 7 days: today stands out */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 74, gap: 7, marginTop: 16 }}
        accessibilityLabel={`Sales over the last 7 days: ${data.last7.map((d) => rupees(d.total, { decimals: false })).join(', ')}`}>
        {data.last7.map((d, i) => {
          const isToday = i === data.last7.length - 1;
          return (
            <View key={d.date} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <GrowBar height={Math.max(4, (d.total / max) * 54)} delay={250 + i * 60} color={isToday ? '#fff' : 'rgba(255,255,255,0.38)'} />
              <T size={10} color={isToday ? '#fff' : 'rgba(255,255,255,0.75)'} weight={isToday ? '800' : '500'}>
                {isToday ? 'Today' : new Date(d.date).toLocaleDateString('en-IN', { weekday: 'narrow' })}
              </T>
            </View>
          );
        })}
      </View>

      <View style={{ flexDirection: 'row', marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.22)' }}>
        <Mini label="This month" value={rupees(data.month?.total ?? week, { decimals: false })} />
        <Mini label="7 days" value={rupees(week, { decimals: false })} />
        <Mini label="Avg. bill" value={avg ? rupees(avg, { decimals: false }) : '—'} />
      </View>
    </LinearGradient>
    </Appear>
  );
}

/** For staff (sales figures are the owner's): a clear way into billing. */
function ReadyCard() {
  const { colors, can } = useAuth();
  return (
    <Appear delay={60}>
      <LinearGradient colors={[colors.brand, colors.brandStrong]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={{ borderRadius: 8, padding: 20, marginBottom: 12, overflow: 'hidden', boxShadow: colors.shadow }}>
        <View style={{ position: 'absolute', right: -40, top: -50, width: 170, height: 170, borderRadius: 85, backgroundColor: 'rgba(255,255,255,0.12)' }} />
        <T color="#fff" size={22} weight="800">Ready to bill</T>
        <T color="rgba(255,255,255,0.85)" size={13} style={{ marginTop: 4 }}>Scan or pick items, take payment, print or send the bill.</T>
        {can('pos.use') ? (
          <PressScale onPress={() => router.navigate('/(tabs)/bill')} accessibilityRole="button" accessibilityLabel="Start a bill"
            style={{ marginTop: 14, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.cta, borderRadius: 999, paddingVertical: 11, paddingHorizontal: 18 }}>
            <Icon name="receipt-outline" size={20} color={colors.onCta} />
            <T weight="700" color={colors.onCta}>Start a bill</T>
          </PressScale>
        ) : null}
      </LinearGradient>
    </Appear>
  );
}

/** One day's bar: grows up from the bottom when the card shows. */
function GrowBar({ height, delay, color }: { height: number; delay: number; color: string }) {
  const still = useReducedMotion();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) { v.setValue(1); return; }
    const a = Animated.spring(v, { toValue: 1, delay, useNativeDriver: NATIVE, speed: 10, bounciness: 6 });
    a.start();
    return () => a.stop();
  }, [v, delay, still]);
  return <Animated.View style={{ width: '100%', height, borderRadius: 4, backgroundColor: color, transformOrigin: 'bottom', transform: [{ scaleY: v }] }} />;
}

/** Grey shapes of the home screen that pulse while it loads. */
function HomeSkeleton() {
  return (
    <View>
      <Skeleton style={{ height: 250, borderRadius: 8, marginBottom: 12 }} />
      <Skeleton style={{ height: 190, borderRadius: 8, marginBottom: 12 }} />
      <Skeleton style={{ height: 18, width: 140, marginTop: 10, marginBottom: 10 }} />
      <Skeleton style={{ height: 70, borderRadius: 8, marginBottom: 10 }} />
      <Skeleton style={{ height: 70, borderRadius: 8 }} />
    </View>
  );
}

function Pill({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Icon name={icon} size={13} color="#fff" />
      <T size={12} color="#fff" weight="600">{text}</T>
    </View>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1 }}>
      <T size={11} color="rgba(255,255,255,0.75)">{label}</T>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[{ color: '#fff', fontSize: 15 }, font('800')]}>{value}</Text>
    </View>
  );
}

function Dot({ n }: { n: number }) {
  return (
    <View style={{ position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: '#BA1A1A', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 2, borderColor: '#fff' }}>
      <Text style={[{ color: '#fff', fontSize: 9 }, font('800')]}>{n > 9 ? '9+' : n}</Text>
    </View>
  );
}

/** Cards for things to act on: new online orders, price ideas, renewals and dues. */
function Attention({ data }: { data: Dashboard }) {
  const { colors } = useAuth();
  const cards: { key: string; icon: IconName; tint: string; title: string; text: string; to: Href }[] = [];
  if (data.online_orders_new > 0) cards.push({ key: 'o', icon: 'bag-handle', tint: '#FF553A', title: `${data.online_orders_new} new ${data.online_orders_new === 1 ? 'order' : 'orders'}`, text: 'CrazyShoppe · pack and ship', to: '/(tabs)/orders' });
  if (data.price_ideas > 0) cards.push({ key: 'p', icon: 'sparkles', tint: '#CF2C44', title: `${data.price_ideas} price ${data.price_ideas === 1 ? 'idea' : 'ideas'}`, text: 'Another seller changed a price', to: '/price-ideas' });
  if (data.services && data.services.renewals_30d > 0) cards.push({ key: 'r', icon: 'refresh-circle', tint: '#CF2C44', title: `${data.services.renewals_30d} renewals soon`, text: 'Due in the next 30 days', to: '/renewals' });
  if (data.reminders && data.reminders.due > 0) cards.push({ key: 'rem', icon: 'alarm', tint: '#BA1A1A', title: `${data.reminders.due} ${data.reminders.due === 1 ? 'reminder' : 'reminders'} due`, text: data.reminders.items[0]?.title ?? 'Today or late', to: '/reminders' });
  if (data.dues && data.dues.owed > 0) cards.push({ key: 'due', icon: 'hourglass', tint: data.dues.overdue > 0 ? '#BA1A1A' : '#FF553A', title: `Owed ${rupees(data.dues.owed, { decimals: false })}`,
    text: data.dues.overdue > 0 ? `${rupees(data.dues.overdue, { decimals: false })} overdue · ${data.dues.overdue_customers} late` : `${data.dues.customers} ${data.dues.customers === 1 ? 'customer' : 'customers'} · pay later`, to: '/dues' });
  if (data.services && data.services.overdue > 0) cards.push({ key: 'd', icon: 'alarm', tint: '#BA1A1A', title: `Overdue ${rupees(data.services.overdue, { decimals: false })}`, text: `${rupees(data.services.outstanding, { decimals: false })} to collect in all`, to: '/customers' });
  if (!cards.length) return null;
  return (
    <Section title="Needs attention">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, marginTop: -8, marginBottom: 4 }} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 8, gap: 10 }}>
        {cards.map((c) => (
          <PressScale key={c.key} onPress={() => router.push(c.to)} accessibilityRole="button" accessibilityLabel={`${c.title}. ${c.text}`}
            style={{ width: 236, flexDirection: 'row', gap: 10, alignItems: 'center', borderRadius: 8, padding: 12, backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: colors.border, borderLeftWidth: 4, borderLeftColor: c.tint, boxShadow: colors.shadowSmall }}>
            <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: c.tint + '1f', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={c.icon} size={20} color={c.tint} />
            </View>
            <View style={{ flex: 1 }}>
              <T weight="700" size={14} numberOfLines={1}>{c.title}</T>
              <T size={12} muted numberOfLines={2}>{c.text}</T>
            </View>
          </PressScale>
        ))}
      </ScrollView>
    </Section>
  );
}

/** How today was paid: one bar split by method, with the amounts listed under it. */
function PaymentsToday({ rows }: { rows: { method: string; amount: number }[] }) {
  const { boot, colors } = useAuth();
  const total = rows.reduce((a, r) => a + r.amount, 0) || 1;
  const colour = (m: string, i: number) => METHOD_COLOURS[m] ?? ['#64748b', '#94a3b8'][i % 2]!;
  return (
    <Section title="Payments today">
      <Glass>
        <View style={{ flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', gap: 2, marginBottom: 12 }}
          accessibilityLabel={rows.map((r) => `${label(boot?.payment_methods, r.method)} ${rupees(r.amount, { decimals: false })}`).join(', ')}>
          {rows.map((r, i) => <View key={r.method} style={{ flex: r.amount / total, backgroundColor: colour(r.method, i) }} />)}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 }}>
          {rows.map((r, i) => (
            <View key={r.method} style={{ width: '50%', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: colour(r.method, i) }} />
              <T size={13} muted>{label(boot?.payment_methods, r.method)}</T>
              <T size={13} weight="700" color={colors.text}>{rupees(r.amount, { decimals: false })}</T>
            </View>
          ))}
        </View>
      </Glass>
    </Section>
  );
}

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

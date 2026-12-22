import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge, ErrorNote, Glass, Loading, Row, Screen, Section, Stat, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { dateTime, rupees, shortDate } from '@/lib/money';
import { useOrderAlerts } from '@/lib/orderAlerts';
import type { Dashboard } from '@/lib/types';
import { useApi } from '@/lib/useApi';

export default function Home() {
  const { boot, colors, can } = useAuth();
  const top = useSafeAreaInsets().top;
  const { data, error, loading, reload } = useApi<Dashboard>('/mobile/dashboard');
  const { newOrders } = useOrderAlerts();
  // A new CrazyShoppe order arrived: refresh the numbers.
  useEffect(() => { if (newOrders) reload(); }, [newOrders]); // eslint-disable-line react-hooks/exhaustive-deps
  const max = Math.max(1, ...(data?.last7.map((d) => d.total) ?? [1]));
  const change = data && data.yesterday ? Math.round(((data.today.total - data.yesterday) / data.yesterday) * 100) : null;

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <View style={{ paddingTop: top + 4, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T muted size={13}>{greeting()}, {boot?.user.name.split(' ')[0]}</T>
          <T size={24} weight="800" numberOfLines={1}>{boot?.business.name}</T>
        </View>
        {can('pos.use') ? (
          <Pressable onPress={() => router.push('/(tabs)/bill')} accessibilityRole="button" accessibilityLabel="New bill"
            style={{ backgroundColor: colors.brand, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Ionicons name="add" size={20} color="#fff" /><T color="#fff" weight="700">New bill</T>
          </Pressable>
        ) : null}
      </View>

      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data ? (
        <>
          <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
            <Stat label="Today" value={rupees(data.today.total, { decimals: false })} hint={`${data.today.bills} bill(s)${change !== null ? ` · ${change >= 0 ? '+' : ''}${change}% vs yesterday` : ''}`} />
            <Stat label="Yesterday" value={rupees(data.yesterday, { decimals: false })} />
          </View>

          <Glass>
            <T weight="700" style={{ marginBottom: 10 }}>Last 7 days</T>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 110, gap: 8 }} accessibilityLabel="Sales over the last 7 days">
              {data.last7.map((d, i) => (
                <View key={d.date} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                  <View style={{ width: '100%', height: Math.max(4, (d.total / max) * 84), borderTopLeftRadius: 4, borderTopRightRadius: 4,
                    backgroundColor: i === data.last7.length - 1 ? colors.brand : colors.brandSoft, borderWidth: i === data.last7.length - 1 ? 0 : 1, borderColor: colors.brand + '55' }} />
                  <T size={10} muted>{new Date(d.date).toLocaleDateString('en-IN', { weekday: 'narrow' })}</T>
                </View>
              ))}
            </View>
          </Glass>

          {(data.price_ideas > 0 || data.online_orders_new > 0 || (data.services && data.services.renewals_30d > 0)) ? (
            <Section title="Needs attention">
              <Glass padded={false} style={{ paddingHorizontal: 14 }}>
                {data.online_orders_new > 0 ? <Row icon="bag-handle-outline" title={`${data.online_orders_new} new online order(s)`} subtitle="CrazyShoppe — pack and ship" onPress={() => router.push('/(tabs)/orders')} /> : null}
                {data.price_ideas > 0 ? <Row icon="sparkles-outline" title={`${data.price_ideas} price idea(s)`} subtitle="Another seller changed a price" onPress={() => router.push('/price-ideas')} /> : null}
                {data.services && data.services.renewals_30d > 0 ? <Row icon="refresh-circle-outline" title={`${data.services.renewals_30d} renewal(s) in 30 days`} subtitle={`Outstanding ${rupees(data.services.outstanding, { decimals: false })} · overdue ${rupees(data.services.overdue, { decimals: false })}`} onPress={() => router.push('/renewals')} /> : null}
              </Glass>
            </Section>
          ) : null}

          {data.low_stock.count > 0 ? (
            <Section title={`Low stock (${data.low_stock.count})`}>
              <Glass padded={false} style={{ paddingHorizontal: 14 }}>
                {data.low_stock.items.map((p) => (
                  <Row key={p.id} title={p.name + (p.variant ? ' · ' + p.variant : '')} subtitle={`Reorder at ${p.reorder} ${p.unit}`}
                    right={<Badge label={`${p.stock} ${p.unit}`} tone="warn" />} onPress={() => router.push({ pathname: '/product/[id]', params: { id: p.id } })} />
                ))}
              </Glass>
            </Section>
          ) : null}

          <Section title="Recent bills">
            <Glass padded={false} style={{ paddingHorizontal: 14 }}>
              {data.recent.length === 0 ? <T muted style={{ paddingVertical: 14 }}>No bills yet today.</T> : data.recent.map((s) => (
                <Row key={s.id} title={`${s.number} · ${rupees(s.total)}`} subtitle={`${s.customer || 'Walk-in'} · ${dateTime(s.date)}`}
                  right={s.status === 'cancelled' ? <Badge label="Cancelled" tone="bad" /> : null} onPress={() => router.push({ pathname: '/sale/[id]', params: { id: s.id } })} />
              ))}
            </Glass>
          </Section>

          {data.subscription ? (
            <T muted size={12} style={{ textAlign: 'center', marginTop: 16 }}>
              {data.subscription.plan ?? 'Plan'}: {data.subscription.status}{data.subscription.ends_at ? ` · till ${shortDate(data.subscription.ends_at)}` : ''}
            </T>
          ) : null}
        </>
      ) : null}
      <View style={{ height: 70 }} />
    </Screen>
  );
}

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

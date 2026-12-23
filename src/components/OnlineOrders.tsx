import { router } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { Backdrop, Badge, Chip, Empty, ErrorNote, Glass, Loading, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { dateTime, rupees } from '@/lib/money';
import { useOrderAlerts } from '@/lib/orderAlerts';
import { tone } from '@/lib/orders';
import type { OnlineOrderRow } from '@/lib/types';
import { useApi } from '@/lib/useApi';

const FILTERS = { open: 'To do', pending: 'New', processing: 'Packing', shipped: 'Shipped', delivered: 'Delivered', all: 'All' } as const;

/** CrazyShoppe orders. Pull down to fetch new orders from the website straight away. */
export function OnlineOrders({ top, title }: { top: number; title?: string }) {
  const { colors } = useAuth();
  const alerts = useOrderAlerts();
  const [status, setStatus] = useState<keyof typeof FILTERS>('open');
  const [pulling, setPulling] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const { data, error, loading, reload } = useApi<{ connected: boolean; counts: Record<string, number>; data: OnlineOrderRow[] }>('/mobile/online-orders', { status });

  const fetchNow = async () => {
    setPulling(true);
    try {
      setNote(await alerts.pull());
    } catch (e) {
      setNote(e instanceof Error ? e.message : String(e));
    } finally {
      await reload();
      setPulling(false);
    }
  };
  const count = (k: keyof typeof FILTERS) => (k === 'open' ? ['pending', 'processing', 'shipped'].reduce((s, x) => s + (data?.counts[x] ?? 0), 0) : data?.counts[k] ?? 0);

  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <FlatList data={data?.data ?? []} keyExtractor={(o) => String(o.id)} refreshing={pulling || (loading && !data)} onRefresh={fetchNow}
        contentContainerStyle={{ padding: 16, paddingTop: top, paddingBottom: 100 }}
        ListHeaderComponent={
          <View>
            {title ? <T size={24} weight="800" style={{ marginBottom: 10 }}>{title}</T> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 2 }}>
              {(Object.keys(FILTERS) as (keyof typeof FILTERS)[]).map((k) => (
                <Chip key={k} label={FILTERS[k] + (k !== 'all' && count(k) ? ` (${count(k)})` : '')} active={status === k} onPress={() => setStatus(k)} />
              ))}
            </View>
            <Pressable onPress={fetchNow} accessibilityRole="button" accessibilityLabel="Check CrazyShoppe for new orders">
              <T size={12} muted style={{ marginBottom: 10 }}>{pulling ? 'Checking CrazyShoppe…' : note ? `${note} · pull down to check again` : 'Pull down to check CrazyShoppe for new orders'}</T>
            </Pressable>
            {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
            {!data && !error ? <Loading /> : null}
          </View>
        }
        ListEmptyComponent={data ? <Empty icon="bag-handle-outline" title={data.connected ? 'No orders here' : 'CrazyShoppe is not connected'}
          text={data.connected ? undefined : 'Your administrator connects the store on the BilloMind website.'} /> : undefined}
        renderItem={({ item: o }) => (
          <Pressable onPress={() => router.push({ pathname: '/online/[id]', params: { id: o.id } })} accessibilityRole="button" accessibilityLabel={`Order ${o.number}`}>
            <Glass blur={false} style={{ marginBottom: 10, borderColor: o.status === 'pending' ? colors.accent : colors.border, borderWidth: o.status === 'pending' ? 2 : 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <T weight="700" style={{ flex: 1 }}>#{o.number}</T>
                <Badge label={o.status_label} tone={tone(o.status)} />
              </View>
              <T size={13} muted>{o.customer}{o.phone ? ` · ${o.phone}` : ''}</T>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4, gap: 8 }}>
                <T size={12} muted style={{ flex: 1 }}>{dateTime(o.placed_at)} · {o.item_count} item(s) · {o.payment_method}{o.invoice ? ` · bill ${o.invoice}` : ''}</T>
                <T weight="800">{rupees(o.total)}</T>
              </View>
            </Glass>
          </Pressable>
        )} />
    </View>
  );
}

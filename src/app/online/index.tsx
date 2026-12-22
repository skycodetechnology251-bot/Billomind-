import { router } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { Backdrop, Badge, Chip, Empty, ErrorNote, Glass, Loading, T } from '@/components/ui';
import { dateTime, rupees } from '@/lib/money';
import { tone } from '@/lib/orders';
import type { OnlineOrderRow } from '@/lib/types';
import { useApi } from '@/lib/useApi';

const FILTERS = { open: 'To do', pending: 'New', processing: 'Packing', shipped: 'Shipped', delivered: 'Delivered', all: 'All' } as const;

export default function OnlineOrders() {
  const [status, setStatus] = useState<keyof typeof FILTERS>('open');
  const { data, error, loading, reload } = useApi<{ connected: boolean; counts: Record<string, number>; data: OnlineOrderRow[] }>('/mobile/online-orders', { status });

  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <FlatList data={data?.data ?? []} keyExtractor={(o) => String(o.id)} refreshing={loading} onRefresh={reload}
        contentContainerStyle={{ padding: 16, paddingTop: 100, paddingBottom: 40 }}
        ListHeaderComponent={
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 }}>
            {(Object.keys(FILTERS) as (keyof typeof FILTERS)[]).map((k) => (
              <Chip key={k} label={FILTERS[k] + (data?.counts[k] ? ` (${data.counts[k]})` : '')} active={status === k} onPress={() => setStatus(k)} />
            ))}
            {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
            {!data && !error ? <Loading /> : null}
          </View>
        }
        ListEmptyComponent={data ? <Empty icon="bag-handle-outline" title={data.connected ? 'No orders here' : 'CrazyShoppe is not connected'}
          text={data.connected ? undefined : 'Your administrator connects the store on the BilloMind website.'} /> : undefined}
        renderItem={({ item: o }) => (
          <Pressable onPress={() => router.push({ pathname: '/online/[id]', params: { id: o.id } })} accessibilityRole="button">
            <Glass style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <T weight="700" style={{ flex: 1 }}>#{o.number}</T>
                <Badge label={o.status_label} tone={tone(o.status)} />
              </View>
              <T size={13} muted>{o.customer}{o.phone ? ` · ${o.phone}` : ''}</T>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                <T size={12} muted>{dateTime(o.placed_at)} · {o.items} item(s) · {o.payment_method}</T>
                <T weight="800">{rupees(o.total)}</T>
              </View>
            </Glass>
          </Pressable>
        )} />
    </View>
  );
}

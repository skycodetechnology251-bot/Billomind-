import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop, Badge, Chip, Empty, ErrorNote, Glass, Loading, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { dateTime, rupees } from '@/lib/money';
import type { Page, SaleRow } from '@/lib/types';
import { useApi } from '@/lib/useApi';

const RANGES = { today: 'Today', week: '7 days', all: 'All' } as const;

export default function Sales() {
  const { colors } = useAuth();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [range, setRange] = useState<keyof typeof RANGES>('today');
  const [now] = useState(() => Date.now());
  const from = range === 'today' ? ymd(new Date(now)) : range === 'week' ? ymd(new Date(now - 6 * 864e5)) : undefined;
  const { data, error, loading, reload } = useApi<Page<SaleRow>>('/mobile/sales', { q, from });
  const sum = (data?.data ?? []).filter((s) => s.status === 'completed').reduce((a, s) => a + s.total, 0);

  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16 }}>
        <T size={24} weight="800" style={{ marginBottom: 10 }}>Bills</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.glassStrong, boxShadow: colors.shadowSmall, borderRadius: 14, paddingHorizontal: 12 }}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput value={q} onChangeText={setQ} placeholder="Bill no., customer or phone" placeholderTextColor={colors.muted}
            style={{ flex: 1, color: colors.text, fontSize: 16, paddingVertical: 10 }} accessibilityLabel="Search bills" />
        </View>
        <View style={{ flexDirection: 'row', marginTop: 10, alignItems: 'center' }}>
          {(Object.keys(RANGES) as (keyof typeof RANGES)[]).map((r) => <Chip key={r} label={RANGES[r]} active={range === r} onPress={() => setRange(r)} />)}
          {data && range !== 'all' ? <T muted size={13} style={{ marginLeft: 'auto', marginBottom: 8 }}>{data.total} · {rupees(sum, { decimals: false })}</T> : null}
        </View>
      </View>
      {error && !data ? <View style={{ padding: 16 }}><ErrorNote message={error} onRetry={reload} /></View> : null}
      {!data && !error ? <Loading /> : null}
      {data ? (
        <FlatList data={data.data} keyExtractor={(s) => String(s.id)} refreshing={loading} onRefresh={reload} contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
          ListEmptyComponent={<Empty icon="receipt-outline" title="No bills" text={range === 'today' ? 'Bills made today show here.' : undefined} />}
          renderItem={({ item: s }) => (
            <Pressable onPress={() => router.push({ pathname: '/sale/[id]', params: { id: s.id } })} accessibilityRole="button">
              <Glass blur={false} style={{ marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <T weight="700">{s.number}</T>
                    <T size={13} muted>{s.customer || 'Walk-in'}{s.phone ? ` · ${s.phone}` : ''}</T>
                    <T size={12} muted>{dateTime(s.date)}{s.methods.length ? ' · ' + s.methods.join(' + ').toUpperCase() : ''}</T>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <T weight="800" color={s.status === 'cancelled' ? colors.muted : colors.text} style={s.status === 'cancelled' ? { textDecorationLine: 'line-through' } : undefined}>{rupees(s.total)}</T>
                    {s.status === 'cancelled' ? <Badge label="Cancelled" tone="bad" /> : null}
                  </View>
                </View>
              </Glass>
            </Pressable>
          )} />
      ) : null}
    </View>
  );
}

function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

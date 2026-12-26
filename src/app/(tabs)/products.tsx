import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, Image, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop, Badge, Chip, Empty, ErrorNote, Glass, Loading, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { rupees } from '@/lib/money';
import type { Page, ProductRow } from '@/lib/types';
import { useApi } from '@/lib/useApi';

export default function Products() {
  const { colors, can } = useAuth();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const params = useLocalSearchParams<{ low?: string }>();
  const [low, setLow] = useState(params.low === '1');
  // Opened again from Home's "See all" while already open: follow the new link.
  const [lastParam, setLastParam] = useState(params.low);
  if (params.low !== lastParam) {
    setLastParam(params.low);
    if (params.low === '1') setLow(true);
  }
  const { data, error, loading, reload } = useApi<Page<ProductRow>>('/mobile/products', { q, low: low ? 1 : undefined, per_page: 100 });

  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <T size={24} weight="800">Products</T>
          {can('products.manage') ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {/* Scan first: an item already here opens; a new one opens the form with its barcode filled in. */}
              <Pressable onPress={() => router.push({ pathname: '/scan', params: { mode: 'add' } })} accessibilityRole="button" accessibilityLabel="Scan to add a product"
                style={{ backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: colors.border, boxShadow: colors.shadowSmall, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                <Ionicons name="barcode-outline" size={18} color={colors.brandText} /><T color={colors.brandText} weight="700">Scan</T>
              </Pressable>
              <Pressable onPress={() => router.push('/product/edit')} accessibilityRole="button" accessibilityLabel="Add product"
                style={{ backgroundColor: colors.brand, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                <Ionicons name="add" size={18} color="#fff" /><T color="#fff" weight="700">Add</T>
              </Pressable>
            </View>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.glassStrong, boxShadow: colors.shadowSmall, borderRadius: 14, paddingHorizontal: 12 }}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput value={q} onChangeText={setQ} placeholder="Name, SKU or barcode" placeholderTextColor={colors.muted} autoCorrect={false}
            style={{ flex: 1, color: colors.text, fontSize: 16, paddingVertical: 10 }} accessibilityLabel="Search products" />
        </View>
        <View style={{ flexDirection: 'row', marginTop: 10 }}>
          <Chip label="All" active={!low} onPress={() => setLow(false)} />
          <Chip label="Low stock" active={low} onPress={() => setLow(true)} />
          {data?.total !== undefined ? <T muted size={13} style={{ marginLeft: 'auto', alignSelf: 'center' }}>{data.total} product(s)</T> : null}
        </View>
      </View>
      {error && !data ? <View style={{ padding: 16 }}><ErrorNote message={error} onRetry={reload} /></View> : null}
      {!data && !error ? <Loading /> : null}
      {data ? (
        <FlatList data={data.data} keyExtractor={(p) => String(p.id)} refreshing={loading} onRefresh={reload}
          contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
          ListEmptyComponent={<Empty icon="cube-outline" title={low ? 'Nothing is low on stock' : 'No products'} text={q ? 'Try another word.' : undefined} />}
          renderItem={({ item: p }) => (
            <Pressable onPress={() => router.push({ pathname: '/product/[id]', params: { id: p.id } })} accessibilityRole="button">
              <Glass blur={false} style={{ marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                  {p.image ? <Image source={{ uri: p.image }} style={{ width: 54, height: 54, borderRadius: 12 }} />
                    : <View style={{ width: 54, height: 54, borderRadius: 12, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="cube-outline" size={24} color={colors.brandText} /></View>}
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T weight="700" numberOfLines={1}>{p.name}</T>
                    <T size={12} muted numberOfLines={1}>{[p.is_style ? 'Style (sizes / colours)' : p.variant, p.sku, p.category].filter(Boolean).join(' · ')}</T>
                    <T weight="800" color={colors.brandText} style={{ marginTop: 2 }}>{rupees(p.price)}{p.mrp && p.mrp > p.price ? <T size={12} muted>  MRP {rupees(p.mrp)}</T> : null}</T>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    {p.stock !== null ? <Badge label={`${p.stock} ${p.unit}`} tone={p.low ? 'warn' : 'neutral'} /> : null}
                    {!p.active ? <Badge label="Hidden" tone="bad" /> : null}
                  </View>
                </View>
              </Glass>
            </Pressable>
          )} />
      ) : null}
    </View>
  );
}

import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, Image, Pressable, View } from 'react-native';

import { Backdrop, Badge, Chip, Empty, ErrorNote, Glass, Loading, SearchBox, T, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { PressScale } from '@/lib/motion';
import { rupees } from '@/lib/money';
import type { Page, ProductRow } from '@/lib/types';
import { useApi } from '@/lib/useApi';
import { Icon } from '@/components/Icon';

export default function Products() {
  const { colors, can } = useAuth();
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
  // Products without a barcode get their own in-store EAN-13 (for labels and scanning).
  const [filling, setFilling] = useState(false);
  const [fillMsg, setFillMsg] = useState<string | null>(null);
  const fill = async () => {
    setFilling(true); setFillMsg(null);
    try { setFillMsg((await api.post<{ message: string }>('/mobile/products/barcodes', {})).message); reload(); }
    catch (e) { setFillMsg(e instanceof Error ? e.message : String(e)); } finally { setFilling(false); }
  };

  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <TopBar title="Products" right={can('products.manage') ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {/* Scan first: an item already here opens; a new one opens the form with its barcode filled in. */}
          <PressScale onPress={() => router.push({ pathname: '/scan', params: { mode: 'add' } })} accessibilityRole="button" accessibilityLabel="Scan to add a product"
            style={{ backgroundColor: colors.dark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.55)', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9, flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Icon name="barcode-outline" size={20} color={colors.onAppBar} /><T color={colors.onAppBar} weight="700">Scan</T>
          </PressScale>
          <PressScale onPress={() => router.push('/product/edit')} accessibilityRole="button" accessibilityLabel="Add product"
            style={{ backgroundColor: colors.brand, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9, flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Icon name="add" size={20} color="#fff" /><T color="#fff" weight="700">Add</T>
          </PressScale>
        </View>
      ) : null}>
        <SearchBox value={q} onChangeText={setQ} placeholder="Name, SKU or barcode" label="Search products" />
      </TopBar>
      <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
        <View style={{ flexDirection: 'row' }}>
          <Chip label="All" active={!low} onPress={() => setLow(false)} />
          <Chip label="Low stock" active={low} onPress={() => setLow(true)} />
          {data?.total !== undefined ? <T muted size={13} style={{ marginLeft: 'auto', alignSelf: 'center' }}>{data.total} product(s)</T> : null}
        </View>
        {can('products.manage') ? (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <PressScale onPress={() => router.push({ pathname: '/web', params: { path: '/products/qr-labels?all=1&code=barcode', title: 'Barcode labels' } })} outerStyle={{ flex: 1 }} scaleTo={0.97}
              accessibilityRole="button" accessibilityLabel="Print barcode labels for many products"
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 14, backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: colors.glassEdge }}>
              <Icon name="print-outline" size={18} color={colors.brandText} /><T size={13} weight="700" color={colors.brandText}>Print labels</T>
            </PressScale>
            <PressScale onPress={fill} disabled={filling} outerStyle={{ flex: 1 }} scaleTo={0.97} accessibilityRole="button" accessibilityLabel="Give barcodes to products without one"
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 14, backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: colors.glassEdge, opacity: filling ? 0.6 : 1 }}>
              <Icon name="barcode-outline" size={18} color={colors.brandText} /><T size={13} weight="700" color={colors.brandText}>{filling ? 'Making…' : 'Give barcodes'}</T>
            </PressScale>
          </View>
        ) : null}
        {fillMsg ? <T size={13} weight="600" color={colors.good} style={{ marginTop: 6 }}>{fillMsg}</T> : null}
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
                    : <View style={{ width: 54, height: 54, borderRadius: 12, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="cube-outline" size={24} color={colors.brandText} /></View>}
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

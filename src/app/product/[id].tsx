import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Image, ScrollView, View } from 'react-native';

import { Badge, Button, Chip, ErrorNote, Field, Glass, Loading, Row, Screen, Section, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { dateTime, rupees } from '@/lib/money';
import type { ProductDetail } from '@/lib/types';
import { useApi } from '@/lib/useApi';

const MODES = { add: 'Stock in', remove: 'Stock out', set: 'Count' } as const;
const TYPES = { purchase: 'Purchase', return: 'Customer return', damage: 'Damaged / expired', adjustment: 'Correction' } as const;

export default function Product() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, can, boot } = useAuth();
  const { data, error, reload } = useApi<{ data: ProductDetail }>(`/mobile/products/${id}`);
  const [mode, setMode] = useState<keyof typeof MODES>('add');
  const [type, setType] = useState<keyof typeof TYPES>('purchase');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [branch, setBranch] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const p = data?.data;

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.post<{ message: string }>(`/mobile/products/${id}/stock`, {
        mode, quantity, type: mode === 'set' ? 'adjustment' : mode === 'remove' && type === 'purchase' ? 'adjustment' : type, reason: reason || undefined,
        branch_id: branch ?? boot?.branches[0]?.id,
      });
      setMsg({ ok: true, text: r.message });
      setQuantity('');
      setReason('');
      await reload();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ApiError ? (e.field('quantity') ?? e.message) : String(e) });
    } finally {
      setBusy(false);
    }
  };

  if (!p) return <Screen><View style={{ height: 90 }} />{error ? <ErrorNote message={error} onRetry={reload} /> : <Loading />}</Screen>;

  return (
    <Screen onRefresh={reload}>
      <Stack.Screen options={{ title: p.name, headerRight: () => can('products.manage') && !p.parent_id
        ? <Button title="Edit" small kind="ghost" onPress={() => router.push({ pathname: '/product/edit', params: { id: p.id } })} /> : null }} />
      <View style={{ height: 90 }} />
      {p.image || p.photos.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          {[p.image, ...p.photos.map((ph) => ph.url)].filter(Boolean).map((u, i) => (
            <Image key={i} source={{ uri: u as string }} style={{ width: 150, height: 150, borderRadius: 16, marginRight: 10 }} />
          ))}
        </ScrollView>
      ) : null}
      <Glass strong>
        <T size={20} weight="800">{p.name}{p.variant ? ` · ${p.variant}` : ''}</T>
        <T muted size={13}>{[p.sku, p.barcode, p.category].filter(Boolean).join(' · ')}</T>
        <View style={{ flexDirection: 'row', gap: 16, marginTop: 10, flexWrap: 'wrap' }}>
          <Info label="Price" value={rupees(p.price)} />
          {p.mrp ? <Info label="MRP" value={rupees(p.mrp)} /> : null}
          {p.cost_price ? <Info label="Cost" value={rupees(p.cost_price)} /> : null}
          <Info label="GST" value={p.tax_rate !== null ? `${p.tax_rate}% ${p.price_includes_tax ? 'incl.' : 'extra'}` : '—'} />
          {p.stock !== null ? <Info label="In stock" value={`${p.stock} ${p.unit}`} tone={p.low ? colors.warn : undefined} /> : null}
        </View>
        {p.low ? <View style={{ marginTop: 8 }}><Badge label={`Low: reorder at ${p.reorder_level}`} tone="warn" /></View> : null}
      </Glass>

      {p.variants.length ? (
        <Section title={`Sizes / colours (${p.variants.length})`}>
          <Glass padded={false} style={{ paddingHorizontal: 14 }}>
            {p.variants.map((v) => (
              <Row key={v.id} title={v.variant || v.name} subtitle={`${rupees(v.price)} · ${v.sku}`} right={v.stock !== null ? <Badge label={v.stock} tone={v.low ? 'warn' : 'neutral'} /> : null}
                onPress={() => router.push({ pathname: '/product/[id]', params: { id: v.id } })} />
            ))}
          </Glass>
        </Section>
      ) : null}

      {p.track_stock && !p.is_style && can('stock.adjust') ? (
        <Section title="Change stock">
          <Glass>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {(Object.keys(MODES) as (keyof typeof MODES)[]).map((m) => <Chip key={m} label={MODES[m]} active={mode === m} onPress={() => setMode(m)} />)}
            </View>
            {mode !== 'set' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {(Object.keys(TYPES) as (keyof typeof TYPES)[]).filter((k) => (mode === 'add' ? k !== 'damage' : k !== 'purchase'))
                  .map((k) => <Chip key={k} label={TYPES[k]} active={type === k} onPress={() => setType(k)} />)}
              </View>
            ) : null}
            {(boot?.branches.length ?? 0) > 1 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {boot!.branches.map((b) => <Chip key={b.id} label={b.name} active={(branch ?? boot!.branches[0].id) === b.id} onPress={() => setBranch(b.id)} />)}
              </View>
            ) : null}
            <Field label={mode === 'set' ? `Counted quantity (${p.unit})` : `Quantity (${p.unit})`} value={quantity} onChangeText={setQuantity} keyboardType="decimal-pad" />
            <Field label="Note (optional)" value={reason} onChangeText={setReason} placeholder="Supplier bill no., reason…" />
            {msg ? <T color={msg.ok ? colors.good : colors.danger} weight="600" style={{ marginBottom: 8 }}>{msg.text}</T> : null}
            <Button title="Save stock" icon="checkmark" onPress={save} busy={busy} disabled={!quantity} />
          </Glass>
        </Section>
      ) : null}

      {p.stock_by_branch.length > 1 ? (
        <Section title="By branch">
          <Glass padded={false} style={{ paddingHorizontal: 14 }}>
            {p.stock_by_branch.map((b) => <Row key={b.branch_id} title={b.branch ?? 'Branch'} right={<T weight="700">{b.quantity}</T>} />)}
          </Glass>
        </Section>
      ) : null}

      {p.movements.length ? (
        <Section title="Stock history">
          <Glass padded={false} style={{ paddingHorizontal: 14 }}>
            {p.movements.map((m, i) => (
              <Row key={i} title={`${m.type}: ${m.change.startsWith('-') ? m.change : '+' + m.change}`} subtitle={[dateTime(m.at), m.reason].filter(Boolean).join(' · ')}
                right={<T muted size={13}>= {m.balance}</T>} />
            ))}
          </Glass>
        </Section>
      ) : null}
    </Screen>
  );
}

function Info({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return <View><T size={11} muted weight="600" style={{ textTransform: 'uppercase' }}>{label}</T><T weight="700" color={tone}>{value}</T></View>;
}

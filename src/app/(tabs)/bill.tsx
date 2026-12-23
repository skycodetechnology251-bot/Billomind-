import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Image, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop, Button, Chip, Empty, ErrorNote, Field, Glass, IconButton, Loading, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import { rupees, toPaise, paiseToInput, lineAmount } from '@/lib/money';
import type { Page, ProductRow } from '@/lib/types';
import { useApi } from '@/lib/useApi';

export default function Bill() {
  const { colors, boot } = useAuth();
  const insets = useSafeAreaInsets();
  const cart = useCart();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const [showCart, setShowCart] = useState(false);
  const [showCustomer, setShowCustomer] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const { data, error, loading, reload } = useApi<Page<ProductRow>>('/mobile/products', { sellable: 1, per_page: 200 });

  const items = useMemo(() => {
    const all = data?.data ?? [];
    const term = q.trim().toLowerCase();
    return all.filter((p) => (!cat || p.category === cat) && (!term || p.name.toLowerCase().includes(term) || p.sku.toLowerCase().includes(term) || (p.barcode ?? '').toLowerCase() === term));
  }, [data, q, cat]);
  const cats = useMemo(() => Array.from(new Set((data?.data ?? []).map((p) => p.category).filter(Boolean))) as string[], [data]);

  const add = (p: ProductRow) => {
    if (p.stock !== null && parseFloat(p.stock) <= 0) setNote(`${p.name} shows no stock; billing it will take stock below zero.`);
    cart.add(p);
    if (Platform.OS !== 'web') Haptics.selectionAsync();
  };

  // A typed or pasted barcode: look it up when it is not on the list.
  const submitSearch = async () => {
    const code = q.trim();
    if (!code || items.length > 0) return;
    try {
      const r = await api.get<{ data: ProductRow }>('/mobile/products/lookup', { code });
      add(r.data);
      setQ('');
    } catch (e) {
      setNote(e instanceof ApiError ? e.message : String(e));
    }
  };

  const total = cart.totals?.total ?? cart.estimate;
  const count = cart.lines.reduce((s, l) => s + (parseFloat(l.quantity) || 0), 0);

  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={[st.search, { backgroundColor: colors.glassStrong, borderColor: colors.border, boxShadow: colors.shadowSmall }]}>
            <Ionicons name="search" size={18} color={colors.muted} />
            <TextInput value={q} onChangeText={setQ} placeholder="Search item, SKU or barcode" placeholderTextColor={colors.muted} onSubmitEditing={submitSearch}
              returnKeyType="search" autoCorrect={false} style={{ flex: 1, color: colors.text, fontSize: 16, paddingVertical: 10 }} accessibilityLabel="Search items" />
            {q ? <IconButton icon="close-circle" label="Clear search" onPress={() => setQ('')} size={18} color={colors.muted} /> : null}
          </View>
          <Pressable onPress={() => router.push({ pathname: '/scan', params: { mode: 'bill' } })} accessibilityRole="button" accessibilityLabel="Scan barcode"
            style={[st.scan, { backgroundColor: colors.brand }]}>
            <Ionicons name="barcode-outline" size={24} color="#fff" />
          </Pressable>
        </View>
        {cats.length > 1 ? (
          <FlatList horizontal showsHorizontalScrollIndicator={false} data={[null, ...cats]} keyExtractor={(c) => c ?? 'all'} style={{ marginTop: 10, flexGrow: 0 }}
            renderItem={({ item }) => <Chip label={item ?? 'All'} active={cat === item} onPress={() => setCat(item)} />} />
        ) : null}
        {note ? (
          <Pressable onPress={() => setNote(null)}><Glass style={{ marginTop: 6 }}><T size={13} color={colors.warn}>{note}  ✕</T></Glass></Pressable>
        ) : null}
      </View>

      {error && !data ? <View style={{ padding: 16 }}><ErrorNote message={error} onRetry={reload} /></View> : null}
      {!data && !error ? <Loading /> : null}
      {data ? (
        <FlatList data={items} numColumns={2} keyExtractor={(p) => String(p.id)} contentContainerStyle={{ padding: 12, paddingBottom: 220 }}
          refreshing={loading} onRefresh={reload} columnWrapperStyle={{ gap: 10 }}
          ListEmptyComponent={<Empty icon="search-outline" title="No items" text={q ? 'Press search to look up this code, or scan it.' : 'Add products on the Products tab.'} />}
          renderItem={({ item: p }) => {
            const inCart = cart.lines.find((l) => l.product.id === p.id);
            return (
              <Pressable onPress={() => add(p)} accessibilityRole="button" accessibilityLabel={`Add ${p.name}`} style={({ pressed }) => [{ flex: 1, opacity: pressed ? 0.8 : 1 }]}>
                <Glass blur={false} style={{ marginBottom: 10, borderColor: inCart ? colors.brand : colors.border, borderWidth: inCart ? 2 : 1 }}>
                  {p.image ? <Image source={{ uri: p.image }} style={{ width: '100%', aspectRatio: 1.6, borderRadius: 12, marginBottom: 8 }} resizeMode="cover" /> : null}
                  <T weight="700" numberOfLines={2}>{p.name}</T>
                  {p.variant ? <T size={12} muted numberOfLines={1}>{p.variant}</T> : null}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
                    <T weight="800" color={colors.brand}>{rupees(p.price)}</T>
                    {inCart ? <View style={[st.qtyDot, { backgroundColor: colors.brand }]}><T size={12} weight="800" color="#fff">{inCart.quantity}</T></View>
                      : p.stock !== null ? <T size={11} muted color={p.low ? colors.warn : undefined}>{p.stock} left</T> : null}
                  </View>
                </Glass>
              </Pressable>
            );
          }} />
      ) : null}

      {/* Cart bar / sheet */}
      {cart.lines.length > 0 ? (
        <View style={[st.cartWrap, { bottom: 0, paddingBottom: insets.bottom + 62 }]}>
          <Glass strong style={{ marginBottom: 0, marginHorizontal: 10 }}>
            {showCart ? (
              <ScrollView style={{ maxHeight: 380 }} keyboardShouldPersistTaps="handled">
                {cart.lines.map((l) => (
                  <View key={l.product.id} style={[st.line, { borderBottomColor: colors.line }]}>
                    <View style={{ flex: 1 }}>
                      <T weight="600" numberOfLines={1}>{l.product.name}{l.product.variant ? ' · ' + l.product.variant : ''}</T>
                      <T size={12} muted>{rupees(l.product.price)} × {l.quantity} = {rupees(lineAmount(l.product.price, l.quantity))}</T>
                    </View>
                    <IconButton icon="remove-circle-outline" label="One less" onPress={() => {
                      const n = Math.round((parseFloat(l.quantity) - 1) * 1000) / 1000;
                      if (n <= 0) cart.remove(l.product.id); else cart.setQty(l.product.id, String(n));
                    }} />
                    <TextInput value={l.quantity} onChangeText={(v) => cart.setQty(l.product.id, v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad"
                      style={[st.qtyIn, { color: colors.text, borderColor: colors.line, backgroundColor: colors.input }]} accessibilityLabel={`Quantity of ${l.product.name}`} />
                    <IconButton icon="add-circle-outline" label="One more" onPress={() => cart.add(l.product)} />
                  </View>
                ))}
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Field label="Discount (₹)" value={cart.discount ? paiseToInput(cart.discount) : ''} keyboardType="decimal-pad"
                      onChangeText={(v) => cart.setDiscount(toPaise(v))} placeholder="0" />
                  </View>
                  <View style={{ flex: 1, justifyContent: 'center' }}>
                    <Button title={showCustomer ? 'Hide customer' : cart.customer.name || cart.customer.phone ? cart.customer.name || cart.customer.phone : 'Add customer'}
                      kind="ghost" small icon="person-outline" onPress={() => setShowCustomer(!showCustomer)} />
                  </View>
                </View>
                {showCustomer ? (
                  <View>
                    <Field label="Customer phone" value={cart.customer.phone} onChangeText={(v) => cart.setCustomer({ phone: v })} keyboardType="phone-pad" placeholder="For WhatsApp bill" />
                    <Field label="Name" value={cart.customer.name} onChangeText={(v) => cart.setCustomer({ name: v })} />
                    <Field label="GSTIN (business customer)" value={cart.customer.gstin} onChangeText={(v) => cart.setCustomer({ gstin: v.toUpperCase() })} autoCapitalize="characters" maxLength={15} />
                  </View>
                ) : null}
                {cart.totals ? (
                  <T size={12} muted style={{ marginBottom: 6 }}>
                    Taxable {rupees(cart.totals.taxable)} · GST {rupees(cart.totals.tax)}{cart.totals.round_off ? ` · round off ${rupees(cart.totals.round_off)}` : ''}
                  </T>
                ) : null}
              </ScrollView>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Pressable onPress={() => setShowCart(!showCart)} style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={showCart ? 'Hide cart' : 'Show cart'}>
                <T size={12} muted>{count} item(s) {showCart ? '▾' : '▴'}{cart.previewing ? ' · updating…' : ''}</T>
                <T size={22} weight="800">{rupees(total)}</T>
              </Pressable>
              <IconButton icon="trash-outline" label="Clear bill" onPress={() => { cart.clear(); setShowCart(false); }} color={colors.danger} />
              <Button title="Pay" icon="card-outline" onPress={() => router.push('/checkout')} disabled={!boot} style={{ minWidth: 120 }} />
            </View>
          </Glass>
        </View>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12 },
  scan: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  qtyDot: { minWidth: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  cartWrap: { position: 'absolute', left: 0, right: 0 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  qtyIn: { width: 54, textAlign: 'center', borderWidth: 1, borderRadius: 8, paddingVertical: 4, fontSize: 15 },
});

import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Image, Platform, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop, Empty, ErrorNote, Field, IconButton, Loading, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import { font } from '@/lib/fonts';
import { rupees, toPaise, paiseToInput, lineAmount } from '@/lib/money';
import { PressScale } from '@/lib/motion';
import type { Page, ProductRow } from '@/lib/types';
import { useApi } from '@/lib/useApi';

type Colors = ReturnType<typeof useAuth>['colors'];
const FAV = '__fav';

/**
 * The bill screen, laid out like Material "Crane" POS: a plum top bar with search and scan, category chips
 * (★ Favourites first), item cards with photos, and the ticket. On tablets the ticket sits beside the items.
 */
export default function Bill() {
  const { colors } = useAuth();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wide = width >= 900;
  const cart = useCart();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const [showTicket, setShowTicket] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const { data, error, loading, reload } = useApi<Page<ProductRow> & { favourites?: number[] }>('/mobile/products', { sellable: 1, per_page: 200 });

  const favs = useMemo(() => new Set(data?.favourites ?? []), [data]);
  // Favourites is the first chip, and on when the shop has any best sellers.
  const chip = cat ?? (favs.size ? FAV : null);
  const items = useMemo(() => {
    const all = data?.data ?? [];
    const term = q.trim().toLowerCase();
    if (term) return all.filter((p) => p.name.toLowerCase().includes(term) || p.sku.toLowerCase().includes(term) || (p.barcode ?? '').toLowerCase() === term);
    if (chip === FAV) return all.filter((p) => favs.has(p.id));
    return all.filter((p) => !chip || chip === 'all' || p.category === chip);
  }, [data, q, chip, favs]);
  const cats = useMemo(() => Array.from(new Set((data?.data ?? []).map((p) => p.category).filter(Boolean))) as string[], [data]);
  const chips: [string, string][] = [...(favs.size ? [[FAV, '★ Favourites'] as [string, string]] : []), ['all', 'All items'], ...cats.map((c) => [c, c] as [string, string])];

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
  const gridW = wide ? width - 380 : width;
  const columns = wide ? Math.max(3, Math.floor((gridW - 24) / 190)) : width >= 600 ? 3 : 2;
  // Fixed card width, so a short last row does not stretch.
  const cardW = Math.floor((gridW - 24 - 12 * (columns - 1)) / columns);

  const grid = (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 12, paddingTop: 12 }}>
        <FlatList horizontal showsHorizontalScrollIndicator={false} data={chips} keyExtractor={([k]) => k} style={{ flexGrow: 0 }}
          contentContainerStyle={{ gap: 8, paddingRight: 12 }}
          renderItem={({ item: [key, label] }) => <CraneChip label={label} on={!q && chip === key} onPress={() => { setQ(''); setCat(key); }} colors={colors} />} />
        {note ? (
          <Pressable onPress={() => setNote(null)} accessibilityRole="button" accessibilityLabel="Dismiss note"
            style={[st.note, { backgroundColor: colors.accentSoft }]}>
            <T size={13} color={colors.accentText} style={{ flex: 1 }}>{note}</T>
            <Ionicons name="close" size={16} color={colors.accentText} />
          </Pressable>
        ) : null}
      </View>
      {error && !data ? <View style={{ padding: 16 }}><ErrorNote message={error} onRetry={reload} /></View> : null}
      {!data && !error ? <Loading /> : null}
      {data ? (
        <FlatList key={columns} data={items} numColumns={columns} keyExtractor={(p) => String(p.id)}
          contentContainerStyle={{ padding: 12, paddingBottom: wide ? 24 : 200 }} refreshing={loading} onRefresh={reload} columnWrapperStyle={{ gap: 12 }}
          ListEmptyComponent={<Empty icon="search-outline" title="No items" text={q ? 'Press search to look up this code, or scan it.' : 'Add products on the Products tab.'} />}
          renderItem={({ item: p }) => <ItemCard p={p} qty={cart.lines.find((l) => l.product.id === p.id)?.quantity} onPress={() => add(p)} colors={colors} w={cardW} />} />
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      {/* Material top app bar */}
      <View style={[st.bar, { backgroundColor: colors.appBar, paddingTop: insets.top + 10 }]}>
        <View style={st.search}>
          <Ionicons name="search" size={18} color="rgba(255,255,255,0.85)" />
          <TextInput value={q} onChangeText={setQ} placeholder="Scan barcode or search item, SKU" placeholderTextColor="rgba(255,255,255,0.7)" onSubmitEditing={submitSearch}
            returnKeyType="search" autoCorrect={false} style={[{ flex: 1, color: '#fff', fontSize: 15, paddingVertical: 10 }, font('500')]} accessibilityLabel="Search items" />
          {q ? <IconButton icon="close-circle" label="Clear search" onPress={() => setQ('')} size={18} color="rgba(255,255,255,0.85)" /> : null}
        </View>
        <Pressable onPress={() => router.push({ pathname: '/scan', params: { mode: 'bill' } })} accessibilityRole="button" accessibilityLabel="Scan barcode"
          style={st.scan}>
          <Ionicons name="barcode-outline" size={24} color="#fff" />
        </Pressable>
      </View>

      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row' }}>
          {grid}
          <View style={[st.side, { backgroundColor: colors.surface, borderLeftColor: colors.line, paddingBottom: insets.bottom + 70 }]}>
            <Ticket colors={colors} />
          </View>
        </View>
      ) : grid}

      {/* Phones: a bar with the total; tap it for the ticket. */}
      {!wide && cart.lines.length > 0 ? (
        <View style={[st.sheetWrap, { paddingBottom: insets.bottom + 62 }]}>
          <View style={[st.sheet, { backgroundColor: colors.surface, boxShadow: colors.shadow }]}>
            {showTicket ? <View style={{ maxHeight: Math.max(320, height - insets.top - insets.bottom - 190) }}><Ticket colors={colors} compact /></View> : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Pressable onPress={() => setShowTicket(true)} style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel="Show ticket">
                  <T size={12} muted>{count} item(s) · view ticket ▴{cart.previewing ? ' · updating…' : ''}</T>
                  <T size={24} weight="800" color={colors.accentText}>{rupees(total)}</T>
                </Pressable>
                <PayButton total={total} colors={colors} />
              </View>
            )}
            {showTicket ? (
              <Pressable onPress={() => setShowTicket(false)} accessibilityRole="button" accessibilityLabel="Hide ticket" style={{ alignItems: 'center', paddingTop: 6 }}>
                <T size={12} muted>Hide ticket ▾</T>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function CraneChip({ label, on, onPress, colors }: { label: string; on: boolean; onPress: () => void; colors: Colors }) {
  return (
    <PressScale onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} scaleTo={0.94}
      style={[st.chip, { backgroundColor: on ? colors.brandChip : colors.surface, borderColor: on ? colors.brandChip : colors.border }]}>
      {on ? <Ionicons name="checkmark" size={14} color={colors.brandText} /> : null}
      <T size={13} weight="600" color={on ? colors.brandText : colors.text}>{label}</T>
    </PressScale>
  );
}

function ItemCard({ p, qty, onPress, colors, w }: { p: ProductRow; qty?: string; onPress: () => void; colors: Colors; w: number }) {
  const out = p.stock !== null && parseFloat(p.stock) <= 0;
  const initials = p.name.split(/\s+/).slice(0, 2).map((w) => w[0] ?? '').join('').toUpperCase();
  return (
    <PressScale onPress={onPress} accessibilityRole="button" accessibilityLabel={`Add ${p.name}`} scaleTo={0.96} outerStyle={{ width: w }}
      style={[st.card, { backgroundColor: colors.surface, borderColor: qty ? colors.brand : colors.border, borderWidth: qty ? 2 : 1, boxShadow: colors.shadowSmall }]}>
      <View style={[st.photo, { backgroundColor: colors.brandSoft }]}>
        {p.image ? <Image source={{ uri: p.image }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          : <T size={26} weight="800" color={colors.brandText}>{initials}</T>}
        {qty ? <View style={[st.qty, { backgroundColor: colors.accent }]}><T size={12} weight="800" color="#fff">{qty}</T></View> : null}
      </View>
      <View style={{ padding: 10, gap: 2 }}>
        <T weight="700" numberOfLines={2}>{p.name}</T>
        {p.variant ? <T size={12} muted numberOfLines={1}>{p.variant}</T> : null}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, gap: 6 }}>
          <T weight="800" color={colors.brandText}>{rupees(p.price)}</T>
          {p.stock !== null ? (
            <View style={[st.badge, { backgroundColor: out || p.low ? colors.accentSoft : colors.brandSoft }]}>
              <T size={10} weight="700" color={out || p.low ? colors.accentText : colors.muted}>{out ? 'Out' : `${p.stock} left`}</T>
            </View>
          ) : null}
        </View>
        <T size={11} muted numberOfLines={1}>{p.sku}</T>
      </View>
    </PressScale>
  );
}

function PayButton({ total, colors, full }: { total: number; colors: Colors; full?: boolean }) {
  const { boot } = useAuth();
  return (
    <PressScale onPress={() => router.push('/checkout')} disabled={!boot} accessibilityRole="button" accessibilityLabel={`Pay and complete, ${rupees(total)}`}
      outerStyle={full ? { alignSelf: 'stretch' } : undefined} style={[st.pay, { backgroundColor: colors.accent, boxShadow: `0 6px 16px ${colors.accent}55` }]}>
      <Ionicons name="card-outline" size={18} color="#fff" />
      <T size={14} weight="800" color="#fff" style={{ letterSpacing: 0.6, textTransform: 'uppercase' }}>{full ? `Pay & complete · ${rupees(total)}` : 'Pay & complete'}</T>
    </PressScale>
  );
}

/** The ticket: lines with −/+ steppers, customer and discount, the totals and Pay & complete. */
function Ticket({ colors, compact }: { colors: Colors; compact?: boolean }) {
  const cart = useCart();
  const [details, setDetails] = useState(false);
  const t = cart.totals;
  const total = t?.total ?? cart.estimate;
  const who = cart.customer.name || cart.customer.phone || 'Walk-in customer';
  const step = (id: number, qty: string, by: number) => {
    const n = Math.round((parseFloat(qty) + by) * 1000) / 1000;
    if (n <= 0) cart.remove(id); else cart.setQty(id, String(n));
  };
  return (
    <View style={compact ? { flexShrink: 1 } : { flex: 1 }}>
      <View style={st.ticketHead}>
        <View style={{ flex: 1 }}>
          <T size={17} weight="800">Ticket</T>
          <T size={12} muted numberOfLines={1}>{who}</T>
        </View>
        {cart.lines.length ? <IconButton icon="trash-outline" label="Void ticket" onPress={() => cart.clear()} color={colors.accentText} /> : null}
      </View>
      <ScrollView style={{ flexGrow: compact ? 0 : 1, flexShrink: 1 }} keyboardShouldPersistTaps="handled">
        {cart.lines.length === 0 ? <T muted style={{ paddingVertical: 24, textAlign: 'center' }}>Tap an item to add it.</T> : null}
        {cart.lines.map((l) => (
          <View key={l.product.id} style={[st.line, { borderBottomColor: colors.line }]}>
            <View style={{ flex: 1 }}>
              <T weight="600" numberOfLines={1}>{l.product.name}{l.product.variant ? ' · ' + l.product.variant : ''}</T>
              <T size={12} muted>{rupees(l.product.price)} each</T>
            </View>
            <View style={st.stepper}>
              <Pressable onPress={() => step(l.product.id, l.quantity, -1)} accessibilityRole="button" accessibilityLabel={`One less ${l.product.name}`}
                style={[st.round, { borderColor: colors.border }]}><Ionicons name="remove" size={16} color={colors.text} /></Pressable>
              <TextInput value={l.quantity} onChangeText={(v) => cart.setQty(l.product.id, v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad"
                style={[st.qtyIn, { color: colors.text }, font('700')]} accessibilityLabel={`Quantity of ${l.product.name}`} />
              <Pressable onPress={() => step(l.product.id, l.quantity, 1)} accessibilityRole="button" accessibilityLabel={`One more ${l.product.name}`}
                style={[st.round, { backgroundColor: colors.brand, borderColor: colors.brand }]}><Ionicons name="add" size={16} color="#fff" /></Pressable>
            </View>
            <T weight="700" style={{ minWidth: 72, textAlign: 'right' }}>{rupees(lineAmount(l.product.price, l.quantity))}</T>
          </View>
        ))}
        {cart.lines.length ? (
          <Pressable onPress={() => setDetails(!details)} accessibilityRole="button" style={{ paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name={details ? 'chevron-up' : 'person-add-outline'} size={16} color={colors.brandText} />
            <T size={13} weight="700" color={colors.brandText}>{details ? 'Hide customer and discount' : 'Customer, discount'}</T>
          </Pressable>
        ) : null}
        {details ? (
          <View>
            <Field label="Customer phone" value={cart.customer.phone} onChangeText={(v) => cart.setCustomer({ phone: v })} keyboardType="phone-pad" placeholder="For WhatsApp bill" />
            <Field label="Name" value={cart.customer.name} onChangeText={(v) => cart.setCustomer({ name: v })} />
            <Field label="GSTIN (business customer)" value={cart.customer.gstin} onChangeText={(v) => cart.setCustomer({ gstin: v.toUpperCase() })} autoCapitalize="characters" maxLength={15} />
            <Field label="Discount (₹)" value={cart.discount ? paiseToInput(cart.discount) : ''} keyboardType="decimal-pad" onChangeText={(v) => cart.setDiscount(toPaise(v))} placeholder="0" />
          </View>
        ) : null}
      </ScrollView>
      {cart.lines.length ? (
        <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, paddingTop: 10, gap: 4 }}>
          <Sum label="Subtotal" value={rupees(t ? t.gross : cart.estimate + cart.discount)} />
          {t ? <Sum label="GST" value={rupees(t.tax)} /> : null}
          {cart.discount ? <Sum label="Discount" value={'− ' + rupees(cart.discount)} color={colors.accentText} /> : null}
          {t?.round_off ? <Sum label="Round off" value={rupees(t.round_off)} /> : null}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 4, marginBottom: 10 }}>
            <T size={16} weight="700">Total{cart.previewing ? ' …' : ''}</T>
            <T size={28} weight="800" color={colors.accentText}>{rupees(total)}</T>
          </View>
          <PayButton total={total} colors={colors} full />
        </View>
      ) : null}
    </View>
  );
}

function Sum({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <T size={13} muted>{label}</T>
      <T size={13} weight="600" color={color}>{value}</T>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingBottom: 12 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 24, paddingHorizontal: 14, backgroundColor: 'rgba(255,255,255,0.16)' },
  scan: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, height: 34 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, padding: 10, marginTop: 10 },
  card: { borderRadius: 12, overflow: 'hidden', marginBottom: 12 },
  photo: { aspectRatio: 1.5, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  qty: { position: 'absolute', top: 8, right: 8, minWidth: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badge: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  side: { width: 380, borderLeftWidth: StyleSheet.hairlineWidth, padding: 16 },
  sheetWrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sheet: { marginHorizontal: 10, borderRadius: 16, padding: 14 },
  ticketHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  round: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  qtyIn: { width: 40, textAlign: 'center', paddingVertical: 2, fontSize: 15 },
  pay: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 12, paddingHorizontal: 16, height: 50 },
});

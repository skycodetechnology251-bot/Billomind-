import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Image, Platform, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop, Empty, ErrorNote, Field, IconButton, Loading, SearchBox, T, TopBar } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import { font } from '@/lib/fonts';
import { rupees, toPaise, paiseToInput, lineAmount } from '@/lib/money';
import { PressScale } from '@/lib/motion';
import type { Page, ProductRow } from '@/lib/types';
import { useApi } from '@/lib/useApi';
import { Icon } from '@/components/Icon';
import { MenuRow, ProceedBar, saveToTarget, TablesStrip } from '@/components/CafeMenu';

type Colors = ReturnType<typeof useAuth>['colors'];
const FAV = '__fav';

/**
 * The bill screen, laid out like Material "Crane" POS: a plum top bar with search and scan, category chips
 * (★ Favourites first), item cards with photos, and the ticket. On tablets the ticket sits beside the items.
 */
export default function Bill() {
  const { colors, boot } = useAuth();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wide = width >= 900;
  // Cafés and restaurants on phones: the kitchen board, a menu list with steppers and a "Proceed new order" bar.
  const cafe = !!boot?.features.cafe && !wide;
  const cart = useCart();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const [showTicket, setShowTicket] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [boardKey, setBoardKey] = useState(0);
  const [saving, setSaving] = useState(false);
  // Cafés: items picked for a table or takeaway token are saved to it (billed later from its card).
  const proceed = async () => {
    if (!cart.target) { router.push('/checkout'); return; }
    setSaving(true);
    try { setNote(await saveToTarget(cart)); setBoardKey((k) => k + 1); }
    catch (e) { setNote(e instanceof ApiError ? e.message : String(e)); }
    finally { setSaving(false); }
  };
  const t = cart.target;
  const proceedLabel = t ? (t.kind === 'table' ? `Add to table ${t.table}` : t.id ? `Add to token #${t.token}` : 'Save takeaway · get token') : cafe ? 'Proceed order' : 'Proceed to pay';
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
        {cafe ? <TablesStrip onNote={setNote} products={data?.data ?? []} reloadKey={boardKey} /> : null}
        {note ? (
          <Pressable onPress={() => setNote(null)} accessibilityRole="button" accessibilityLabel="Dismiss note"
            style={[st.note, { backgroundColor: colors.accentSoft }]}>
            <T size={13} color={colors.accentText} style={{ flex: 1 }}>{note}</T>
            <Icon name="close" size={16} color={colors.accentText} />
          </Pressable>
        ) : null}
      </View>
      {error && !data ? <View style={{ padding: 16 }}><ErrorNote message={error} onRetry={reload} /></View> : null}
      {!data && !error ? <Loading /> : null}
      {data ? (
        cafe ? (
          <FlatList data={items} keyExtractor={(p) => String(p.id)} contentContainerStyle={{ padding: 12, paddingBottom: 200 }} refreshing={loading} onRefresh={reload}
            ListEmptyComponent={<Empty icon="search-outline" title="No items" text={q ? 'Press search to look up this code, or scan it.' : 'Add menu items on the Products tab.'} />}
            renderItem={({ item: p }) => <MenuRow p={p} onAdd={add} />} />
        ) : <FlatList key={columns} data={items} numColumns={columns} keyExtractor={(p) => String(p.id)}
          contentContainerStyle={{ padding: 12, paddingBottom: wide ? 24 : 200 }} refreshing={loading} onRefresh={reload} columnWrapperStyle={{ gap: 12 }}
          ListEmptyComponent={<Empty icon="search-outline" title="No items" text={q ? 'Press search to look up this code, or scan it.' : 'Add products on the Products tab.'} />}
          renderItem={({ item: p }) => <ItemCard p={p} qty={cart.lines.find((l) => l.product.id === p.id)?.quantity} onPress={() => add(p)} colors={colors} w={cardW}
            onLess={() => { const l = cart.lines.find((x) => x.product.id === p.id); if (!l) return; const n = Math.round((parseFloat(l.quantity) - 1) * 1000) / 1000; if (n <= 0) cart.remove(p.id); else cart.setQty(p.id, String(n)); }} />} />
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      {/* Yellow header: search (or type / paste a barcode) and the camera scanner */}
      <TopBar>
        <SearchBox value={q} onChangeText={setQ} placeholder="Scan barcode or search item, SKU" label="Search items" onSubmit={submitSearch}
          right={<Pressable onPress={() => router.push({ pathname: '/scan', params: { mode: 'bill' } })} accessibilityRole="button" accessibilityLabel="Scan barcode"
            style={[st.scan, { backgroundColor: colors.brand }]}>
            <Icon name="barcode-outline" size={22} color="#fff" />
          </Pressable>} />
      </TopBar>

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
          <View style={[st.sheet, !showTicket ? { padding: 4, borderWidth: 0 } : { backgroundColor: colors.surface, borderColor: colors.border, boxShadow: '0 -2px 14px rgba(27,37,64,0.12)' }]}>
            {showTicket ? <View style={{ maxHeight: Math.max(320, height - insets.top - insets.bottom - 190) }}><Ticket colors={colors} compact /></View> : (
              <ProceedBar count={count} total={total} updating={cart.previewing || saving} label={proceedLabel} onTicket={() => setShowTicket(true)} onProceed={proceed} />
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
      style={[st.chip, { backgroundColor: on ? (colors.dark ? colors.brandText : colors.brand) : colors.surface, borderColor: on ? 'transparent' : colors.border }]}>
      <T size={13} weight="700" color={on ? (colors.dark ? '#1B2540' : '#fff') : colors.text}>{label}</T>
    </PressScale>
  );
}

function ItemCard({ p, qty, onPress, onLess, colors, w }: { p: ProductRow; qty?: string; onPress: () => void; onLess: () => void; colors: Colors; w: number }) {
  const out = p.stock !== null && parseFloat(p.stock) <= 0;
  const initials = p.name.split(/\s+/).slice(0, 2).map((w) => w[0] ?? '').join('').toUpperCase();
  return (
    <PressScale onPress={onPress} accessibilityRole="button" accessibilityLabel={`Add ${p.name}`} scaleTo={0.96} outerStyle={{ width: w }}
      style={[st.card, { backgroundColor: colors.surface, borderColor: qty ? colors.brand : colors.glassEdge, borderWidth: qty ? 1.5 : 1, boxShadow: qty ? `0 6px 18px ${colors.brand}26` : colors.shadow }]}>
      <View style={[st.photo, { backgroundColor: colors.brandSoft }]}>
        {p.image ? <Image source={{ uri: p.image }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          : <T size={26} weight="800" color={colors.brandText}>{initials}</T>}
        
      </View>
      <View style={{ padding: 10, gap: 2 }}>
        <T weight="700" numberOfLines={2}>{p.name}</T>
        {p.variant ? <T size={12} muted numberOfLines={1}>{p.variant}</T> : null}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, gap: 6 }}>
          <T weight="800">{rupees(p.price)}</T>
          {p.stock !== null ? (
            <View style={[st.badge, { backgroundColor: out ? 'rgba(186,26,26,0.1)' : p.low ? colors.accentSoft : colors.brandSoft }]}>
              <T size={10} weight="700" color={out ? colors.danger : p.low ? colors.accentText : colors.muted}>{out ? 'Out' : `${p.stock} left`}</T>
            </View>
          ) : null}
        </View>
        {qty ? (
          <View style={[st.cardStep, { borderColor: colors.line }]}>
            <Pressable onPress={onLess} hitSlop={6} accessibilityRole="button" accessibilityLabel={`One less ${p.name}`} style={[st.round, { borderColor: colors.border }]}>
              <Icon name="remove" size={16} color={colors.text} />
            </Pressable>
            <T weight="800">{qty}</T>
            <Pressable onPress={onPress} hitSlop={6} accessibilityRole="button" accessibilityLabel={`One more ${p.name}`} style={[st.round, { backgroundColor: colors.brand, borderColor: colors.brand }]}>
              <Icon name="add" size={16} color="#fff" />
            </Pressable>
          </View>
        ) : <T size={11} muted numberOfLines={1}>{p.sku}</T>}
      </View>
    </PressScale>
  );
}

function PayButton({ total, colors, full }: { total: number; colors: Colors; full?: boolean }) {
  const { boot } = useAuth();
  return (
    <PressScale onPress={() => router.push('/checkout')} disabled={!boot} accessibilityRole="button" accessibilityLabel={`Pay and complete, ${rupees(total)}`}
      outerStyle={full ? { alignSelf: 'stretch' } : undefined} style={[st.pay, { backgroundColor: colors.cta, boxShadow: `0 4px 14px ${colors.cta}55` }]}>
      <Icon name="card-outline" size={20} color={colors.onCta} />
      <T size={15} weight="800" color={colors.onCta}>{full ? `Pay & complete · ${rupees(total)}` : 'Pay & complete'}</T>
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
        {cart.lines.length ? <IconButton icon="trash-outline" label="Void ticket" onPress={() => cart.clear()} color={colors.danger} /> : null}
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
                style={[st.round, { borderColor: colors.border }]}><Icon name="remove" size={16} color={colors.text} /></Pressable>
              <TextInput value={l.quantity} onChangeText={(v) => cart.setQty(l.product.id, v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad"
                style={[st.qtyIn, { color: colors.text }, font('700')]} accessibilityLabel={`Quantity of ${l.product.name}`} />
              <Pressable onPress={() => step(l.product.id, l.quantity, 1)} accessibilityRole="button" accessibilityLabel={`One more ${l.product.name}`}
                style={[st.round, { backgroundColor: colors.brand, borderColor: colors.brand }]}><Icon name="add" size={16} color="#fff" /></Pressable>
            </View>
            <T weight="700" style={{ minWidth: 72, textAlign: 'right' }}>{rupees(lineAmount(l.product.price, l.quantity))}</T>
          </View>
        ))}
        {cart.lines.length ? (
          <Pressable onPress={() => setDetails(!details)} accessibilityRole="button" style={{ paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name={details ? 'chevron-up' : 'person-add-outline'} size={16} color={colors.brandText} />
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
            <T size={28} weight="800">{rupees(total)}</T>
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
  scan: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, height: 36 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, padding: 10, marginTop: 10 },
  card: { borderRadius: 18, overflow: 'hidden', marginBottom: 12 },
  cardStep: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, paddingTop: 6, borderTopWidth: StyleSheet.hairlineWidth },
  photo: { aspectRatio: 1.5, margin: 6, borderRadius: 14, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  qty: { position: 'absolute', top: 8, right: 8, minWidth: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badge: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  side: { width: 380, borderLeftWidth: StyleSheet.hairlineWidth, padding: 16 },
  sheetWrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sheet: { marginHorizontal: 10, borderRadius: 12, padding: 14, borderWidth: 1 },
  ticketHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  round: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  qtyIn: { width: 40, textAlign: 'center', paddingVertical: 2, fontSize: 15 },
  pay: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, paddingHorizontal: 18, height: 52 },
});

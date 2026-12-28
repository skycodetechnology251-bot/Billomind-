import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { shortRupees } from '@/components/goals';
import { Button, Field, IconButton, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCart, type CartTarget } from '@/lib/cart';
import { rupees } from '@/lib/money';
import { PressScale } from '@/lib/motion';
import type { OpenOrder, ProductRow } from '@/lib/types';
import { useApi } from '@/lib/useApi';

type Board = { tables: string[]; orders: OpenOrder[] };

/**
 * Cafés, bakeries and restaurants: the tables (free, or with a running order and its total) and the takeaway
 * tokens waiting. Tap a free table or "Takeaway" to put the next items there; tap a busy one to see its order,
 * add more, bill it, or cancel. Refreshes every 20 seconds while the bill screen is open.
 */
export function TablesStrip({ onNote, products, reloadKey }: { onNote: (text: string) => void; products: ProductRow[]; reloadKey: number }) {
  const { colors } = useAuth();
  const cart = useCart();
  const { data, reload } = useApi<Board>('/mobile/open-orders');
  const [open, setOpen] = useState<OpenOrder | null>(null);
  useFocusEffect(useCallback(() => { reload(); }, [])); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (reloadKey) reload(); }, [reloadKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const t = setInterval(reload, 20000);
    return () => clearInterval(t);
  }, [reload]);
  if (!data) return null;
  const byTable = new Map(data.orders.filter((o) => o.kind === 'table').map((o) => [o.table ?? '', o]));
  const extra = data.orders.filter((o) => o.kind === 'table' && o.table && !data.tables.includes(o.table)).map((o) => o.table as string);
  const takeaway = data.orders.filter((o) => o.kind === 'takeaway');
  const t = cart.target;
  const pick = (target: CartTarget) => {
    cart.setOpenOrderId(null);
    cart.setTarget(target);
    cart.setOrderType(target.kind === 'table' ? 'dine_in' : 'takeaway');
    cart.setTable(target.table ?? '');
  };
  const chip = (key: string, label: string, sub: string, on: boolean, busy: boolean, onPress: () => void, a11y: string) => (
    <PressScale key={key} onPress={onPress} scaleTo={0.94} accessibilityRole="button" accessibilityLabel={a11y} accessibilityState={{ selected: on }}
      style={{ minWidth: 64, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, alignItems: 'center',
        backgroundColor: on ? colors.cta : busy ? colors.brandChip : colors.surface, borderWidth: 1, borderColor: on ? colors.cta : busy ? colors.brand : colors.border,
        boxShadow: on ? `0 4px 12px ${colors.cta}44` : undefined }}>
      <T size={15} weight="800" color={on ? colors.onCta : busy ? colors.brandText : colors.text}>{label}</T>
      <T size={10} weight="700" color={on ? colors.onCta : busy ? colors.brandText : colors.muted} numberOfLines={1}>{sub}</T>
    </PressScale>
  );
  return (
    <View style={{ marginTop: 10 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginHorizontal: -12 }} contentContainerStyle={{ paddingHorizontal: 12, gap: 8, paddingVertical: 2 }}>
        {chip('take-new', '＋', 'Takeaway', t?.kind === 'takeaway' && !t.id, false, () => pick({ kind: 'takeaway' }), 'New takeaway order with a token')}
        {takeaway.map((o) => chip(`tk${o.id}`, `#${o.token}`, shortRupees(o.total), t?.id === o.id, true, () => setOpen(o), `Takeaway token ${o.token}, ${o.items} items, ${shortRupees(o.total)}`))}
        {[...data.tables, ...extra].map((label) => {
          const o = byTable.get(label);
          return chip(`t${label}`, label, o ? shortRupees(o.total) : 'Free', t?.kind === 'table' && t.table === label, !!o,
            () => (o ? setOpen(o) : pick({ kind: 'table', table: label })), o ? `Table ${label}, token ${o.token}, ${o.items} items, ${shortRupees(o.total)}` : `Table ${label}, free`);
        })}
      </ScrollView>
      {t ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, padding: 10, borderRadius: 12, backgroundColor: colors.accentSoft }}>
          <Icon name={t.kind === 'table' ? 'table' : 'bag-handle'} size={18} color={colors.accentText} />
          <T size={13} weight="700" color={colors.accentText} style={{ flex: 1 }}>
            {t.kind === 'table' ? `Adding items to table ${t.table}` : t.id ? `Adding items to takeaway token #${t.token}` : 'New takeaway order (gets a token)'}
          </T>
          <Pressable onPress={() => { cart.setTarget(null); cart.setTable(''); cart.setOrderType('counter'); }} accessibilityRole="button" accessibilityLabel="Stop adding to this table" hitSlop={8}>
            <T size={13} weight="800" color={colors.accentText}>Done</T>
          </Pressable>
        </View>
      ) : null}
      <OrderSheet order={open} products={products} onClose={() => setOpen(null)} onNote={onNote} onChanged={reload}
        onAddMore={(o) => { setOpen(null); pick(o.kind === 'table' ? { kind: 'table', table: o.table ?? '' } : { kind: 'takeaway', id: o.id, token: o.token }); }} />
    </View>
  );
}

/** A table's or token's order: the items, the total, and Add more · Bill and pay · Cancel. */
function OrderSheet({ order, products, onClose, onNote, onChanged, onAddMore }: {
  order: OpenOrder | null; products: ProductRow[]; onClose: () => void; onNote: (t: string) => void; onChanged: () => void; onAddMore: (o: OpenOrder) => void;
}) {
  const { colors } = useAuth();
  const cart = useCart();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  if (!order) return null;
  const title = order.kind === 'table' ? `Table ${order.table}` : `Takeaway #${order.token}`;
  const bill = () => {
    const byId = new Map(products.map((p) => [p.id, p]));
    const missing = order.lines.filter((l) => !byId.has(l.product_id));
    if (missing.length) { onNote(`${missing.map((m) => m.name).join(', ')} is no longer on the menu; change the order first.`); return; }
    cart.clear();
    for (const l of order.lines) {
      const p = byId.get(l.product_id)!;
      cart.add(p, parseFloat(l.quantity));
    }
    cart.setOpenOrderId(order.id);
    cart.setOrderType(order.kind === 'table' ? 'dine_in' : 'takeaway');
    cart.setTable(order.table ?? '');
    if (order.customer || order.phone) cart.setCustomer({ name: order.customer ?? '', phone: order.phone ?? '' });
    onClose();
    router.push('/checkout');
  };
  const cancel = async () => {
    setBusy(true);
    try { await api.del(`/mobile/open-orders/${order.id}`); onNote(`${title}: order cancelled.`); onChanged(); onClose(); }
    catch (e) { onNote(e instanceof ApiError ? e.message : String(e)); } finally { setBusy(false); }
  };
  const less = async (i: number) => {
    const lines = order.lines.map((l, j) => (j === i ? { ...l, quantity: String(Math.round((parseFloat(l.quantity) - 1) * 1000) / 1000) } : l)).filter((l) => parseFloat(l.quantity) > 0);
    setBusy(true);
    try { await api.put(`/mobile/open-orders/${order.id}`, { lines: lines.map((l) => ({ product_id: l.product_id, quantity: l.quantity, note: l.note })) }); onChanged(); onClose(); onNote(lines.length ? `${title}: changed.` : `${title}: order cancelled.`); }
    catch (e) { onNote(e instanceof ApiError ? e.message : String(e)); } finally { setBusy(false); }
  };
  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={onClose} accessibilityLabel="Close" />
      <View style={{ maxHeight: '85%', backgroundColor: colors.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, paddingBottom: insets.bottom + 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <T size={20} weight="800">{title}</T>
            <T size={12} muted>Token {order.token} · {order.items} {order.items === 1 ? 'item' : 'items'} · {order.minutes < 1 ? 'just now' : `${order.minutes} min`}{order.customer ? ` · ${order.customer}` : ''}</T>
          </View>
          <IconButton icon="close" label="Close" onPress={onClose} />
        </View>
        <ScrollView style={{ marginTop: 10, flexGrow: 0 }}>
          {order.lines.map((l, i) => (
            <View key={`${l.product_id}${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.line }}>
              <Pressable onPress={() => less(i)} disabled={busy} hitSlop={6} accessibilityRole="button" accessibilityLabel={`One less ${l.name}`}
                style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="remove" size={16} color={colors.text} />
              </Pressable>
              <T weight="800" style={{ minWidth: 30 }}>{l.quantity}×</T>
              <View style={{ flex: 1 }}><T weight="600">{l.name}</T>{l.note ? <T size={12} muted>{l.note}</T> : null}</View>
              <T weight="700">{rupees(Math.round(l.price * parseFloat(l.quantity)), { decimals: false })}</T>
            </View>
          ))}
        </ScrollView>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginVertical: 12 }}>
          <T muted>About (GST worked out on the bill)</T>
          <T size={24} weight="800">{rupees(order.total, { decimals: false })}</T>
        </View>
        <Button title="Bill and take payment" icon="card" onPress={bill} disabled={busy} />
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          <Button title="Add more items" icon="add" kind="ghost" onPress={() => onAddMore(order)} disabled={busy} style={{ flex: 1 }} />
          <Button title="Cancel order" kind="ghost" onPress={cancel} busy={busy} style={{ flex: 1 }} />
        </View>
      </View>
    </Modal>
  );
}

/** Saves the items on screen to the chosen table or takeaway token. */
export async function saveToTarget(cart: ReturnType<typeof useCart>): Promise<string> {
  const t = cart.target;
  if (!t) return '';
  const lines = cart.lines.filter((l) => parseFloat(l.quantity) > 0).map((l) => ({ product_id: l.product.id, quantity: l.quantity, ...(l.note ? { note: l.note } : {}) }));
  const r = t.id
    ? await api.post<{ order: OpenOrder; message: string }>(`/mobile/open-orders/${t.id}/items`, { lines })
    : await api.post<{ order: OpenOrder; message: string }>('/mobile/open-orders', {
      kind: t.kind, table_label: t.table, lines, customer_name: cart.customer.name || undefined, customer_phone: cart.customer.phone || undefined,
    });
  cart.clearItems();
  cart.setTarget(null); cart.setTable(''); cart.setOrderType('counter');
  const n = `${r.order.items} ${r.order.items === 1 ? 'item' : 'items'}`;
  return t.kind === 'table' ? `Table ${r.order.table} · token ${r.order.token}: ${n}, ${shortRupees(r.order.total)}.`
    : `Takeaway token #${r.order.token} · ${n}. Tell the customer their token.`;
}

/** The owner sets how many tables there are (T1, T2…). */
export function TablesCountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { colors } = useAuth();
  const insets = useSafeAreaInsets();
  const [n, setN] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const save = async () => {
    setBusy(true); setMsg(null);
    try { await api.put('/mobile/tables', { count: parseInt(n, 10) || 0 }); setN(''); onClose(); }
    catch (e) { setMsg(e instanceof ApiError ? e.message : String(e)); } finally { setBusy(false); }
  };
  return (
    <Modal visible={open} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={onClose} accessibilityLabel="Close" />
      <View style={{ backgroundColor: colors.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, paddingBottom: insets.bottom + 16 }}>
        <T size={19} weight="800">Tables</T>
        <T size={13} muted style={{ marginVertical: 8 }}>How many tables do you have? They show as T1, T2… on the bill screen. 0 for takeaway only.</T>
        <Field label="Number of tables" value={n} onChangeText={(v) => setN(v.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="e.g. 8" autoFocus />
        {msg ? <T color={colors.danger}>{msg}</T> : null}
        <Button title="Save" icon="checkmark" busy={busy} disabled={n === ''} onPress={save} />
      </View>
    </Modal>
  );
}

/** A menu row: photo, name and price, and a −/qty/+ stepper (a single + until it is on the order). */
export function MenuRow({ p, onAdd }: { p: ProductRow; onAdd: (p: ProductRow) => void }) {
  const { colors } = useAuth();
  const cart = useCart();
  const qty = cart.lines.find((l) => l.product.id === p.id)?.quantity;
  const n = qty ? parseFloat(qty) : 0;
  const out = p.stock !== null && parseFloat(p.stock) <= 0;
  const initials = p.name.split(/\s+/).slice(0, 2).map((w) => w[0] ?? '').join('').toUpperCase();
  const less = () => { const v = Math.round((n - 1) * 1000) / 1000; if (v <= 0) cart.remove(p.id); else cart.setQty(p.id, String(v)); };
  return (
    <PressScale onPress={() => onAdd(p)} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`Add ${p.name}, ${rupees(p.price)}`}
      style={[st.row, { backgroundColor: colors.surface, borderColor: n ? colors.brand : colors.glassEdge, borderWidth: n ? 1.5 : 1, boxShadow: n ? `0 4px 14px ${colors.brand}22` : colors.shadowSmall }]}>
      <View style={[st.photo, { backgroundColor: colors.brandSoft }]}>
        {p.image ? <Image source={{ uri: p.image }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <T size={20} weight="800" color={colors.brandText}>{initials}</T>}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T weight="600" numberOfLines={2}>{p.name}{p.variant ? ` · ${p.variant}` : ''}</T>
        <T size={16} weight="800">{rupees(p.price, { decimals: p.price % 100 !== 0 })}</T>
        {out ? <T size={11} weight="700" color={colors.danger}>Out of stock</T> : null}
      </View>
      {n ? (
        <View style={st.stepper}>
          <Pressable onPress={less} hitSlop={6} accessibilityRole="button" accessibilityLabel={`One less ${p.name}`} style={[st.round, { borderColor: colors.border }]}>
            <Icon name="remove" size={18} color={colors.text} />
          </Pressable>
          <T size={16} weight="800" style={{ minWidth: 26, textAlign: 'center' }}>{qty}</T>
          <Pressable onPress={() => onAdd(p)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`One more ${p.name}`} style={[st.round, { borderColor: colors.brand, backgroundColor: colors.brand }]}>
            <Icon name="add" size={18} color="#fff" />
          </Pressable>
        </View>
      ) : (
        <View style={[st.round, { borderColor: colors.border }]}><Icon name="add" size={18} color={colors.brandText} /></View>
      )}
    </PressScale>
  );
}

/** The bar over the menu: the ticket (with a count) and "Proceed new order · 3 items · ₹280 →". */
export function ProceedBar({ count, total, onTicket, onProceed, updating, label = 'Proceed order' }: { count: number; total: number; onTicket: () => void; onProceed: () => void; updating?: boolean; label?: string }) {
  const { colors } = useAuth();
  const items = Math.round(count * 1000) / 1000;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Pressable onPress={onTicket} accessibilityRole="button" accessibilityLabel="Show ticket"
        style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', boxShadow: colors.shadowSmall }}>
        <Icon name="receipt" size={24} color={colors.brandText} />
      </Pressable>
      <PressScale onPress={onProceed} accessibilityRole="button" accessibilityLabel={`${label}, ${items} items, ${rupees(total)}`} outerStyle={{ flex: 1 }}
        style={{ height: 56, borderRadius: 28, backgroundColor: colors.cta, flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 16, gap: 8, boxShadow: `0 6px 18px ${colors.cta}55` }}>
        <View style={{ flex: 1 }}>
          <T size={15} weight="800" color={colors.onCta} numberOfLines={1}>{label}</T>
          <T size={12} color={colors.onCta} style={{ opacity: 0.9 }} numberOfLines={1}>{items} {items === 1 ? 'item' : 'items'}{updating ? ' · updating' : ''}</T>
        </View>
        <T size={17} weight="800" color={colors.onCta} numberOfLines={1}>{rupees(total, { decimals: total % 100 !== 0 })}</T>
        <Icon name="arrow-forward" size={20} color={colors.onCta} />
      </PressScale>
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, padding: 10, marginBottom: 10 },
  photo: { width: 64, height: 64, borderRadius: 14, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  round: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});

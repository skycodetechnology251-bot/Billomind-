import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import { rupees } from '@/lib/money';
import { PressScale } from '@/lib/motion';
import type { KitchenOrder, ProductRow } from '@/lib/types';
import { useApi } from '@/lib/useApi';

type Board = { enabled: boolean; orders: KitchenOrder[]; served_today: number };

/**
 * Cafés and restaurants: today's open orders as cards ("Being cooked", "Ready to serve"). Tapping a card moves it
 * on (cooking → ready → served). Refreshes every 20 seconds while the bill screen is open.
 */
export function KitchenStrip({ onNote }: { onNote: (text: string) => void }) {
  const { colors } = useAuth();
  const { data, reload } = useApi<Board>('/mobile/kitchen');
  const [busy, setBusy] = useState<number | null>(null);
  useFocusEffect(useCallback(() => { reload(); }, [])); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const t = setInterval(reload, 20000);
    return () => clearInterval(t);
  }, [reload]);
  if (!data?.enabled || data.orders.length === 0) return null;
  const move = async (o: KitchenOrder) => {
    setBusy(o.id);
    try {
      const r = await api.post<{ message: string }>(`/mobile/kitchen/${o.id}`, { status: o.status === 'cooking' ? 'ready' : 'served' });
      onNote(`${o.token ? `Token ${o.token}` : o.number}: ${r.message}`);
      reload();
    } catch (e) {
      onNote(e instanceof ApiError ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginTop: 10, marginHorizontal: -12 }} contentContainerStyle={{ paddingHorizontal: 12, gap: 10, paddingVertical: 4 }}>
      {data.orders.map((o) => {
        const ready = o.status === 'ready';
        const tone = ready ? colors.good : colors.warn;
        return (
          <PressScale key={o.id} onPress={() => move(o)} disabled={busy === o.id} scaleTo={0.96} accessibilityRole="button"
            accessibilityLabel={`${o.label}, ${o.token ? `token ${o.token}` : o.number}, ${o.table ?? o.type}, ${o.items} items. Tap to mark ${ready ? 'served' : 'ready'}.`}
            style={{ width: 196, borderRadius: 16, padding: 12, backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: colors.glassEdge, boxShadow: colors.shadowSmall, opacity: busy === o.id ? 0.6 : 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: tone + '1f' }}>
                <T size={11} weight="800" color={tone}>{o.label}</T>
              </View>
              <T size={12} weight="700" muted>{o.token ? `#${o.token}` : o.number}</T>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 }}>
                <Icon name="table" size={15} color={colors.muted} />
                <T size={13} weight="700" numberOfLines={1} style={{ flexShrink: 1 }}>{o.table || o.type}</T>
              </View>
              {o.by ? <T size={12} muted numberOfLines={1}>· {o.by}</T> : null}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
              <T size={12} muted>{o.items} {o.items === 1 ? 'item' : 'items'} · {o.minutes < 1 ? 'just now' : `${o.minutes} min`}</T>
              <T size={11} weight="800" color={colors.brandText}>{ready ? 'Served ›' : 'Ready ›'}</T>
            </View>
          </PressScale>
        );
      })}
    </ScrollView>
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

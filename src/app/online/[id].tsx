import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Linking, View } from 'react-native';

import { Badge, Button, ErrorNote, Field, Glass, IconButton, Loading, Row, Screen, Section, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { dateTime, rupees } from '@/lib/money';
import { waNumber } from '@/lib/share';
import type { OnlineOrderDetail } from '@/lib/types';
import { useApi } from '@/lib/useApi';
import { tone } from '@/lib/orders';

const ACTION: Record<string, { title: string; icon: 'cube-outline' | 'airplane-outline' | 'checkmark-done-outline' | 'close-circle-outline' }> = {
  processing: { title: 'Start packing', icon: 'cube-outline' },
  shipped: { title: 'Mark shipped', icon: 'airplane-outline' },
  delivered: { title: 'Mark delivered', icon: 'checkmark-done-outline' },
  cancelled: { title: 'Cancel order', icon: 'close-circle-outline' },
};

export default function OnlineOrder() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, can } = useAuth();
  const { data, error, reload, setData } = useApi<{ data: OnlineOrderDetail }>(`/mobile/online-orders/${id}`);
  const [carrier, setCarrier] = useState('');
  const [tracking, setTracking] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const o = data?.data;

  const move = async (status: string) => {
    setBusy(status);
    setMsg(null);
    try {
      const r = await api.post<{ message: string }>(`/mobile/online-orders/${id}/status`, { status, carrier: carrier || undefined, tracking_number: tracking || undefined });
      setMsg({ ok: true, text: r.message });
      await reload();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : String(e) });
    } finally {
      setBusy(null);
    }
  };

  const refresh = async () => {
    setBusy('refresh');
    setMsg(null);
    try {
      setData(await api.post<{ data: OnlineOrderDetail }>(`/mobile/online-orders/${id}/refresh`));
      setMsg({ ok: true, text: 'Updated from CrazyShoppe.' });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  };

  const bill = async () => {
    setBusy('bill');
    setMsg(null);
    try {
      const r = await api.post<{ message: string; sale_id: number }>(`/mobile/online-orders/${id}/invoice`);
      router.push({ pathname: '/sale/[id]', params: { id: r.sale_id } });
      reload();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  };

  if (!o) return <Screen><View style={{ height: 90 }} />{error ? <ErrorNote message={error} onRetry={reload} /> : <Loading />}</Screen>;

  return (
    <Screen onRefresh={reload}>
      <Stack.Screen options={{ title: '#' + o.number, headerRight: () => <IconButton icon="refresh" label="Update from CrazyShoppe" onPress={refresh} color={colors.brandText} /> }} />
      <View style={{ height: 90 }} />
      <Glass strong>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <T size={20} weight="800" style={{ flex: 1 }}>{rupees(o.total)}</T>
          <Badge label={o.status_label} tone={tone(o.status)} />
        </View>
        <T muted size={13}>{dateTime(o.placed_at)} · {o.payment_method}{o.payment_status ? ` (${o.payment_status})` : ''}</T>
        <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 10 }} />
        <T weight="700">{o.customer}</T>
        <T size={13}>{[o.address, o.city, o.postcode].filter(Boolean).join(', ')}</T>
        {o.phone ? (
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
            <Button title="Call" icon="call-outline" kind="ghost" small style={{ flex: 1 }} onPress={() => Linking.openURL('tel:' + o.phone)} />
            <Button title="WhatsApp" icon="logo-whatsapp" kind="ghost" small style={{ flex: 1 }} onPress={() => Linking.openURL(`https://wa.me/${waNumber(o.phone)}`)} />
          </View>
        ) : null}
        {o.notes ? <T size={13} muted style={{ marginTop: 8 }}>Note: {o.notes}</T> : null}
        {o.tracking_number ? <T size={13} style={{ marginTop: 6 }}>Tracking: {o.carrier} {o.tracking_number}</T> : null}
        {o.invoice ? <T size={13} style={{ marginTop: 6 }}>Bill {o.invoice}</T> : null}
      </Glass>
      <Section title={`Items (${o.items.length})`}>
        <Glass padded={false} style={{ paddingHorizontal: 14 }}>
          {o.items.map((it) => (
            <Row key={it.id} title={it.name} subtitle={[it.options, it.sku, `${it.quantity} × ${rupees(it.price)}`].filter(Boolean).join(' · ')}
              right={<View style={{ alignItems: 'flex-end' }}><T weight="700">{rupees(it.total)}</T>{!it.linked ? <Badge label="Not linked" tone="warn" /> : null}</View>} />
          ))}
        </Glass>
      </Section>
      {msg ? <T weight="600" color={msg.ok ? colors.good : colors.danger} style={{ marginVertical: 8 }}>{msg.text}</T> : null}
      {o.sale_id ? (
        <Button title={`Open bill ${o.invoice ?? ''}`} icon="receipt-outline" kind="ghost" style={{ marginBottom: 12 }}
          onPress={() => router.push({ pathname: '/sale/[id]', params: { id: o.sale_id! } })} />
      ) : o.can_bill && can('sales.create') ? (
        <Glass>
          <T weight="700">GST bill for this order</T>
          <T size={13} muted style={{ marginVertical: 6 }}>
            {o.items.some((i) => !i.linked) ? 'Some items are not linked to a product yet. Link them on the BilloMind website first.' : 'Makes the tax invoice from the order. Stock was already taken when the order came in.'}
          </T>
          <Button title="Make GST bill" icon="document-text-outline" busy={busy === 'bill'} disabled={o.items.some((i) => !i.linked)} onPress={bill} />
        </Glass>
      ) : null}
      {can('sales.create') && o.next.length ? (
        <Glass>
          {o.next.includes('shipped') ? (
            <>
              <Field label="Courier" value={carrier} onChangeText={setCarrier} placeholder="e.g. Delhivery" />
              <Field label="Tracking number" value={tracking} onChangeText={setTracking} autoCapitalize="characters" />
            </>
          ) : null}
          <View style={{ gap: 10 }}>
            {o.next.filter((s) => s !== o.status || s === 'shipped').map((s, i) => ACTION[s] ? (
              <Button key={s} title={s === 'shipped' && o.status === 'shipped' ? 'Update tracking' : ACTION[s].title} icon={ACTION[s].icon}
                kind={s === 'cancelled' ? 'ghost' : i === 0 ? 'primary' : 'ghost'} busy={busy === s} onPress={() => move(s)} />
            ) : null)}
          </View>
        </Glass>
      ) : null}
    </Screen>
  );
}

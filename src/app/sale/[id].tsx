import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { Badge, Button, ErrorNote, Field, Glass, Loading, Screen, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { dateTime, rupees } from '@/lib/money';
import { printer } from '@/lib/printer';
import { shareOnWhatsApp, sharePdf, systemPrint } from '@/lib/share';
import type { SaleDetail } from '@/lib/types';
import { useApi } from '@/lib/useApi';

export default function Sale() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const { colors, can } = useAuth();
  const { data, error, reload } = useApi<{ data: SaleDetail }>(`/mobile/sales/${id}`);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [phone, setPhone] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const sale = data?.data;

  const run = async (key: string, fn: () => Promise<void>, ok?: string) => {
    setBusy(key);
    setMsg(null);
    try {
      await fn();
      if (ok) setMsg({ ok: true, text: ok });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  };

  if (!sale) return <Screen>{error ? <ErrorNote message={error} onRetry={reload} /> : <Loading />}</Screen>;
  const inv = sale.invoice;
  const t = inv.totals;

  return (
    <Screen>
      <Stack.Screen options={{ title: sale.number }} />
      {fresh ? <Glass style={{ borderColor: colors.good }}><T weight="700" color={colors.good}>Bill saved{sale.change ? ` · give back ${rupees(sale.change)}` : ''}</T></Glass> : null}
      {inv.balance ? (
        <Glass style={{ borderColor: colors.warn }}>
          <T weight="700">Pay later: {rupees(inv.balance)} still owed{inv.due_date ? `, by ${inv.due_date}` : ''}</T>
          {can('sales.create') ? <Button title="Customer dues" small kind="ghost" icon="hourglass" style={{ marginTop: 8, alignSelf: 'flex-start' }} onPress={() => router.push('/dues')} /> : null}
        </Glass>
      ) : null}

      <Glass strong>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <T weight="800" size={18}>{inv.seller.name}</T>
            {inv.seller.gstin ? <T size={12} muted>GSTIN {inv.seller.gstin}</T> : null}
          </View>
          {sale.status === 'cancelled' ? <Badge label="Cancelled" tone="bad" /> : <Badge label={inv.seller.gstin ? 'Tax invoice' : 'Bill of supply'} tone="brand" />}
        </View>
        <T muted size={13} style={{ marginTop: 8 }}>{dateTime(sale.date)}{inv.token ? ` · Token ${inv.token}` : ''}{inv.table ? ` · Table ${inv.table}` : ''}</T>
        <T size={13}>Bill to: <T weight="600" size={13}>{inv.buyer.name}</T>{inv.buyer.phone ? ` · ${inv.buyer.phone}` : ''}{inv.buyer.gstin ? ` · ${inv.buyer.gstin}` : ''}</T>
        <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 10 }} />
        {inv.items.map((it, i) => (
          <View key={i} style={{ flexDirection: 'row', paddingVertical: 5, gap: 8 }}>
            <View style={{ flex: 1 }}>
              <T weight="600">{it.name}{it.variant ? ` · ${it.variant}` : ''}</T>
              <T size={12} muted>{it.quantity} × {rupees(it.unit_price)}{it.discount ? ` − ${rupees(it.discount)}` : ''} · GST {it.rate}%</T>
            </View>
            <T weight="700">{rupees(it.total)}</T>
          </View>
        ))}
        <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 10 }} />
        <Line label="Taxable" value={t.taxable} />
        {t.cgst ? <Line label="CGST" value={t.cgst} /> : null}
        {t.sgst ? <Line label="SGST" value={t.sgst} /> : null}
        {t.igst ? <Line label="IGST" value={t.igst} /> : null}
        {t.discount ? <Line label="Discount" value={-t.discount} /> : null}
        {t.round_off ? <Line label="Round off" value={t.round_off} /> : null}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
          <T size={18} weight="800">Total</T><T size={18} weight="800" color={colors.brandText}>{rupees(t.total)}</T>
        </View>
        {inv.payments.map((p, i) => <T key={i} size={12} muted>{p.method}: {rupees(p.amount)}</T>)}
        {inv.savings > 0 ? <T size={12} color={colors.good} style={{ marginTop: 4 }}>Customer saved {rupees(inv.savings)} on MRP</T> : null}
      </Glass>

      {msg ? <T weight="600" color={msg.ok ? colors.good : colors.danger} style={{ marginBottom: 10 }}>{msg.text}</T> : null}

      <View style={{ gap: 10 }}>
        <Button title="Print on Bluetooth printer" icon="print-outline" busy={busy === 'bt'}
          onPress={() => run('bt', async () => {
            const cfg = await printer.load();
            if (cfg.kind === 'none' || !printer.available()) throw new Error('Set up a Bluetooth printer under More → Printer (needs the BilloMind app build).');
            await printer.printSale(sale, cfg);
          }, 'Sent to the printer.')} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button title="Share PDF" icon="share-outline" kind="ghost" style={{ flex: 1 }} busy={busy === 'pdf'} onPress={() => run('pdf', () => sharePdf(sale, colors.brand))} />
          <Button title="Print" icon="document-text-outline" kind="ghost" style={{ flex: 1 }} busy={busy === 'sys'} onPress={() => run('sys', () => systemPrint(sale, colors.brand))} />
        </View>
        {sale.phone ? (
          <Button title={`WhatsApp to ${sale.phone}`} icon="logo-whatsapp" kind="ghost" busy={busy === 'wa'} onPress={() => run('wa', () => shareOnWhatsApp(sale))} />
        ) : (
          <Glass>
            <Field label="Send on WhatsApp" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Customer's mobile number" />
            <Button title="Send bill link" icon="logo-whatsapp" kind="ghost" disabled={phone.replace(/\D/g, '').length < 10} busy={busy === 'wa'}
              onPress={() => run('wa', () => shareOnWhatsApp(sale, phone))} />
          </Glass>
        )}
        {sale.status === 'completed' && can('sales.refund') ? (
          cancelling ? (
            <Glass>
              <Field label="Why cancel this bill?" value={reason} onChangeText={setReason} placeholder="e.g. Wrong item billed" />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Button title="Keep bill" kind="ghost" style={{ flex: 1 }} onPress={() => setCancelling(false)} />
                <Button title="Cancel bill" kind="danger" style={{ flex: 1 }} disabled={reason.trim().length < 3} busy={busy === 'cancel'}
                  onPress={() => run('cancel', async () => {
                    const r = await api.post<{ message: string }>(`/mobile/sales/${sale.id}/cancel`, { reason });
                    setCancelling(false);
                    await reload();
                    setMsg({ ok: true, text: r.message });
                  })} />
              </View>
            </Glass>
          ) : <Button title="Cancel bill" kind="ghost" icon="close-circle-outline" onPress={() => setCancelling(true)} />
        ) : null}
      </View>
    </Screen>
  );

  function Line({ label, value }: { label: string; value: number }) {
    return <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T muted size={14}>{label}</T><T size={14}>{rupees(value)}</T></View>;
  }
}

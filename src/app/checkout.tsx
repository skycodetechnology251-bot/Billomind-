import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Qr } from '@/components/Qr';
import { Button, Chip, Field, Glass, Screen, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import { paiseToInput, rupees, toPaise } from '@/lib/money';
import { printer } from '@/lib/printer';
import { upiLink } from '@/lib/qr';
import type { SaleDetail } from '@/lib/types';

type Method = 'cash' | 'upi' | 'card';

export default function Checkout() {
  const { boot, colors } = useAuth();
  const cart = useCart();
  const total = cart.totals?.total ?? cart.estimate;
  const [method, setMethod] = useState<Method>('cash');
  const [split, setSplit] = useState(false);
  const [tendered, setTendered] = useState('');
  const [splitCash, setSplitCash] = useState('');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const cafe = !!boot?.features.cafe;

  useEffect(() => { if (cafe && cart.orderType === 'counter') cart.setOrderType('takeaway'); }, [cafe]); // eslint-disable-line react-hooks/exhaustive-deps

  const cashGiven = toPaise(tendered);
  const change = method === 'cash' && !split && cashGiven > total ? cashGiven - total : 0;
  const quick = [total, Math.ceil(total / 10000) * 10000, Math.ceil(total / 50000) * 50000, Math.ceil(total / 100000) * 100000, Math.ceil(total / 200000) * 200000]
    .filter((v, i, a) => v >= total && a.indexOf(v) === i).slice(0, 4);
  const upiId = boot?.invoice.upi_id;

  const payments = () => {
    if (split) {
      const c = Math.min(total, toPaise(splitCash));
      return [{ method: 'cash', amount: c }, { method: method === 'cash' ? 'upi' : method, amount: total - c, reference: reference || undefined }].filter((p) => p.amount > 0);
    }
    if (method === 'cash') return [{ method: 'cash', amount: Math.max(total, cashGiven) }];
    return [{ method, amount: total, reference: reference || undefined }];
  };

  const finish = async () => {
    setBusy(true);
    setErr(null);
    try {
      const res = await api.post<{ id: number; invoice_no: string; change: number }>('/mobile/pos/checkout', { ...cart.payload(), client_uuid: cart.clientUuid, payments: payments() });
      cart.clear();
      // Print straight away when a Bluetooth printer is set to auto-print.
      const cfg = await printer.load();
      if (cfg.autoPrint && cfg.kind !== 'none' && printer.available()) {
        try {
          const sale = (await api.get<{ data: SaleDetail }>(`/mobile/sales/${res.id}`)).data;
          await printer.printSale(sale, cfg);
        } catch { /* the bill screen offers to print again */ }
      }
      router.replace({ pathname: '/sale/[id]', params: { id: String(res.id), fresh: '1' } });
    } catch (e) {
      setErr(e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={['bottom']}>
      <View style={{ height: 56 }} />
      <Glass strong>
        <T muted>Amount to pay</T>
        <T size={36} weight="800">{rupees(total)}</T>
        {cart.totals ? <T size={12} muted>Incl. GST {rupees(cart.totals.tax)}{cart.discount ? ` · discount ${rupees(cart.discount)}` : ''}</T> : <T size={12} muted>Working out GST…</T>}
      </Glass>

      {cafe ? (
        <Glass>
          <T weight="700" style={{ marginBottom: 8 }}>Order</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {Object.entries(boot?.order_types ?? {}).map(([k, label]) => <Chip key={k} label={label} active={cart.orderType === k} onPress={() => cart.setOrderType(k)} />)}
          </View>
          {cart.orderType === 'dine_in' ? <Field label="Table" value={cart.table} onChangeText={cart.setTable} placeholder="e.g. 4" /> : null}
        </Glass>
      ) : null}

      <Glass>
        <T weight="700" style={{ marginBottom: 8 }}>Payment</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {(['cash', 'upi', 'card'] as Method[]).map((m) => <Chip key={m} label={boot?.payment_methods[m] ?? m} active={method === m} onPress={() => setMethod(m)} />)}
          <Chip label="Split" active={split} onPress={() => setSplit(!split)} />
        </View>

        {split ? (
          <>
            <Field label="Cash part (₹)" value={splitCash} onChangeText={setSplitCash} keyboardType="decimal-pad" />
            <T muted style={{ marginBottom: 8 }}>Rest by {method === 'cash' ? 'UPI' : boot?.payment_methods[method]}: {rupees(Math.max(0, total - Math.min(total, toPaise(splitCash))))}</T>
          </>
        ) : method === 'cash' ? (
          <>
            <Field label="Cash received (₹)" value={tendered} onChangeText={setTendered} keyboardType="decimal-pad" placeholder={paiseToInput(total)} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {quick.map((v) => <Chip key={v} label={rupees(v, { decimals: false })} active={cashGiven === v} onPress={() => setTendered(paiseToInput(v))} />)}
            </View>
            {change > 0 ? <T size={20} weight="800" color={colors.good}>Give back {rupees(change)}</T> : null}
          </>
        ) : null}

        {(method === 'upi' || (split && method !== 'card')) && upiId ? (
          <View style={{ alignItems: 'center', marginVertical: 10 }}>
            <Qr value={upiLink(upiId, boot?.business.name ?? '', split ? Math.max(0, total - Math.min(total, toPaise(splitCash))) : total, 'Bill')} size={200} />
            <T muted size={12} style={{ marginTop: 6 }}>Customer scans with any UPI app · {upiId}</T>
          </View>
        ) : method === 'upi' && !upiId ? (
          <T size={12} muted style={{ marginVertical: 6 }}>Add your UPI ID in BilloMind → Settings → Invoice design to show a QR here.</T>
        ) : null}
        {method !== 'cash' || split ? <Field label="Reference (optional)" value={reference} onChangeText={setReference} placeholder="UPI / card ref. no." /> : null}
      </Glass>

      {err ? <T color={colors.danger} weight="600" style={{ marginBottom: 10 }}>{err}</T> : null}
      <Button title={`Finish bill · ${rupees(total)}`} icon="checkmark-circle-outline" onPress={finish} busy={busy}
        disabled={total <= 0 || (method === 'cash' && !split && tendered !== '' && cashGiven < total)} />
    </Screen>
  );
}

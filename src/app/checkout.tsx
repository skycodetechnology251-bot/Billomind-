import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Qr } from '@/components/Qr';
import { Button, Chip, Field, Glass, Screen, T, Toggle } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import { paiseToInput, rupees, toPaise } from '@/lib/money';
import { printer } from '@/lib/printer';
import { upiLink } from '@/lib/qr';
import type { SaleDetail } from '@/lib/types';

type Method = 'cash' | 'upi' | 'card';

const dueDate = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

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
  // Pay later (credit / udhaar): part or nothing now, the rest by a date, with the customer's phone for the reminder.
  const credit = boot?.credit;
  const [later, setLater] = useState(false);
  const [paidNow, setPaidNow] = useState('');
  const [dueDays, setDueDays] = useState(credit?.credit_days ?? 7);
  const nowPaid = Math.min(total, toPaise(paidNow));
  const phoneOk = cart.customer.phone.replace(/\D/g, '').length >= 10;
  // Loyalty: the customer's points, looked up once their phone number is on the bill.
  const loyalty = boot?.loyalty;
  const [pts, setPts] = useState(0);
  const [usePts, setUsePts] = useState(false);
  useEffect(() => {
    if (!loyalty?.on || !phoneOk) return;
    let live = true;
    api.get<{ points: number }>('/mobile/pos/points', { phone: cart.customer.phone.replace(/\D/g, '') }).then((r) => { if (live) setPts(r.points); }).catch(() => undefined);
    return () => { live = false; };
  }, [loyalty?.on, phoneOk, cart.customer.phone]);
  const canUse = !!loyalty?.on && phoneOk && pts >= (loyalty?.min_redeem ?? 0) && pts > 0;
  const pointsOff = usePts && canUse ? Math.min(total, pts * (loyalty?.point_value ?? 0)) : 0;

  useEffect(() => { if (cafe && cart.orderType === 'counter') cart.setOrderType('takeaway'); }, [cafe]); // eslint-disable-line react-hooks/exhaustive-deps

  const cashGiven = toPaise(tendered);
  const change = method === 'cash' && !split && cashGiven > total ? cashGiven - total : 0;
  const quick = [total, Math.ceil(total / 10000) * 10000, Math.ceil(total / 50000) * 50000, Math.ceil(total / 100000) * 100000, Math.ceil(total / 200000) * 200000]
    .filter((v, i, a) => v >= total && a.indexOf(v) === i).slice(0, 4);
  const upiId = boot?.invoice.upi_id;

  const payments = () => {
    if (later) return nowPaid > 0 ? [{ method, amount: nowPaid, reference: reference || undefined }] : [];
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
      const res = await api.post<{ id: number; invoice_no: string; change: number }>('/mobile/pos/checkout', { ...cart.payload(), client_uuid: cart.clientUuid, payments: payments(),
        ...(later ? { pay_later: true, due_date: dueDate(dueDays) } : {}),
        ...(pointsOff > 0 ? { redeem_points: pts } : {}) });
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
      <Glass strong>
        <T muted>{cart.openOrderId ? (cart.table ? `Table ${cart.table} · amount to pay` : 'Takeaway order · amount to pay') : 'Amount to pay'}</T>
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

        {later ? null : split ? (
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

        {(method === 'upi' || (split && method !== 'card')) && upiId && (!later || nowPaid > 0) ? (
          <View style={{ alignItems: 'center', marginVertical: 10 }}>
            <Qr value={upiLink(upiId, boot?.business.name ?? '', later ? nowPaid : split ? Math.max(0, total - Math.min(total, toPaise(splitCash))) : total, 'Bill')} size={200} />
            <T muted size={12} style={{ marginTop: 6 }}>Customer scans with any UPI app · {upiId}</T>
          </View>
        ) : method === 'upi' && !upiId ? (
          <T size={12} muted style={{ marginVertical: 6 }}>Add your UPI ID in BilloMind → Settings → Invoice design to show a QR here.</T>
        ) : null}
        {method !== 'cash' || split ? <Field label="Reference (optional)" value={reference} onChangeText={setReference} placeholder="UPI / card ref. no." /> : null}
      </Glass>

      {canUse ? (
        <Glass>
          <Toggle label={`Use ${pts} loyalty points`} hint={`About ${rupees(Math.min(total, pts * (loyalty?.point_value ?? 0)))} off this bill (the bill works out the exact GST)`} value={usePts} onChange={setUsePts} />
        </Glass>
      ) : null}

      {credit?.pay_later ? (
        <Glass>
          <Toggle label="Pay later (credit / udhaar)" hint="Customer pays part now, or nothing, and the rest later" value={later} onChange={setLater} />
          {later ? (
            <>
              <Field label="Customer name" value={cart.customer.name} onChangeText={(v) => cart.setCustomer({ name: v })} maxLength={100} />
              <Field label="Phone (for the reminder)" value={cart.customer.phone} onChangeText={(v) => cart.setCustomer({ phone: v })} keyboardType="phone-pad" maxLength={20}
                error={cart.customer.phone && !phoneOk ? 'Enter a 10-digit mobile number' : undefined} />
              <Field label={`Paid now by ${boot?.payment_methods[method] ?? method} (₹)`} value={paidNow} onChangeText={setPaidNow} keyboardType="decimal-pad" placeholder="0" />
              <T size={13} weight="600">Pay by</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {[...new Set([credit.credit_days, 7, 15, 30])].sort((a, b) => a - b).map((d) => <Chip key={d} label={`${d} days`} active={dueDays === d} onPress={() => setDueDays(d)} />)}
              </View>
              <T size={16} weight="800" style={{ marginTop: 4 }}>To collect later: {rupees(total - nowPaid)}</T>
            </>
          ) : null}
        </Glass>
      ) : null}

      {err ? <T color={colors.danger} weight="600" style={{ marginBottom: 10 }}>{err}</T> : null}
      <Button title={later ? `Save on credit · ${rupees(total - nowPaid)} later` : `Finish bill · ${rupees(total)}`} icon="checkmark-circle-outline" onPress={finish} busy={busy}
        disabled={total <= 0 || (later ? !phoneOk : method === 'cash' && !split && tendered !== '' && cashGiven < total)} />
    </Screen>
  );
}

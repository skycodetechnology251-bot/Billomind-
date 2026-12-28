import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Image, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Button, Chip, ErrorNote, Field, IconButton, Loading, Screen, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { type DocRow, day, MONO, pill } from '@/lib/documents';
import { paiseToInput, rupees, toPaise } from '@/lib/money';
import { useApi } from '@/lib/useApi';

type Line = { description: string; details: string | null; quantity: string; unit: string; rate: number; discount: number; tax_rate: number; taxable: number; total: number };
type Doc = DocRow & {
  subject: string | null; notes: string | null; terms: string | null; subtotal: number; discount: number; taxable: number; cgst: number; sgst: number; igst: number;
  round_off: number; paid: number; customer: { name: string; phone: string | null; email: string | null; gstin: string | null; address: string | null } | null;
  items: Line[]; payments: { date: string | null; amount: number; method: string }[]; link: string | null;
  can: { issue: boolean; pay: boolean; convert: boolean; share: boolean };
};
type Data = { document: Doc; business: { name: string; address: string | null; gstin: string | null; logo: string | null; phone: string | null }; methods: Record<string, string> };

const qty = (q: string) => String(Number(q));

/** One quotation, proforma or invoice: like the printed copy, with Send link and Mark paid (or Issue / Make invoice). */
export default function DocumentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, can } = useAuth();
  const insets = useSafeAreaInsets();
  const { data, error, reload } = useApi<Data>(`/mobile/documents/${id}`);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [paying, setPaying] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('upi');
  const act = can('sales.create');

  const fail = (e: unknown) => setMsg({ ok: false, text: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : String(e) });
  const run = async (key: string, fn: () => Promise<void>) => { setBusy(key); setMsg(null); try { await fn(); } catch (e) { fail(e); } finally { setBusy(null); } };

  const sendLink = () => run('share', async () => {
    const r = await api.post<{ link: string; text: string; whatsapp: string | null }>(`/mobile/documents/${id}/share`);
    if (r.whatsapp) await Linking.openURL(r.whatsapp);
    else if (Platform.OS === 'web') await Linking.openURL(r.link);
    else await Share.share({ message: r.text });
    reload();
  });
  const issue = () => run('issue', async () => { const r = await api.post<{ message: string }>(`/mobile/documents/${id}/issue`); setMsg({ ok: true, text: r.message }); reload(); });
  const convert = () => run('convert', async () => {
    const r = await api.post<{ message: string; id: number }>(`/mobile/documents/${id}/convert`);
    router.replace({ pathname: '/documents/[id]', params: { id: String(r.id) } });
    setMsg({ ok: true, text: r.message });
  });
  const pay = () => run('pay', async () => {
    const r = await api.post<{ message: string }>(`/mobile/documents/${id}/payment`, { amount: toPaise(amount), method });
    setPaying(false); setMsg({ ok: true, text: r.message }); reload();
  });

  if (error && !data) return <Screen><ErrorNote message={error} onRetry={reload} /></Screen>;
  if (!data) return <Screen><Loading /></Screen>;
  const d = data.document;
  const p = pill(d.state, d.due_date);
  const tax = d.cgst + d.sgst + d.igst;
  const dash = { borderTopWidth: 1, borderStyle: 'dashed' as const, borderTopColor: colors.border, marginVertical: 14 };

  const footer = act && (d.can.share || d.can.pay || d.can.issue || d.can.convert) ? (
    <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10 + insets.bottom, backgroundColor: colors.glassStrong, borderTopWidth: 1, borderTopColor: colors.glassEdge }}>
      {d.can.share ? <Button title="Send link" icon="send" kind="ghost" busy={busy === 'share'} onPress={sendLink} style={{ flex: 1 }} /> : null}
      {d.can.pay ? <Button title="Mark paid" icon="checkmark-circle" busy={busy === 'pay'} onPress={() => { setAmount(paiseToInput(d.balance)); setMethod('upi'); setPaying(true); }} style={{ flex: 1 }} />
        : d.can.issue ? <Button title="Issue invoice" icon="checkmark-done" busy={busy === 'issue'} onPress={issue} style={{ flex: 1 }} />
          : d.can.convert ? <Button title="Make invoice" icon="receipt" busy={busy === 'convert'} onPress={convert} style={{ flex: 1 }} /> : null}
    </View>
  ) : undefined;

  return (
    <Screen onRefresh={reload} footer={footer}>
      <Stack.Screen options={{ title: d.number }} />
      {msg ? <T weight="600" color={msg.ok ? colors.good : colors.danger} style={{ marginBottom: 10 }}>{msg.text}</T> : null}

      <View style={{ padding: 18, borderRadius: 20, backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: colors.glassEdge, boxShadow: colors.shadow }}>
        {/* Who it is from, and its status */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          {data.business.logo ? <Image source={{ uri: data.business.logo }} style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: '#FFFFFF' }} resizeMode="contain" />
            : <View style={{ width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand }}><Icon name="receipt" size={22} color="#FFFFFF" /></View>}
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={17} weight="800" numberOfLines={1}>{data.business.name}</T>
            {data.business.address ? <T size={12} muted numberOfLines={2}>{data.business.address}</T> : null}
          </View>
          <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, backgroundColor: p.bg }}><T size={12} weight="700" color={p.fg}>{p.text}</T></View>
        </View>

        <View style={dash} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={12} muted>Billed to</T>
            <T size={17} weight="800" numberOfLines={2}>{d.customer?.name ?? d.client ?? 'Customer'}</T>
            {d.customer?.email ? <T size={12} muted numberOfLines={1}>{d.customer.email}</T> : null}
            {d.customer?.phone ? <T size={12} muted>{d.customer.phone}</T> : null}
            {d.customer?.gstin ? <T size={11} muted style={{ fontFamily: MONO }}>GSTIN {d.customer.gstin}</T> : null}
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <T size={12} muted>{d.label}</T>
            <T weight="700">{day(d.issue_date)}</T>
            <T size={11} muted style={{ fontFamily: MONO }}>{d.number}</T>
            {d.due_date && d.state !== 'paid' ? <T size={11} muted>{d.kind === 'invoice' ? 'Due' : 'Valid till'} {day(d.due_date)}</T> : null}
          </View>
        </View>

        <View style={dash} />
        <T size={12} weight="700" muted style={{ marginBottom: 6 }}>Items</T>
        {d.items.map((i, k) => (
          <View key={k} style={{ flexDirection: 'row', gap: 10, paddingVertical: 7 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T weight="600">{i.description}</T>
              <T size={12} muted>{qty(i.quantity)} × {rupees(i.rate)}{i.tax_rate ? ` · GST ${i.tax_rate}%` : ''}{i.details ? ` · ${i.details}` : ''}</T>
            </View>
            <T weight="800">{rupees(i.taxable)}</T>
          </View>
        ))}

        <View style={dash} />
        {[['Subtotal', d.taxable], ...(d.igst ? [['IGST', d.igst]] : [['CGST', d.cgst], ['SGST', d.sgst]]), ...(d.round_off ? [['Round off', d.round_off]] : [])].map(([l, v]) => (
          <View key={l as string} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}>
            <T muted>{l as string}</T><T>{rupees(v as number)}</T>
          </View>
        ))}
        <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T size={17} weight="700">{d.kind === 'invoice' && d.paid > 0 && d.balance > 0 ? 'Balance due' : d.kind === 'invoice' ? (d.state === 'paid' ? 'Total paid' : 'Total due') : 'Total'}</T>
          <T size={26} weight="800" color={d.state === 'paid' ? '#0D7A5F' : colors.brandText}>{rupees(d.kind === 'invoice' && d.paid > 0 && d.balance > 0 ? d.balance : d.total)}</T>
        </View>
        {tax ? <T size={11} muted style={{ textAlign: 'right' }}>Includes GST {rupees(tax)}</T> : null}
      </View>

      {d.payments.length ? (
        <View style={{ marginTop: 14, padding: 14, borderRadius: 16, backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: colors.glassEdge }}>
          <T weight="700" style={{ marginBottom: 6 }}>Payments</T>
          {d.payments.map((x, k) => (
            <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
              <T size={13} muted>{day(x.date)} · {x.method}</T><T size={13} weight="700" color="#0D7A5F">{rupees(x.amount)}</T>
            </View>
          ))}
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: 14, padding: 14, borderRadius: 16, backgroundColor: colors.brandSoft, borderWidth: 1, borderColor: colors.brandChip }}>
        <Icon name="information-circle" size={20} color={colors.brandText} />
        <T size={13} weight="600" style={{ flex: 1 }}>
          {d.kind === 'invoice'
            ? d.state === 'draft' ? 'This invoice is a draft. Issue it to give it a number, then send the link to the customer.' : 'The link lets the customer see, download and print this invoice, and pay online if online payments are on.'
            : 'The link lets the customer see this quotation and accept it. Then tap Make invoice.'}
        </T>
      </View>
      {d.notes ? <T size={13} muted style={{ marginTop: 12 }}>{d.notes}</T> : null}
      <View style={{ height: 20 }} />

      <Modal visible={paying} animationType="slide" transparent onRequestClose={() => setPaying(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={() => setPaying(false)} accessibilityLabel="Close" />
          <View style={{ backgroundColor: colors.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, paddingBottom: insets.bottom + 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}><T size={19} weight="800">Mark paid</T><T size={13} muted>{d.number} · {rupees(d.balance)} to collect</T></View>
              <IconButton icon="close" label="Close" onPress={() => setPaying(false)} />
            </View>
            <Field label="Amount received (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" style={{ fontSize: 22 }} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {Object.entries(data.methods).map(([k, l]) => <Chip key={k} label={l.replace(/ \(.*\)$/, '')} active={method === k} onPress={() => setMethod(k)} />)}
            </View>
            {msg && !msg.ok ? <T color={colors.danger} weight="600" style={{ marginTop: 6 }}>{msg.text}</T> : null}
            <Button title={toPaise(amount) >= d.balance ? 'Save · fully paid' : `Save · ${rupees(Math.max(0, d.balance - toPaise(amount)))} still due`} icon="checkmark-circle"
              busy={busy === 'pay'} disabled={toPaise(amount) <= 0} onPress={pay} style={{ marginTop: 12 }} />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Screen>
  );
}

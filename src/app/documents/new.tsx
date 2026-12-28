import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Button, Chip, ErrorNote, Field, Glass, IconButton, Loading, Screen, Section, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { type DocKind, KIND_LABEL } from '@/lib/documents';
import { rupees, toPaise } from '@/lib/money';
import { useApi } from '@/lib/useApi';

type Options = {
  clients: { id: number; name: string; phone: string | null; email: string | null; gstin: string | null }[];
  products: { id: number; name: string; price: number; tax: number; unit: string | null }[];
  tax_rates: number[]; due_days: { invoice: number; quotation: number };
};
type Line = { description: string; quantity: string; rate: string; tax: number; product_id?: number };
const blank = (tax = 18): Line => ({ description: '', quantity: '1', rate: '', tax });

/** A new quotation, proforma or invoice: customer, items with GST, due date. An invoice can be issued straight away. */
export default function NewDocument() {
  const params = useLocalSearchParams<{ kind?: DocKind; name?: string; phone?: string; item?: string }>();
  const { colors } = useAuth();
  const insets = useSafeAreaInsets();
  const { data: opts, error, reload } = useApi<Options>('/mobile/documents/options');
  const [kind, setKind] = useState<DocKind>(params.kind && ['invoice', 'quotation', 'proforma'].includes(params.kind) ? params.kind : 'invoice');
  const [clientId, setClientId] = useState<number | null>(null);
  const [newClient, setNewClient] = useState({ name: params.name ?? '', phone: params.phone ?? '', email: '', gstin: '' });
  const [findClient, setFindClient] = useState('');
  const [adding, setAdding] = useState(false);
  const [lines, setLines] = useState<Line[]>(() => [{ ...blank(), description: params.item ?? '' }]);
  const [findItem, setFindItem] = useState<number | null>(null);
  const [itemQ, setItemQ] = useState('');
  const [days, setDays] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const setLine = (i: number, l: Partial<Line>) => setLines(lines.map((x, k) => (k === i ? { ...x, ...l } : x)));
  const amount = (l: Line) => Math.round(toPaise(l.rate) * (Number(l.quantity) || 0));
  const taxable = lines.reduce((a, l) => a + amount(l), 0);
  const gst = lines.reduce((a, l) => a + Math.round((amount(l) * l.tax) / 100), 0);
  const client = opts?.clients.find((c) => c.id === clientId);
  const dueDays = days ?? (opts ? (kind === 'invoice' ? opts.due_days.invoice : opts.due_days.quotation) : 15);

  const save = async (issue: boolean) => {
    setBusy(issue ? 'issue' : 'save'); setErr(null);
    try {
      const due = new Date(Date.now() + dueDays * 86_400_000).toISOString().slice(0, 10);
      const r = await api.post<{ id: number }>('/mobile/documents', {
        kind, client_id: clientId, client: clientId ? null : { name: newClient.name.trim(), phone: newClient.phone || null, email: newClient.email || null, gstin: newClient.gstin.trim().toUpperCase() || null },
        due_date: due, notes: notes || null, issue,
        items: lines.filter((l) => l.description.trim() && l.rate).map((l) => ({ description: l.description.trim(), quantity: Number(l.quantity) || 1, rate: toPaise(l.rate), tax: l.tax, product_id: l.product_id ?? null })),
      });
      router.replace({ pathname: '/documents/[id]', params: { id: String(r.id) } });
    } catch (e) {
      setErr(e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : String(e));
    } finally { setBusy(null); }
  };

  if (error && !opts) return <Screen><ErrorNote message={error} onRetry={reload} /></Screen>;
  if (!opts) return <Screen><Loading /></Screen>;
  const ready = (clientId || newClient.name.trim()) && lines.some((l) => l.description.trim() && toPaise(l.rate) > 0);
  const shown = opts.clients.filter((c) => !findClient || `${c.name} ${c.phone ?? ''}`.toLowerCase().includes(findClient.toLowerCase())).slice(0, 6);

  const footer = (
    <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10 + insets.bottom, backgroundColor: colors.glassStrong, borderTopWidth: 1, borderTopColor: colors.glassEdge }}>
      {err ? <T color={colors.danger} weight="600" style={{ marginBottom: 8 }}>{err}</T> : null}
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 8 }}>
        <T muted>Total with GST</T><T size={20} weight="800">{rupees(taxable + gst)}</T>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {kind === 'invoice' ? <Button title="Save draft" kind="ghost" busy={busy === 'save'} disabled={!ready || !!busy} onPress={() => save(false)} style={{ flex: 1 }} /> : null}
        <Button title={kind === 'invoice' ? 'Save and issue' : `Save ${KIND_LABEL[kind].toLowerCase()}`} icon="checkmark" busy={busy === 'issue'} disabled={!ready || !!busy} onPress={() => save(true)} style={{ flex: 1 }} />
      </View>
    </View>
  );

  return (
    <Screen footer={footer}>
      <Stack.Screen options={{ title: `New ${KIND_LABEL[kind].toLowerCase()}` }} />
      <View style={{ flexDirection: 'row', padding: 4, borderRadius: 24, backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: colors.glassEdge }}>
        {(['invoice', 'quotation', 'proforma'] as DocKind[]).map((k) => (
          <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: kind === k }} onPress={() => { setKind(k); setDays(null); }}
            style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 20, backgroundColor: kind === k ? colors.brand : 'transparent' }}>
            <T weight="800" color={kind === k ? '#FFFFFF' : colors.text}>{KIND_LABEL[k]}</T>
          </Pressable>
        ))}
      </View>

      <Section title="Customer">
        <Glass>
          {client ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}><T weight="800">{client.name}</T><T size={12} muted>{[client.phone, client.email, client.gstin].filter(Boolean).join(' · ')}</T></View>
              <Button title="Change" small kind="ghost" onPress={() => setClientId(null)} />
            </View>
          ) : adding ? (
            <>
              <Field label="Name" value={newClient.name} onChangeText={(v) => setNewClient({ ...newClient, name: v })} maxLength={150} />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Field label="Mobile" value={newClient.phone} onChangeText={(v) => setNewClient({ ...newClient, phone: v })} keyboardType="phone-pad" style={{ flex: 1 }} />
                <Field label="GSTIN (optional)" value={newClient.gstin} onChangeText={(v) => setNewClient({ ...newClient, gstin: v })} autoCapitalize="characters" maxLength={15} style={{ flex: 1 }} />
              </View>
              <Field label="Email (optional)" value={newClient.email} onChangeText={(v) => setNewClient({ ...newClient, email: v })} keyboardType="email-address" autoCapitalize="none" />
              {opts.clients.length ? <Button title="Pick an existing customer" small kind="ghost" onPress={() => { setAdding(false); setNewClient({ name: '', phone: '', email: '', gstin: '' }); }} /> : null}
            </>
          ) : (
            <>
              <Field value={findClient} onChangeText={setFindClient} placeholder="Search customers" />
              {shown.map((c) => (
                <Pressable key={c.id} accessibilityRole="button" onPress={() => setClientId(c.id)} style={{ paddingVertical: 9, borderTopWidth: 1, borderTopColor: colors.line }}>
                  <T weight="700">{c.name}</T>{c.phone ? <T size={12} muted>{c.phone}</T> : null}
                </Pressable>
              ))}
              <Button title="New customer" icon="add-circle" small kind="ghost" style={{ marginTop: 8, alignSelf: 'flex-start' }} onPress={() => { setAdding(true); setNewClient({ ...newClient, name: findClient }); }} />
            </>
          )}
        </Glass>
      </Section>

      <Section title="Items">
        {lines.map((l, i) => (
          <Glass key={i}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <T weight="800" style={{ flex: 1 }}>Item {i + 1}</T>
              <Button title="From products" small kind="ghost" icon="pricetags" onPress={() => { setFindItem(findItem === i ? null : i); setItemQ(''); }} />
              {lines.length > 1 ? <IconButton icon="close" label={`Remove item ${i + 1}`} onPress={() => setLines(lines.filter((_, k) => k !== i))} /> : null}
            </View>
            {findItem === i ? (
              <View style={{ marginTop: 8 }}>
                <Field value={itemQ} onChangeText={setItemQ} placeholder="Search products" />
                {opts.products.filter((p) => !itemQ || p.name.toLowerCase().includes(itemQ.toLowerCase())).slice(0, 6).map((p) => (
                  <Pressable key={p.id} accessibilityRole="button" onPress={() => { setLine(i, { description: p.name, rate: String(p.price / 100), tax: opts.tax_rates.includes(p.tax) ? p.tax : 18, product_id: p.id }); setFindItem(null); }}
                    style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9, borderTopWidth: 1, borderTopColor: colors.line }}>
                    <T weight="600" style={{ flex: 1 }}>{p.name}</T><T muted>{rupees(p.price)}</T>
                  </Pressable>
                ))}
              </View>
            ) : null}
            <Field label="Description" value={l.description} onChangeText={(v) => setLine(i, { description: v, product_id: undefined })} placeholder="e.g. Coffee carafe, Website design" maxLength={255} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Field label="Qty" value={l.quantity} onChangeText={(v) => setLine(i, { quantity: v })} keyboardType="decimal-pad" style={{ flex: 1 }} />
              <Field label="Rate (₹, before GST)" value={l.rate} onChangeText={(v) => setLine(i, { rate: v })} keyboardType="decimal-pad" style={{ flex: 2 }} />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
              <T size={13} weight="700" style={{ marginRight: 6 }}>GST</T>
              {opts.tax_rates.map((r) => <Chip key={r} label={`${r}%`} active={l.tax === r} onPress={() => setLine(i, { tax: r })} />)}
            </View>
            {amount(l) ? <T size={12} muted style={{ textAlign: 'right' }}>{rupees(amount(l))} + GST {rupees(Math.round((amount(l) * l.tax) / 100))}</T> : null}
          </Glass>
        ))}
        <Pressable accessibilityRole="button" onPress={() => setLines([...lines, blank(lines[lines.length - 1]?.tax ?? 18)])} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 }}>
          <Icon name="add-circle" size={20} color={colors.brandText} /><T weight="700" color={colors.brandText}>Add another item</T>
        </Pressable>
      </Section>

      <Section title={kind === 'invoice' ? 'Payment due in' : 'Valid for'}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {[0, 7, 15, 30, 45].map((n) => <Chip key={n} label={n === 0 ? 'Today' : `${n} days`} active={dueDays === n} onPress={() => setDays(n)} />)}
        </View>
        <Field label="Note for the customer (optional)" value={notes} onChangeText={setNotes} multiline maxLength={2000} style={{ minHeight: 60, textAlignVertical: 'top' }} />
      </Section>
      <View style={{ height: 20 }} />
    </Screen>
  );
}

import { router } from 'expo-router';
import React, { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Badge, Button, Chip, Empty, ErrorNote, Field, Glass, Loading, Screen, SearchBox, Stat, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { paiseToInput, rupees, shortDate, toPaise } from '@/lib/money';
import type { DueCustomer, DuesSummary } from '@/lib/types';
import { useApi } from '@/lib/useApi';

type Dues = { summary: DuesSummary; customers: DueCustomer[]; auto_whatsapp: boolean; methods: Record<string, string> };

/** Customer dues (pay-later bills): who owes what, take a payment, remind on WhatsApp. */
export default function DuesScreen() {
  const { colors, can } = useAuth();
  const [q, setQ] = useState('');
  const { data, error, loading, reload } = useApi<Dues>('/mobile/dues', q ? { q } : undefined);
  const [open, setOpen] = useState<number | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const take = can('sales.create');

  const fail = (e: unknown) => setMsg({ ok: false, text: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : String(e) });

  const receive = async (saleId: number) => {
    setBusy('p' + saleId); setMsg(null);
    try {
      const r = await api.post<{ message: string }>(`/mobile/dues/${saleId}/payments`, { amount: toPaise(amount), method });
      setMsg({ ok: true, text: r.message }); setOpen(null); reload();
    } catch (e) { fail(e); } finally { setBusy(null); }
  };

  const remind = async (phone: string) => {
    setBusy('r' + phone); setMsg(null);
    try {
      const r = await api.post<{ link: string | null; message: string }>('/mobile/dues/remind', { phone });
      if (r.link) await Linking.openURL(r.link);
      else setMsg({ ok: true, text: r.message });
      reload();
    } catch (e) { fail(e); } finally { setBusy(null); }
  };

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <SearchBox value={q} onChangeText={setQ} placeholder="Name, phone or bill" label="Search dues" />
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data ? (
        <>
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
            <Stat label="Owed to you" value={rupees(data.summary.owed, { decimals: false })} hint={`${data.summary.customers} customer${data.summary.customers === 1 ? '' : 's'}`} />
            <Stat label="Overdue" value={rupees(data.summary.overdue, { decimals: false })} tone={data.summary.overdue ? colors.danger : undefined} hint={`${data.summary.overdue_customers} late`} />
          </View>
          {msg ? <T weight="600" color={msg.ok ? colors.good : colors.danger} style={{ marginBottom: 10 }}>{msg.text}</T> : null}
          {data.customers.length === 0 ? (
            <Empty icon="checkmark-circle-outline" title={q ? 'No dues match' : 'Nobody owes you'}
              text={q ? undefined : 'To give credit, add the customer’s phone on the bill and choose Pay later at payment.'} />
          ) : null}
          {data.customers.map((c) => (
            <Glass key={c.phone}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <T weight="700">{c.name || 'Customer'}</T>
                  <T size={13} muted>{c.phone} · {c.bills} bill{c.bills === 1 ? '' : 's'}{c.oldest_due ? ` · due ${shortDate(c.oldest_due)}` : ''}</T>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <T size={18} weight="800">{rupees(c.owed)}</T>
                  {c.overdue ? <Badge label={`${c.days_overdue}d late`} tone="bad" /> : null}
                </View>
              </View>
              {c.reminded_at ? <T size={12} muted>Reminded {shortDate(c.reminded_at)}</T> : null}
              {c.sales.map((s) => (
                <View key={s.id} style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Pressable style={{ flex: 1 }} accessibilityRole="link" onPress={() => router.push({ pathname: '/sale/[id]', params: { id: String(s.id) } })}>
                      <T size={14}><T size={14} weight="600" color={colors.brandText}>{s.invoice_no}</T> · {shortDate(s.date)} · bill {rupees(s.total)}</T>
                    </Pressable>
                    <T weight="700">{rupees(s.balance)}</T>
                  </View>
                  {s.due_date ? <T size={12} muted>Pay by {shortDate(s.due_date)}</T> : null}
                  {take && open === s.id ? (
                    <View style={{ marginTop: 8 }}>
                      <Field label="Amount received (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                        {Object.entries(data.methods).map(([k, l]) => <Chip key={k} label={l} active={method === k} onPress={() => setMethod(k)} />)}
                      </View>
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                        <Button title="Save payment" small icon="checkmark-circle-outline" busy={busy === 'p' + s.id} disabled={toPaise(amount) <= 0} onPress={() => receive(s.id)} />
                        <Button title="Cancel" small kind="ghost" onPress={() => setOpen(null)} />
                      </View>
                    </View>
                  ) : take ? (
                    <Button title="Take payment" small kind="ghost" icon="payments-outline" style={{ marginTop: 6, alignSelf: 'flex-start' }}
                      onPress={() => { setOpen(s.id); setAmount(paiseToInput(s.balance)); setMethod('cash'); }} />
                  ) : null}
                </View>
              ))}
              {take ? (
                <Button title={data.auto_whatsapp ? 'Send reminder' : 'Remind on WhatsApp'} small icon="logo-whatsapp" style={{ marginTop: 10 }}
                  busy={busy === 'r' + c.phone} onPress={() => remind(c.phone)} />
              ) : null}
            </Glass>
          ))}
        </>
      ) : null}
    </Screen>
  );
}

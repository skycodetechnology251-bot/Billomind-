import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/Icon';
import { Button, Chip, Empty, ErrorNote, Field, Glass, IconButton, Loading, Screen, SearchBox, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { paiseToInput, rupees, shortDate, toPaise } from '@/lib/money';
import type { DueCustomer, DuesSummary } from '@/lib/types';
import { useApi } from '@/lib/useApi';

type Dues = { summary: DuesSummary; customers: DueCustomer[]; auto_whatsapp: boolean; methods: Record<string, string> };
type Bill = DueCustomer['sales'][number];
type Filter = 'all' | 'late' | 'soon';

const RED = '#D93025';
const AMBER = '#E8710A';
const GREEN = '#1E8E3E';
const DAY = 86_400_000;

/** How urgent a customer's dues are: late, due within a week, or later. */
function stateOf(c: DueCustomer): 'late' | 'soon' | 'ok' {
  if (c.overdue) return 'late';
  if (c.oldest_due && new Date(c.oldest_due).getTime() - Date.now() < 7 * DAY) return 'soon';
  return 'ok';
}
const TONE = { late: RED, soon: AMBER, ok: GREEN } as const;
const initials = (n: string | null) => (n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';

/** Customer dues (pay-later bills): who owes what and since when; take a payment, call, or remind on WhatsApp. */
export default function DuesScreen() {
  const { colors, can } = useAuth();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const { data, error, loading, reload } = useApi<Dues>('/mobile/dues', q ? { q } : undefined);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [pay, setPay] = useState<{ bill: Bill; who: string } | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const take = can('sales.create');

  const fail = (e: unknown) => setMsg({ ok: false, text: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : String(e) });
  const openPay = (bill: Bill, who: string) => { setPay({ bill, who }); setAmount(paiseToInput(bill.balance)); setMethod('cash'); setMsg(null); };

  const receive = async () => {
    if (!pay) return;
    setBusy('pay'); setMsg(null);
    try {
      const r = await api.post<{ message: string }>(`/mobile/dues/${pay.bill.id}/payments`, { amount: toPaise(amount), method });
      setMsg({ ok: true, text: r.message }); setPay(null); reload();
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

  const all = data?.customers ?? [];
  const counts = { all: all.length, late: all.filter((c) => stateOf(c) === 'late').length, soon: all.filter((c) => stateOf(c) === 'soon').length };
  const shown = all.filter((c) => filter === 'all' || stateOf(c) === filter);
  const lateShare = data && data.summary.owed > 0 ? data.summary.overdue / data.summary.owed : 0;

  const action = (icon: IconName, label: string, onPress: () => void, tint: string, isBusy = false) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={isBusy}
      style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 14, backgroundColor: `${tint}${colors.dark ? '2E' : '14'}`, opacity: isBusy ? 0.6 : 1 }}>
      <Icon name={icon} size={18} color={tint} />
      <T size={13} weight="700" color={tint}>{isBusy ? '…' : label}</T>
    </Pressable>
  );

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data ? (
        <>
          {/* What customers owe, and how much of it is late. */}
          <LinearGradient colors={['#FF3654', '#FF7A3D']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={{ borderRadius: 24, padding: 18, marginBottom: 14, boxShadow: '0 10px 26px rgba(255,54,84,0.28)' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 46, height: 46, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="wallet" size={24} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <T size={13} weight="600" color="rgba(255,255,255,0.9)">Owed to you</T>
                <T size={28} weight="800" color="#FFFFFF">{rupees(data.summary.owed, { decimals: false })}</T>
              </View>
            </View>
            <View style={{ flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', marginTop: 14, backgroundColor: 'rgba(255,255,255,0.3)', gap: lateShare > 0 && lateShare < 1 ? 2 : 0 }}>
              <View style={{ flex: lateShare, backgroundColor: '#5C0A16' }} />
              <View style={{ flex: 1 - lateShare, backgroundColor: '#FFFFFF' }} />
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
              <T size={13} weight="700" color="#FFFFFF">{data.summary.customers} customer{data.summary.customers === 1 ? '' : 's'}</T>
              <T size={13} color="#FFFFFF">{data.summary.overdue ? `${rupees(data.summary.overdue, { decimals: false })} late · ${data.summary.overdue_customers} customer${data.summary.overdue_customers === 1 ? '' : 's'}` : 'Nothing late'}</T>
            </View>
          </LinearGradient>

          <SearchBox value={q} onChangeText={setQ} placeholder="Name, phone or bill" label="Search dues" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 4, paddingBottom: 6 }}>
            <Chip label={`All (${counts.all})`} active={filter === 'all'} onPress={() => setFilter('all')} />
            <Chip label={`Late (${counts.late})`} active={filter === 'late'} onPress={() => setFilter('late')} />
            <Chip label={`Due this week (${counts.soon})`} active={filter === 'soon'} onPress={() => setFilter('soon')} />
          </ScrollView>
          {msg ? <T weight="600" color={msg.ok ? colors.good : colors.danger} style={{ marginBottom: 10 }}>{msg.text}</T> : null}

          {shown.length === 0 ? (
            <Empty icon="checkmark-circle-outline" title={q || filter !== 'all' ? 'No dues here' : 'Nobody owes you'}
              text={q || filter !== 'all' ? undefined : 'To give credit, add the customer’s phone on the bill and choose Pay later at payment.'} />
          ) : null}

          {shown.map((c) => {
            const st = stateOf(c);
            const tone = TONE[st];
            const isOpen = expanded === c.phone || c.sales.length === 1;
            return (
              <Glass key={c.phone} style={{ borderLeftWidth: 4, borderLeftColor: tone }}>
                <Pressable accessibilityRole="button" accessibilityLabel={`${c.name || 'Customer'}, owes ${rupees(c.owed)}`} onPress={() => setExpanded(expanded === c.phone ? null : c.phone)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: `${tone}1F` }}>
                    <T weight="800" color={tone}>{initials(c.name)}</T>
                  </View>
                  <View style={{ flex: 1 }}>
                    <T weight="700" numberOfLines={1}>{c.name || 'Customer'}</T>
                    <T size={12} muted>{c.phone} · {c.bills} bill{c.bills === 1 ? '' : 's'}</T>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <T size={18} weight="800">{rupees(c.owed, { decimals: false })}</T>
                    <View style={{ marginTop: 3, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: `${tone}1F` }}>
                      <T size={11} weight="700" color={tone}>{st === 'late' ? `${c.days_overdue} day${c.days_overdue === 1 ? '' : 's'} late` : c.oldest_due ? `Due ${shortDate(c.oldest_due)}` : 'No due date'}</T>
                    </View>
                  </View>
                </Pressable>
                {c.reminded_at ? <T size={11} muted style={{ marginTop: 6 }}>Last reminded {shortDate(c.reminded_at)}</T> : null}

                {isOpen ? c.sales.map((s) => {
                  const paidShare = s.total > 0 ? Math.min(1, (s.total - s.balance) / s.total) : 0;
                  return (
                    <View key={s.id} style={{ marginTop: 10, padding: 12, borderRadius: 14, backgroundColor: colors.dark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.7)', borderWidth: 1, borderColor: colors.glassEdge }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Pressable style={{ flex: 1 }} accessibilityRole="link" onPress={() => router.push({ pathname: '/sale/[id]', params: { id: String(s.id) } })}>
                          <T size={14} weight="700" color={colors.brandText}>{s.invoice_no}</T>
                          <T size={12} muted>{shortDate(s.date)} · bill {rupees(s.total)}{s.due_date ? ` · pay by ${shortDate(s.due_date)}` : ''}</T>
                        </Pressable>
                        <T weight="800">{rupees(s.balance)}</T>
                      </View>
                      <View style={{ height: 5, borderRadius: 3, overflow: 'hidden', marginTop: 8, backgroundColor: `${tone}26`, flexDirection: 'row' }}>
                        <View style={{ flex: paidShare, backgroundColor: GREEN }} />
                        <View style={{ flex: 1 - paidShare }} />
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
                        <T size={11} muted>{rupees(s.total - s.balance)} paid</T>
                        {take ? (
                          <Pressable accessibilityRole="button" accessibilityLabel={`Take payment for ${s.invoice_no}`} onPress={() => openPay(s, c.name || c.phone)} hitSlop={8}
                            style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: GREEN }}>
                            <Icon name="payments-outline" size={15} color="#FFFFFF" />
                            <T size={12} weight="700" color="#FFFFFF">Take payment</T>
                          </Pressable>
                        ) : null}
                      </View>
                    </View>
                  );
                }) : (
                  <Pressable accessibilityRole="button" onPress={() => setExpanded(c.phone)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 }}>
                    <T size={13} weight="600" color={colors.brandText}>Show {c.sales.length} bills</T>
                    <Icon name="chevron-down" size={18} color={colors.brandText} />
                  </Pressable>
                )}

                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                  {action('call', 'Call', () => Linking.openURL(`tel:${c.phone}`), '#257de0')}
                  {take ? action('logo-whatsapp', data.auto_whatsapp ? 'Send reminder' : 'WhatsApp', () => remind(c.phone), GREEN, busy === 'r' + c.phone) : null}
                </View>
              </Glass>
            );
          })}
        </>
      ) : null}

      {/* Take a payment: a sheet from the bottom with the amount, quick amounts and how it was paid. */}
      <Modal visible={!!pay} animationType="slide" transparent onRequestClose={() => setPay(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={() => setPay(null)} accessibilityLabel="Close" />
          {pay && data ? (
            <View style={{ backgroundColor: colors.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, paddingBottom: insets.bottom + 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <T size={19} weight="800">Take payment</T>
                  <T size={13} muted>{pay.who} · {pay.bill.invoice_no} · {rupees(pay.bill.balance)} to pay</T>
                </View>
                <IconButton icon="close" label="Close" onPress={() => setPay(null)} />
              </View>
              <Field label="Amount received (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" style={{ fontSize: 22 }} />
              <View style={{ flexDirection: 'row', gap: 4, marginTop: -4 }}>
                <Chip label="Full" active={toPaise(amount) === pay.bill.balance} onPress={() => setAmount(paiseToInput(pay.bill.balance))} />
                <Chip label="Half" active={toPaise(amount) === Math.round(pay.bill.balance / 2)} onPress={() => setAmount(paiseToInput(Math.round(pay.bill.balance / 2)))} />
              </View>
              <T size={13} weight="700" style={{ marginTop: 10, marginBottom: 4 }}>Paid by</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {Object.entries(data.methods).map(([k, l]) => <Chip key={k} label={l} active={method === k} onPress={() => setMethod(k)} />)}
              </View>
              {msg && !msg.ok ? <T color={colors.danger} weight="600" style={{ marginTop: 6 }}>{msg.text}</T> : null}
              <Button title={toPaise(amount) >= pay.bill.balance ? 'Save · bill fully paid' : `Save · ${rupees(Math.max(0, pay.bill.balance - toPaise(amount)))} still due`} icon="checkmark-circle-outline"
                busy={busy === 'pay'} disabled={toPaise(amount) <= 0} onPress={receive} style={{ marginTop: 12, backgroundColor: GREEN, borderColor: GREEN }} />
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </Modal>
    </Screen>
  );
}

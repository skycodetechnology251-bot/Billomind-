import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

import type { IconName } from '@/components/Icon';
import { Icon } from '@/components/Icon';
import { Badge, Button, Chip, Empty, ErrorNote, Field, Glass, Loading, Screen, Section, T, Toggle } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { paiseToInput, rupees, shortDate, toPaise } from '@/lib/money';
import { alertsAllowed, askForAlerts, scheduleReminders } from '@/lib/reminderAlerts';
import type { OwnReminder, ReminderItem, ReminderKind, ReminderSettings } from '@/lib/types';
import { useApi } from '@/lib/useApi';

type Data = { items: ReminderItem[]; own: OwnReminder[]; settings: ReminderSettings; repeats: Record<string, string>; gst_options: Record<string, string> };

const KINDS: Record<ReminderKind, [IconName, string]> = {
  own: ['alarm-outline', 'Your reminder'], follow_up: ['document-text-outline', 'Quotation follow-up'], gst: ['bank', 'GST return'],
  plan: ['premium', 'BilloMind plan'], dues: ['hourglass', 'Customer dues'],
};
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const plusDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const NOTICE: [number, string][] = [[0, 'On the day'], [1, '1 day before'], [3, '3 days before'], [7, 'A week before']];

type Form = { id?: number; title: string; amount: string; due_on: string; repeat: string; notify: number; note: string };
const blank = (): Form => ({ title: '', amount: '', due_on: plusDays(1), repeat: 'none', notify: 1, note: '' });

/** Reminders (owner): own reminders, quotation follow-ups, GST dates, the plan, customer dues; and their settings. */
export default function Reminders() {
  const { colors } = useAuth();
  const { data, error, loading, reload, setData } = useApi<Data>('/mobile/reminders');
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [phone, setPhone] = useState(false);

  useEffect(() => { alertsAllowed().then(setPhone); }, []);
  useEffect(() => { if (data && phone) scheduleReminders(data.items); }, [data, phone]);

  const fail = (e: unknown) => setMsg({ ok: false, text: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : String(e) });
  const run = async (key: string, fn: () => Promise<{ message: string }>) => {
    setBusy(key); setMsg(null);
    try { const r = await fn(); setMsg({ ok: true, text: r.message }); reload(); return true; } catch (e) { fail(e); return false; } finally { setBusy(null); }
  };

  const save = async () => {
    if (!form) return;
    const body = { title: form.title, amount: form.amount ? toPaise(form.amount) : null, due_on: form.due_on, repeat: form.repeat, notify_days_before: form.notify, note: form.note || null };
    if (await run('save', () => form.id ? api.put(`/mobile/reminders/${form.id}`, body) : api.post('/mobile/reminders', body))) setForm(null);
  };

  const setting = async (patch: Partial<ReminderSettings>) => {
    if (!data) return;
    setData({ ...data, settings: { ...data.settings, ...patch } });
    try { await api.put('/mobile/reminders/settings', patch); } catch (e) { fail(e); reload(); }
  };

  const phoneToggle = async (on: boolean) => {
    if (!on) { setPhone(false); await scheduleReminders([]); return; }
    const ok = await askForAlerts();
    setPhone(ok);
    if (!ok) setMsg({ ok: false, text: 'Notifications are off for BilloMind. Turn them on in the phone’s Settings → Apps → BilloMind.' });
  };

  const badge = (i: ReminderItem) => i.kind === 'dues' ? (i.state === 'overdue' ? 'Late' : 'Owed')
    : i.state === 'overdue' ? `${-i.days}d late` : i.state === 'today' ? 'Today' : `In ${i.days}d`;

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {msg ? <T weight="600" color={msg.ok ? colors.good : colors.danger} style={{ marginBottom: 10 }}>{msg.text}</T> : null}
      {data ? (
        <>
          {form ? (
            <Glass strong>
              <T weight="700" style={{ marginBottom: 8 }}>{form.id ? 'Edit reminder' : 'New reminder'}</T>
              <Field label="What" value={form.title} onChangeText={(v) => setForm({ ...form, title: v })} placeholder="Shop rent, pay supplier, EMI…" maxLength={120} />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Field label="On (YYYY-MM-DD)" value={form.due_on} onChangeText={(v) => setForm({ ...form, due_on: v })} style={{ flex: 1 }} maxLength={10}
                  {...(Platform.OS === 'web' ? { type: 'date' } as object : {})} />
                <Field label="Amount (₹)" value={form.amount} onChangeText={(v) => setForm({ ...form, amount: v })} keyboardType="decimal-pad" placeholder="Optional" style={{ flex: 1 }} />
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 4 }}>
                {[['Tomorrow', 1], ['In a week', 7], ['In a month', 30]].map(([l, n]) => <Chip key={l} label={String(l)} active={form.due_on === plusDays(Number(n))} onPress={() => setForm({ ...form, due_on: plusDays(Number(n)) })} />)}
              </View>
              <T size={13} weight="600" style={{ marginTop: 4 }}>Repeat</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {Object.entries(data.repeats).map(([k, l]) => <Chip key={k} label={l} active={form.repeat === k} onPress={() => setForm({ ...form, repeat: k })} />)}
              </View>
              <T size={13} weight="600" style={{ marginTop: 4 }}>Remind me</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {NOTICE.map(([k, l]) => <Chip key={k} label={l} active={form.notify === k} onPress={() => setForm({ ...form, notify: k })} />)}
              </View>
              <Field label="Note" value={form.note} onChangeText={(v) => setForm({ ...form, note: v })} placeholder="Optional" maxLength={500} />
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                <Button title="Save" icon="checkmark-circle-outline" busy={busy === 'save'} disabled={!form.title.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(form.due_on)} onPress={save} />
                <Button title="Cancel" kind="ghost" onPress={() => setForm(null)} />
                {form.id ? <Button title="Remove" kind="ghost" icon="trash-outline" busy={busy === 'del'} onPress={async () => { if (await run('del', () => api.del(`/mobile/reminders/${form.id}`))) setForm(null); }} /> : null}
              </View>
            </Glass>
          ) : (
            <Button title="Add a reminder" icon="add-circle-outline" onPress={() => setForm(blank())} style={{ marginBottom: 12 }} />
          )}

          <Section title="Coming up · 60 days">
            {data.items.length === 0 ? <Empty icon="checkmark-circle-outline" title="Nothing due" text="Your reminders, GST dates and dues show here." /> : null}
            {data.items.map((i) => {
              const own = i.id ? data.own.find((o) => o.id === i.id) : undefined;
              return (
                <Glass key={i.key}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brandSoft }}>
                      <Icon name={KINDS[i.kind][0]} size={22} color={colors.brandText} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <T weight="700">{i.title}</T>
                      <T size={12} muted>{KINDS[i.kind][1]}{i.kind === 'dues' ? '' : ` · ${shortDate(i.date)}`}{i.kind !== 'dues' && i.amount ? ` · ${rupees(i.amount)}` : ''}{i.repeat && i.repeat !== 'none' ? ` · ${data.repeats[i.repeat]?.toLowerCase()}` : ''}</T>
                      {i.note ? <T size={12} muted numberOfLines={2}>{i.note}</T> : null}
                    </View>
                    <Badge label={badge(i)} tone={i.state === 'overdue' ? 'bad' : i.state === 'today' ? 'warn' : i.state === 'soon' ? 'brand' : 'neutral'} />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                    {i.id ? <Button title="Done" small icon="checkmark" busy={busy === 'd' + i.id} onPress={() => run('d' + i.id, () => api.post(`/mobile/reminders/${i.id}/done`))} /> : null}
                    {own ? <Button title="Edit" small kind="ghost" onPress={() => setForm({ id: own.id, title: own.title, amount: own.amount ? paiseToInput(own.amount) : '', due_on: own.due_on, repeat: own.repeat, notify: own.notify_days_before, note: own.note ?? '' })} /> : null}
                    {i.kind === 'dues' ? <Button title="Customer dues" small kind="ghost" onPress={() => router.push('/dues')} /> : null}
                    {i.kind === 'plan' ? <Button title="Plan and billing" small kind="ghost" onPress={() => router.push('/billing')} /> : null}
                  </View>
                </Glass>
              );
            })}
          </Section>

          <Section title="Settings">
            <Glass>
              {Platform.OS !== 'web' ? <Toggle label="Notify on this phone" hint="At 9 in the morning when something is due" value={phone} onChange={phoneToggle} /> : null}
              <Toggle label="Pay later bills (credit)" hint="A customer with a phone number can pay part now, or nothing" value={data.settings.pay_later} onChange={(v) => setting({ pay_later: v })} />
              <T size={13} weight="600" style={{ marginTop: 8 }}>Credit days (when a pay-later bill falls due)</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {[3, 7, 15, 30].map((d) => <Chip key={d} label={`${d} days`} active={data.settings.credit_days === d} onPress={() => setting({ credit_days: d })} />)}
              </View>
              <Toggle label="Remind customers on WhatsApp" hint={`The day before the due date and after it, every ${data.settings.remind_every} days`} value={data.settings.whatsapp_dues} onChange={(v) => setting({ whatsapp_dues: v })} />
              <T size={13} weight="600" style={{ marginTop: 8 }}>GST return dates</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {Object.entries(data.gst_options).map(([k, l]) => <Chip key={k} label={k === 'monthly' ? 'Monthly' : k === 'quarterly' ? 'Quarterly (QRMP)' : 'Off'} active={data.settings.gst === k} onPress={() => setting({ gst: k })} />)}
              </View>
              <T size={11} muted style={{ marginBottom: 8 }}>{data.gst_options[data.settings.gst]}. Check the GST portal: dates are sometimes moved.</T>
              <Toggle label="Morning email" hint="To you, on days when something is due or late" value={data.settings.email} onChange={(v) => setting({ email: v })} />
            </Glass>
          </Section>
          <View style={{ height: 40 }} />
        </>
      ) : null}
    </Screen>
  );
}

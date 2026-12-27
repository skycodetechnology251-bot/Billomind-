import React, { useState } from 'react';
import { View } from 'react-native';

import { Button, Chip, Empty, ErrorNote, Field, Glass, Loading, Screen, Section, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { rupees, toPaise } from '@/lib/money';
import { useApi } from '@/lib/useApi';

type Month = { id: number; name: string; role: string | null; counts: Record<string, number>; basis: string | null; salary: number; payable: number; paid: number; due: number };
type Data = { day: string; statuses: Record<string, string>; month: Month[]; today: { id: number; name: string; status: string | null }[] };

/** Owner: today's attendance, and the month's pay worked out from it. */
export default function Payroll() {
  const { colors } = useAuth();
  const { data, error, reload, setData } = useApi<Data>('/mobile/payroll');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [sal, setSal] = useState<Record<number, string>>({});

  const run = async (key: string, fn: () => Promise<{ message: string }>) => {
    setBusy(key); setMsg(null);
    try { const r = await fn(); setMsg({ ok: true, text: r.message }); reload(); } catch (e) { setMsg({ ok: false, text: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : String(e) }); } finally { setBusy(null); }
  };
  const mark = (id: number, status: string) => {
    if (!data) return;
    setData({ ...data, today: data.today.map((t) => (t.id === id ? { ...t, status } : t)) });
    run('a' + id, () => api.post('/mobile/payroll/attendance', { day: data.day, marks: { [id]: status } }));
  };

  return (
    <Screen onRefresh={reload}>
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {msg ? <T color={msg.ok ? colors.good : colors.danger} weight="600" style={{ marginBottom: 8 }}>{msg.text}</T> : null}
      {data && data.today.length === 0 ? <Empty icon="people-outline" title="No staff yet" text="Add staff in More → Staff and roles." /> : null}
      {data && data.today.length ? (
        <>
          <Section title={`Attendance · ${new Date(data.day).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}`}>
            {data.today.map((t) => (
              <Glass key={t.id}>
                <T weight="700">{t.name}</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>{Object.entries(data.statuses).map(([k, l]) => <Chip key={k} label={l} active={t.status === k} onPress={() => mark(t.id, k)} />)}</View>
              </Glass>
            ))}
          </Section>
          <Section title="Pay this month">
            {data.month.map((m) => (
              <Glass key={m.id}>
                <T weight="700">{m.name}{m.role ? ` · ${m.role}` : ''}</T>
                <T size={13} muted>Present {m.counts.present} · half {m.counts.half} · absent {m.counts.absent} · leave {m.counts.leave}</T>
                <T size={14} style={{ marginTop: 4 }}>Pay {rupees(m.payable)} · paid {rupees(m.paid)}</T>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end', marginTop: 6 }}>
                  <Field label={`Salary a ${m.basis === 'daily' ? 'day' : 'month'} (₹)`} value={sal[m.id] ?? (m.salary ? String(m.salary / 100) : '')} onChangeText={(v) => setSal({ ...sal, [m.id]: v })} keyboardType="decimal-pad" style={{ flex: 1 }} />
                  <Button title="Save" small kind="ghost" busy={busy === 's' + m.id} onPress={() => run('s' + m.id, () => api.post(`/mobile/payroll/${m.id}/salary`, { basis: m.basis ?? 'monthly', amount: toPaise(sal[m.id] ?? '0') }))} style={{ marginBottom: 12 }} />
                </View>
                {m.due > 0 ? <Button title={`Pay ${rupees(m.due)} in cash`} small icon="payments-outline" busy={busy === 'p' + m.id}
                  onPress={() => run('p' + m.id, () => api.post(`/mobile/payroll/${m.id}/pay`, { month: data.day.slice(0, 7), amount: m.due, method: 'cash' }))} /> : null}
              </Glass>
            ))}
          </Section>
        </>
      ) : null}
    </Screen>
  );
}

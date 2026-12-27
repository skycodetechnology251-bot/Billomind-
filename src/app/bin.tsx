import React, { useState } from 'react';

import { Button, Empty, ErrorNote, Glass, Loading, Screen, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { dateTime, rupees } from '@/lib/money';
import { useApi } from '@/lib/useApi';

type Item = { type: 'sale' | 'document'; id: number; what: string; number: string; who: string | null; amount: number; when: string; reason: string | null };

/** Recycle bin: bring back cancelled bills, cancelled invoices and deleted drafts (last 90 days). */
export default function Bin() {
  const { colors } = useAuth();
  const { data, error, reload } = useApi<{ data: Item[]; days: number }>('/mobile/recycle-bin');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const restore = async (i: Item) => {
    setBusy(i.type + i.id); setMsg(null);
    try { const r = await api.post<{ message: string }>(`/mobile/recycle-bin/${i.type}/${i.id}`); setMsg({ ok: true, text: r.message }); reload(); }
    catch (e) { setMsg({ ok: false, text: e instanceof ApiError ? e.message : String(e) }); } finally { setBusy(null); }
  };
  return (
    <Screen onRefresh={reload}>
      {msg ? <T color={msg.ok ? colors.good : colors.danger} weight="600" style={{ marginBottom: 10 }}>{msg.text}</T> : null}
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data && data.data.length === 0 ? <Empty icon="checkmark-circle-outline" title="The recycle bin is empty" text={`Cancelled bills and deleted drafts of the last ${data.days} days show here.`} /> : null}
      {data?.data.map((i) => (
        <Glass key={i.type + i.id}>
          <T weight="700">{i.number} · {rupees(i.amount)}</T>
          <T size={13} muted>{i.what}{i.who ? ` · ${i.who}` : ''} · {dateTime(i.when)}</T>
          {i.reason ? <T size={13}>“{i.reason}”</T> : null}
          <Button title="Bring back" small kind="ghost" icon="refresh-outline" busy={busy === i.type + i.id} onPress={() => restore(i)} style={{ alignSelf: 'flex-start', marginTop: 8 }} />
        </Glass>
      ))}
    </Screen>
  );
}

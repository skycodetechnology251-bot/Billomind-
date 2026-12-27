import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { Button, Chip, ErrorNote, Field, Glass, Loading, Screen, SearchBox, Section, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { rupees } from '@/lib/money';
import type { ProductRow } from '@/lib/types';
import { useApi } from '@/lib/useApi';

type Loc = { id: number; name: string; kind: 'shop' | 'godown'; items: number; value: number };

/** Godowns: places that hold stock, and moving stock between them and the shop. */
export default function Godowns() {
  const { colors } = useAuth();
  const { data, error, reload } = useApi<{ data: Loc[] }>('/mobile/godowns');
  const [q, setQ] = useState('');
  const found = useApi<{ data: ProductRow[] }>(q.length >= 2 ? '/mobile/products' : null, { q });
  const [item, setItem] = useState<ProductRow | null>(null);
  const [from, setFrom] = useState<number | null>(null);
  const [to, setTo] = useState<number | null>(null);
  const [qty, setQty] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const locs = data?.data ?? [];

  const run = async (key: string, fn: () => Promise<{ message: string }>) => {
    setBusy(key); setMsg(null);
    try { const r = await fn(); setMsg({ ok: true, text: r.message }); reload(); return true; }
    catch (e) { setMsg({ ok: false, text: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : String(e) }); return false; } finally { setBusy(null); }
  };

  return (
    <Screen onRefresh={reload}>
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {locs.map((l) => (
        <Glass key={l.id}><T weight="700">{l.name}</T><T size={13} muted>{l.kind === 'godown' ? 'Godown' : 'Shop'} · {l.items} items · {rupees(l.value, { decimals: false })} at cost</T></Glass>
      ))}
      {msg ? <T color={msg.ok ? colors.good : colors.danger} weight="600" style={{ marginBottom: 8 }}>{msg.text}</T> : null}
      {locs.length > 1 ? (
        <Section title="Move stock">
          <Glass>
            {item ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <T weight="700" style={{ flex: 1 }}>{item.name}{item.variant ? ` · ${item.variant}` : ''}</T>
                <Button title="Change" small kind="ghost" onPress={() => setItem(null)} />
              </View>
            ) : (
              <>
                <SearchBox value={q} onChangeText={setQ} placeholder="Find the item" label="Find item" />
                {(found.data?.data ?? []).slice(0, 6).map((p) => <Chip key={p.id} label={p.name + (p.variant ? ` · ${p.variant}` : '')} onPress={() => { setItem(p); setQ(''); }} />)}
              </>
            )}
            <T size={13} weight="600">From</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{locs.map((l) => <Chip key={l.id} label={l.name} active={from === l.id} onPress={() => setFrom(l.id)} />)}</View>
            <T size={13} weight="600">To</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{locs.map((l) => <Chip key={l.id} label={l.name} active={to === l.id} onPress={() => setTo(l.id)} />)}</View>
            <Field label="Quantity" value={qty} onChangeText={setQty} keyboardType="decimal-pad" />
            <Button title="Move stock" icon="checkmark-circle-outline" busy={busy === 'm'} disabled={!item || !from || !to || from === to || !(+qty > 0)}
              onPress={() => run('m', () => api.post('/mobile/godowns/transfer', { product_id: item!.id, from, to, quantity: qty })).then((ok) => ok && setQty(''))} />
          </Glass>
        </Section>
      ) : null}
      <Section title="Add a godown">
        <Glass>
          <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Back store room" maxLength={80} />
          <Button title="Add godown" kind="ghost" busy={busy === 'g'} disabled={!name.trim()} onPress={() => run('g', () => api.post('/mobile/godowns', { name })).then((ok) => ok && setName(''))} />
        </Glass>
      </Section>
      <Button title="See stock" kind="ghost" onPress={() => router.push('/(tabs)/products')} />
    </Screen>
  );
}

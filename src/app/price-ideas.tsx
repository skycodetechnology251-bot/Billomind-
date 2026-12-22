import React, { useState } from 'react';
import { Image, View } from 'react-native';

import { Button, Empty, ErrorNote, Glass, Loading, Screen, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { rupees } from '@/lib/money';
import type { PriceIdea } from '@/lib/types';
import { useApi } from '@/lib/useApi';

export default function PriceIdeas() {
  const { colors } = useAuth();
  const { data, error, loading, reload } = useApi<{ data: PriceIdea[] }>('/mobile/price-ideas');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const act = async (idea: PriceIdea, apply: boolean) => {
    setBusy(idea.id + (apply ? 'a' : 'd'));
    setMsg(null);
    try {
      const r = await api.post<{ message: string }>(`/mobile/price-ideas/${idea.id}/${apply ? 'apply' : 'dismiss'}`);
      setMsg({ ok: true, text: r.message });
      await reload();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <View style={{ height: 90 }} />
      <T muted style={{ marginBottom: 10 }}>When another CrazyShoppe seller changes the price of the same product, BilloMind suggests a price that wins more customers or more profit. Prices include CrazyShoppe{"'"}s commission.</T>
      {msg ? <T weight="600" color={msg.ok ? colors.good : colors.danger} style={{ marginBottom: 10 }}>{msg.text}</T> : null}
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data && data.data.length === 0 ? <Empty icon="sparkles-outline" title="No price ideas now" text="You will see one here, and on the home screen, when a competitor changes price." /> : null}
      {data?.data.map((i) => (
        <Glass key={i.id} strong>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {i.product.image ? <Image source={{ uri: i.product.image }} style={{ width: 56, height: 56, borderRadius: 12 }} /> : null}
            <View style={{ flex: 1 }}>
              <T weight="700">{i.product.name}</T>
              <T size={14}>Customers see {rupees(i.my_price)} →{' '}
                <T weight="800" color={i.kind === 'raise' ? colors.good : colors.warn}>{i.kind === 'raise' ? '▲' : '▼'} {rupees(i.suggested)}</T>
              </T>
              <T size={13} muted style={{ marginTop: 4 }}>{i.text}</T>
            </View>
          </View>
          {i.competitors.length ? (
            <View style={{ marginTop: 10 }}>
              {i.competitors.map((c, k) => (
                <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T size={13} muted>{c.store}{c.in_stock ? '' : ' (out of stock)'}</T><T size={13}>{rupees(Math.round(c.price * 100))}</T>
                </View>
              ))}
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            <Button title="Keep my price" kind="ghost" small style={{ flex: 1 }} busy={busy === i.id + 'd'} onPress={() => act(i, false)} />
            <Button title={`${i.kind === 'raise' ? 'Raise' : 'Lower'} to ${rupees(i.suggested, { decimals: false })}`} small style={{ flex: 1 }} busy={busy === i.id + 'a'} onPress={() => act(i, true)} />
          </View>
        </Glass>
      ))}
    </Screen>
  );
}

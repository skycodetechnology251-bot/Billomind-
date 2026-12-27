import React from 'react';
import { Linking, Platform, Share, View } from 'react-native';

import { Button, ErrorNote, Glass, Loading, Screen, T } from '@/components/ui';
import { useApi } from '@/lib/useApi';

type Data = { card: { name: string; phone: string | null; address: string | null; gstin: string | null; upi: string | null; type: string | null }; designs: { key: string; label: string; url: string }[] };
const COLOURS: Record<string, [string, string]> = { coral: ['#FF3654', '#FFFFFF'], dark: ['#0A1630', '#FFFFFF'], light: ['#FFFFFF', '#1B2540'], gold: ['#2B2118', '#F6E7C1'] };

/** Business card: share a link to the digital card on WhatsApp or anywhere. */
export default function Card() {
  const { data, error, reload } = useApi<Data>('/mobile/business-card');
  const share = async (url: string, name: string) => {
    if (Platform.OS === 'web') { await Linking.openURL('https://wa.me/?text=' + encodeURIComponent(name + ' — ' + url)); return; }
    await Share.share({ message: `${name} — ${url}` });
  };
  return (
    <Screen onRefresh={reload}>
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data?.designs.map((d) => (
        <Glass key={d.key}>
          <View style={{ backgroundColor: COLOURS[d.key]?.[0], borderRadius: 14, padding: 16, borderWidth: d.key === 'light' ? 1 : 0, borderColor: '#F1DDCD' }}>
            <T size={18} weight="800" color={COLOURS[d.key]?.[1]}>{data.card.name}</T>
            {data.card.type ? <T size={12} color={COLOURS[d.key]?.[1]}>{data.card.type}</T> : null}
            {data.card.phone ? <T size={13} color={COLOURS[d.key]?.[1]} style={{ marginTop: 10 }}>📞 {data.card.phone}</T> : null}
            {data.card.gstin ? <T size={12} color={COLOURS[d.key]?.[1]}>GSTIN {data.card.gstin}</T> : null}
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <Button title={`Share ${d.label}`} small icon="share-outline" onPress={() => share(d.url, data.card.name)} />
            <Button title="Open" small kind="ghost" onPress={() => Linking.openURL(d.url)} />
          </View>
        </Glass>
      ))}
      <T size={12} muted>The card shows your UPI QR when a UPI ID is set (website → Invoice design or Bank accounts).</T>
    </Screen>
  );
}

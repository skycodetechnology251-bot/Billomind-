import Constants from 'expo-constants';
import React from 'react';
import { Linking, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { LogoMark, Wordmark } from '@/components/Logo';
import { ErrorNote, Glass, Loading, Row, Screen, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/useApi';

type About = { name: string; text: string; email: string | null; phone: string | null; address: string | null; website: string; version: string };

/** About us: the text and contact details the BilloMind administrator sets (Admin → Platform settings). */
export default function AboutScreen() {
  const { colors } = useAuth();
  const { data, error, reload } = useApi<About>('/about');
  return (
    <Screen>
      <View style={{ alignItems: 'center', marginVertical: 16 }}>
        <LogoMark size={84} />
        <View style={{ marginTop: 12 }}><Wordmark size={28} /></View>
        <T muted size={13} style={{ marginTop: 4 }}>App {Constants.expoConfig?.version}{data ? ` · website ${data.version}` : ''}</T>
      </View>
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data ? (
        <>
          <Glass>
            {data.text.split(/\n\s*\n/).map((p, i) => <T key={i} size={15} style={{ marginBottom: 10, lineHeight: 22 }}>{p.trim()}</T>)}
          </Glass>
          <Glass padded={false} style={{ paddingHorizontal: 14 }}>
            {data.email ? <Row icon="mail-outline" title={data.email} subtitle="Email us" onPress={() => Linking.openURL('mailto:' + data.email)} /> : null}
            {data.phone ? <Row icon="call-outline" title={data.phone} subtitle="Call us" onPress={() => Linking.openURL('tel:' + data.phone!.replace(/[^0-9+]/g, ''))} /> : null}
            <Row icon="storefront-outline" title={data.website.replace(/^https?:\/\//, '')} subtitle="Website" onPress={() => Linking.openURL(data.website)} />
            {data.address ? (
              <View style={{ flexDirection: 'row', gap: 12, paddingVertical: 12 }}>
                <Icon name="home-outline" size={18} color={colors.brandText} />
                <T size={14} style={{ flex: 1 }}>{data.address}</T>
              </View>
            ) : null}
          </Glass>
        </>
      ) : null}
    </Screen>
  );
}

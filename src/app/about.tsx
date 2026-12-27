import Constants from 'expo-constants';
import { router } from 'expo-router';
import React from 'react';
import { Linking, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { LogoMark, Wordmark } from '@/components/Logo';
import { Glass, Row, Screen, T } from '@/components/ui';
import { SERVER } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/useApi';

const FALLBACK = 'BilloMind is GST billing, stock and payments software made in India for shops, cafés, restaurants, pharmacies, hardware stores, garment stores, IT businesses and online sellers.\n\nMake GST bills in seconds, keep stock right in every branch, give credit and get paid back on time, and let your staff work on their own phones.\n\nFor personal use, track your money and share grocery lists with your family.';

type About = { name: string; text: string; email: string | null; phone: string | null; address: string | null; website: string; version: string };

/** About us: the text and contact details the BilloMind administrator sets (Admin → Platform settings). */
export default function AboutScreen() {
  const { colors } = useAuth();
  const live = useApi<About>('/about');
  // Shown at once and when the website cannot be reached; replaced by the administrator's text when it loads.
  const data: About = live.data ?? { name: 'BilloMind', text: FALLBACK, email: null, phone: null, address: null, website: SERVER, version: '' };
  return (
    <Screen onRefresh={live.reload}>
      <View style={{ alignItems: 'center', marginVertical: 16 }}>
        <LogoMark size={84} />
        <View style={{ marginTop: 12 }}><Wordmark size={28} /></View>
        <T muted size={13} style={{ marginTop: 4 }}>App {Constants.expoConfig?.version}{data.version ? ` · website ${data.version}` : ''}</T>
      </View>
      {(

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
          <Glass padded={false} style={{ paddingHorizontal: 14 }}>
            <Row icon="shield-checkmark-outline" title="Privacy policy" onPress={() => router.push({ pathname: '/web', params: { path: '/privacy', title: 'Privacy policy', public: '1' } })} />
            <Row icon="document-text-outline" title="Terms and conditions" onPress={() => router.push({ pathname: '/web', params: { path: '/terms', title: 'Terms and conditions', public: '1' } })} />
            <Row icon="payments" title="Refund policy" onPress={() => router.push({ pathname: '/web', params: { path: '/refund-policy', title: 'Refund policy', public: '1' } })} />
            <Row icon="mail-outline" title="Contact us" onPress={() => router.push({ pathname: '/web', params: { path: '/contact', title: 'Contact us', public: '1' } })} />
          </Glass>
        </>
      )}
    </Screen>
  );
}

import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Image, Linking, Platform, Pressable, ScrollView, Share, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { Qr } from '@/components/Qr';
import { Button, ErrorNote, Glass, Loading, Screen, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/useApi';

type CardData = { name: string; phone: string | null; email: string | null; address: string | null; gstin: string | null; upi: string | null; type: string | null; logo: string | null; initials: string };
type Design = { key: string; label: string; url: string; colours: [string, string, string, string] };
type Data = { card: CardData; designs: Design[] };

/** The card itself, drawn like the website's: gradient, soft circles, logo or initials, contact lines and the UPI QR. */
function CardFace({ card, colours, light }: { card: CardData; colours: Design['colours']; light: boolean }) {
  const [from, to, ink, accent] = colours;
  const line = (icon: IconName, text: string, bold = false) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Icon name={icon} size={13} color={accent} />
      <T size={bold ? 13 : 11.5} weight={bold ? '700' : '400'} color={ink} numberOfLines={1} style={{ flexShrink: 1 }}>{text}</T>
    </View>
  );
  return (
    <LinearGradient colors={[from, to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
      style={{ borderRadius: 20, padding: 16, aspectRatio: 1.75, overflow: 'hidden', flexDirection: 'row', gap: 12, borderWidth: light ? 1 : 0, borderColor: '#F1DDCD', boxShadow: '0 12px 28px rgba(0,0,0,0.18)' }}>
      <View pointerEvents="none" style={{ position: 'absolute', right: -50, top: -60, width: 170, height: 170, borderRadius: 85, backgroundColor: light ? 'rgba(255,54,84,0.07)' : 'rgba(255,255,255,0.10)' }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: -30, bottom: -80, width: 160, height: 160, borderRadius: 80, backgroundColor: light ? 'rgba(255,122,61,0.08)' : 'rgba(0,0,0,0.10)' }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: 18, right: 18, bottom: 0, height: 4, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: accent }} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          {card.logo ? <Image source={{ uri: card.logo }} style={{ width: 40, height: 40, borderRadius: 11, backgroundColor: '#FFFFFF' }} resizeMode="contain" />
            : <View style={{ width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: light ? '#FF3654' : 'rgba(255,255,255,0.18)', borderWidth: light ? 0 : 1, borderColor: 'rgba(255,255,255,0.35)' }}>
                <T weight="800" color={light ? '#FFFFFF' : ink}>{card.initials}</T>
              </View>}
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={16} weight="800" color={ink} numberOfLines={2}>{card.name}</T>
            {card.type ? <T size={9.5} weight="700" color={accent} style={{ letterSpacing: 0.6, textTransform: 'uppercase' }} numberOfLines={1}>{card.type}</T> : null}
          </View>
        </View>
        <View style={{ marginTop: 'auto', gap: 2, paddingBottom: 4 }}>
          {card.phone ? line('call', card.phone, true) : null}
          {card.email ? line('mail-outline', card.email) : null}
          {card.address ? line('location-outline', card.address) : null}
          {card.gstin ? <T size={9.5} weight="700" color={ink} style={{ opacity: 0.85, letterSpacing: 0.4 }}>GSTIN {card.gstin}</T> : null}
        </View>
      </View>
      {card.upi ? (
        <View style={{ alignItems: 'center', justifyContent: 'center', gap: 4 }}>
          <View style={{ backgroundColor: '#FFFFFF', padding: 5, borderRadius: 12 }}><Qr value={`upi://pay?pa=${encodeURIComponent(card.upi)}&pn=${encodeURIComponent(card.name)}&cu=INR`} size={78} /></View>
          <T size={8.5} weight="700" color={ink} style={{ letterSpacing: 0.4, textTransform: 'uppercase' }}>Scan to pay</T>
        </View>
      ) : null}
    </LinearGradient>
  );
}

/** Business card: pick a design, see it big, and share its link (customers can call, WhatsApp, save the contact and pay). */
export default function Card() {
  const { colors } = useAuth();
  const { data, error, reload } = useApi<Data>('/mobile/business-card');
  const [pick, setPick] = useState(0);
  const share = async (url: string, name: string) => {
    if (Platform.OS === 'web') { await Linking.openURL('https://wa.me/?text=' + encodeURIComponent(name + ' — ' + url)); return; }
    await Share.share({ message: `${name} — ${url}` });
  };
  const d = data?.designs[pick];
  return (
    <Screen onRefresh={reload}>
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data && d ? (
        <>
          <CardFace card={data.card} colours={d.colours} light={d.key === 'light'} />
          <T size={12} muted style={{ textAlign: 'center', marginTop: 10, marginBottom: 12 }}>
            Customers who open the link can call you, WhatsApp you, get directions, save your contact and pay by UPI.
          </T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
            {data.designs.map((x, i) => (
              <Pressable key={x.key} accessibilityRole="radio" accessibilityState={{ checked: i === pick }} accessibilityLabel={x.label} onPress={() => setPick(i)} style={{ alignItems: 'center', gap: 6 }}>
                <LinearGradient colors={[x.colours[0], x.colours[1]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  style={{ width: 74, height: 44, borderRadius: 10, borderWidth: i === pick ? 3 : 1, borderColor: i === pick ? colors.brandText : x.key === 'light' ? '#F1DDCD' : 'transparent', alignItems: 'flex-start', justifyContent: 'flex-end', padding: 6 }}>
                  <View style={{ width: 26, height: 3, borderRadius: 2, backgroundColor: x.colours[3] }} />
                </LinearGradient>
                <T size={12} weight={i === pick ? '800' : '500'}>{x.label}</T>
              </Pressable>
            ))}
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            <Button title="Share card" icon="share-outline" onPress={() => share(d.url, data.card.name)} style={{ flex: 1 }} />
            <Button title="Open" kind="ghost" icon="open" onPress={() => Linking.openURL(d.url)} />
          </View>
          {!data.card.phone || !data.card.upi ? (
            <Glass style={{ marginTop: 16, borderColor: '#F2A600' }}>
              <T weight="700">Make it complete</T>
              <T size={13} muted style={{ marginTop: 4 }}>Your card has no {[!data.card.phone && 'phone number', !data.card.upi && 'UPI ID for the pay QR', !data.card.logo && 'logo'].filter(Boolean).join(', ')} yet.</T>
              <Button title="Add them in Business settings" small kind="ghost" icon="settings" style={{ marginTop: 8, alignSelf: 'flex-start' }} onPress={() => router.push({ pathname: '/web', params: { path: '/settings', title: 'Business settings' } })} />
            </Glass>
          ) : null}
          <Glass style={{ marginTop: 16 }}>
            <T weight="700">What is on the card</T>
            <T size={13} muted style={{ marginTop: 4 }}>Your business name, logo, phone, email, address and GSTIN from Business settings, and the UPI QR from your UPI ID (Invoice design or Bank accounts). Change them on the website and the card updates by itself.</T>
          </Glass>
        </>
      ) : null}
    </Screen>
  );
}

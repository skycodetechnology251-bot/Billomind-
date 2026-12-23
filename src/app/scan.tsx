import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Glass, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import { rupees } from '@/lib/money';
import { scanBus } from '@/lib/scanBus';
import type { ProductRow } from '@/lib/types';

/**
 * Barcode / QR scanner. mode=bill: each scan adds the item to the bill (keeps scanning).
 * mode=field: returns the code to the screen that opened it.
 * mode=add: adding a product: one already in BilloMind opens; a new code opens the add form with it filled in.
 */
export default function Scan() {
  const { mode = 'bill' } = useLocalSearchParams<{ mode?: string }>();
  const [perm, request] = useCameraPermissions();
  const { colors } = useAuth();
  const cart = useCart();
  const insets = useSafeAreaInsets();
  const [last, setLast] = useState<{ ok: boolean; text: string } | null>(null);
  const [torch, setTorch] = useState(false);
  const busy = useRef(false);
  const recent = useRef<{ code: string; at: number }>({ code: '', at: 0 });

  const onScan = async ({ data }: { data: string }) => {
    const now = Date.now();
    // The camera reports the same code many times a second: one add per code per 1.5 s.
    if (busy.current || (recent.current.code === data && now - recent.current.at < 1500)) return;
    recent.current = { code: data, at: now };
    if (mode === 'field') {
      scanBus.emit(cleanBarcode(data));
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
      return;
    }
    busy.current = true;
    if (mode === 'add') {
      const code = cleanBarcode(data);
      try {
        const r = await api.get<{ data: ProductRow }>('/mobile/products/lookup', { code: data });
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        router.replace({ pathname: '/product/[id]', params: { id: String(r.data.id), note: `Already in BilloMind with barcode ${code}.` } });
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) {
          if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          router.replace({ pathname: '/product/edit', params: { barcode: code } });
        } else {
          setLast({ ok: false, text: String((e as Error).message) });
          busy.current = false;
        }
      }
      return;
    }
    try {
      const r = await api.get<{ data: ProductRow }>('/mobile/products/lookup', { code: data });
      cart.add(r.data);
      setLast({ ok: true, text: `${r.data.name}${r.data.variant ? ' · ' + r.data.variant : ''} — ${rupees(r.data.price)}` });
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setLast({ ok: false, text: e instanceof ApiError && e.status === 404 ? `No product with code ${data}` : String((e as Error).message) });
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      busy.current = false;
    }
  };

  if (!perm) return <View style={{ flex: 1, backgroundColor: '#000' }} />;
  if (!perm.granted) {
    return (
      <View style={{ flex: 1, backgroundColor: '#000', justifyContent: 'center', padding: 24 }}>
        <Glass strong>
          <T weight="700" size={18}>Camera needed to scan</T>
          <T muted style={{ marginVertical: 10 }}>BilloMind uses the camera only while this screen is open, to read barcodes and QR labels.</T>
          <Button title="Allow camera" onPress={request} icon="camera-outline" />
          <Button title="Cancel" kind="ghost" onPress={() => router.back()} style={{ marginTop: 10 }} />
        </Glass>
      </View>
    );
  }

  const count = cart.lines.reduce((s, l) => s + (parseFloat(l.quantity) || 0), 0);
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} onBarcodeScanned={onScan}
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'qr'] }} />
      <View style={[st.frame, { borderColor: colors.accent }]} pointerEvents="none" />
      <View style={{ position: 'absolute', top: insets.top + 10, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
        <Pressable onPress={() => router.back()} style={st.round} accessibilityLabel="Close scanner"><Ionicons name="close" size={26} color="#fff" /></Pressable>
        <Pressable onPress={() => setTorch(!torch)} style={st.round} accessibilityLabel="Torch"><Ionicons name={torch ? 'flash' : 'flash-outline'} size={24} color="#fff" /></Pressable>
      </View>
      <View style={{ position: 'absolute', bottom: insets.bottom + 20, left: 16, right: 16 }}>
        <Glass strong>
          <T weight="600" color={last ? (last.ok ? colors.good : colors.danger) : undefined}>
            {last ? last.text : mode === 'field' ? 'Point at the barcode on the product' : mode === 'add' ? 'Scan the barcode on the product you are adding' : 'Point at a barcode or CrazyShoppe QR label'}
          </T>
          {mode === 'bill' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 10 }}>
              <T style={{ flex: 1 }} muted>{count} item(s) in the bill</T>
              <Button title="Done" small onPress={() => router.back()} />
            </View>
          ) : null}
        </Glass>
      </View>
    </View>
  );
}

/** Barcodes keep letters, digits and dashes (what BilloMind stores), at most 64. */
function cleanBarcode(code: string): string {
  return code.trim().replace(/[^A-Za-z0-9\-]/g, '').slice(0, 64);
}

const st = StyleSheet.create({
  frame: { position: 'absolute', top: '28%', left: '12%', right: '12%', height: '24%', borderWidth: 3, borderRadius: 18 },
  round: { width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
});

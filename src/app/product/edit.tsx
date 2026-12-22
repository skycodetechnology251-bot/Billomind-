import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Image, Platform, Pressable, Switch, View } from 'react-native';

import { Button, Chip, Field, Glass, Loading, Screen, T } from '@/components/ui';
import { api, ApiError, photoPart } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { paiseToInput } from '@/lib/money';
import { scanBus } from '@/lib/scanBus';
import type { ProductDetail } from '@/lib/types';

type Form = {
  name: string; sku: string; barcode: string; category_id: number | null; unit: string; sale_price: string; mrp: string; cost_price: string;
  tax_rate_id: number | null; price_includes_tax: boolean; hsn_sac: string; track_stock: boolean; opening_stock: string; reorder_level: string;
  description: string; is_active: boolean;
};

export default function EditProduct() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { boot, colors } = useAuth();
  const editing = !!id;
  const [f, setF] = useState<Form>({
    name: '', sku: '', barcode: '', category_id: null, unit: 'pcs', sale_price: '', mrp: '', cost_price: '',
    tax_rate_id: boot?.tax_rates.find((t) => t.rate === 18)?.id ?? boot?.tax_rates[0]?.id ?? null, price_includes_tax: true, hsn_sac: '',
    track_stock: true, opening_stock: '', reorder_level: '5', description: '', is_active: true,
  });
  const [photo, setPhoto] = useState<string | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [loading, setLoading] = useState(editing);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiError | null>(null);
  const set = (patch: Partial<Form>) => setF((x) => ({ ...x, ...patch }));

  useEffect(() => {
    if (!editing) return;
    api.get<{ data: ProductDetail }>(`/mobile/products/${id}`).then(({ data: p }) => {
      setF({
        name: p.name, sku: p.sku, barcode: p.barcode ?? '', category_id: p.category_id, unit: p.unit, sale_price: paiseToInput(p.price),
        mrp: paiseToInput(p.mrp), cost_price: paiseToInput(p.cost_price), tax_rate_id: p.tax_rate_id, price_includes_tax: p.price_includes_tax,
        hsn_sac: p.hsn_sac ?? '', track_stock: p.track_stock, opening_stock: '', reorder_level: p.reorder_level, description: p.description ?? '', is_active: p.active,
      });
      setCurrent(p.image);
    }).finally(() => setLoading(false));
  }, [editing, id]);

  useEffect(() => scanBus.listen((code) => set({ barcode: code.replace(/[^A-Za-z0-9\-]/g, '').slice(0, 64) })), []);

  const pick = async (camera: boolean) => {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 };
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return;
    }
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!r.canceled && r.assets[0]) setPhoto(r.assets[0].uri);
  };

  const save = async () => {
    setBusy(true);
    setErr(null);
    const fields: Record<string, string> = {
      name: f.name.trim(), sku: f.sku.trim(), barcode: f.barcode.trim(), unit: f.unit, sale_price: f.sale_price || '0', mrp: f.mrp, cost_price: f.cost_price,
      hsn_sac: f.hsn_sac.trim(), reorder_level: f.reorder_level || '0', description: f.description,
      price_includes_tax: f.price_includes_tax ? '1' : '0', track_stock: f.track_stock ? '1' : '0', is_active: f.is_active ? '1' : '0',
      ...(f.category_id ? { category_id: String(f.category_id) } : {}), ...(f.tax_rate_id ? { tax_rate_id: String(f.tax_rate_id) } : {}),
      ...(!editing && f.opening_stock ? { opening_stock: f.opening_stock } : {}),
    };
    try {
      let body: FormData | Record<string, string> = fields;
      if (photo) {
        const fd = new FormData();
        Object.entries(fields).forEach(([k, v]) => fd.append(k, v));
        if (Platform.OS === 'web') {
          const blob = await (await fetch(photo)).blob();
          fd.append('image', blob, 'photo.jpg');
        } else {
          fd.append('image', photoPart(photo) as unknown as Blob);
        }
        body = fd;
      }
      const r = await api.post<{ data: ProductDetail }>(editing ? `/mobile/products/${id}` : '/mobile/products', body);
      router.replace({ pathname: '/product/[id]', params: { id: r.data.id } });
    } catch (e) {
      setErr(e instanceof ApiError ? e : new ApiError(String(e), 0));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Screen><View style={{ height: 70 }} /><Loading /></Screen>;
  const shown = photo ?? current;

  return (
    <Screen>
      <Stack.Screen options={{ title: editing ? 'Edit product' : 'New product' }} />
      <View style={{ height: 60 }} />
      <Glass>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          {shown ? <Image source={{ uri: shown }} style={{ width: 84, height: 84, borderRadius: 16 }} />
            : <View style={{ width: 84, height: 84, borderRadius: 16, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="image-outline" size={30} color={colors.brand} /></View>}
          <View style={{ flex: 1, gap: 8 }}>
            <Button title="Take photo" icon="camera-outline" small kind="ghost" onPress={() => pick(true)} />
            <Button title="From gallery" icon="images-outline" small kind="ghost" onPress={() => pick(false)} />
          </View>
        </View>
        <T size={12} muted style={{ marginTop: 8 }}>The main photo is also the one customers see first on CrazyShoppe.</T>
      </Glass>

      <Glass>
        <Field label="Name" value={f.name} onChangeText={(v) => set({ name: v })} error={err?.field('name')} placeholder="e.g. Cotton Kurta Blue" />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><Field label="Selling price (₹)" value={f.sale_price} onChangeText={(v) => set({ sale_price: v })} keyboardType="decimal-pad" error={err?.field('sale_price')} /></View>
          <View style={{ flex: 1 }}><Field label="MRP (₹)" value={f.mrp} onChangeText={(v) => set({ mrp: v })} keyboardType="decimal-pad" error={err?.field('mrp')} /></View>
        </View>
        <Field label="Cost price (₹)" value={f.cost_price} onChangeText={(v) => set({ cost_price: v })} keyboardType="decimal-pad" hint="For profit in reports. Customers never see it." error={err?.field('cost_price')} />
        <T size={13} weight="600" style={{ marginBottom: 6 }}>GST</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {boot?.tax_rates.map((t) => <Chip key={t.id} label={t.name} active={f.tax_rate_id === t.id} onPress={() => set({ tax_rate_id: t.id })} />)}
        </View>
        <Toggle label="Price includes GST" value={f.price_includes_tax} onChange={(v) => set({ price_includes_tax: v })} />
        <Field label="HSN / SAC" value={f.hsn_sac} onChangeText={(v) => set({ hsn_sac: v.replace(/\D/g, '') })} keyboardType="number-pad" maxLength={8} error={err?.field('hsn_sac')} />
      </Glass>

      <Glass>
        <T size={13} weight="600" style={{ marginBottom: 6 }}>Category</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          <Chip label="None" active={!f.category_id} onPress={() => set({ category_id: null })} />
          {boot?.categories.map((c) => <Chip key={c.id} label={c.name} active={f.category_id === c.id} onPress={() => set({ category_id: c.id })} />)}
        </View>
        <T size={13} weight="600" style={{ marginBottom: 6 }}>Unit</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {Object.entries(boot?.units ?? {}).map(([k, label]) => <Chip key={k} label={label} active={f.unit === k} onPress={() => set({ unit: k })} />)}
        </View>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}><Field label="Barcode" value={f.barcode} onChangeText={(v) => set({ barcode: v })} autoCapitalize="characters" placeholder="Blank: made for you" error={err?.field('barcode')} /></View>
          <Pressable onPress={() => router.push({ pathname: '/scan', params: { mode: 'field' } })} accessibilityLabel="Scan barcode"
            style={{ marginBottom: 12, width: 48, height: 48, borderRadius: 12, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="barcode-outline" size={24} color="#fff" />
          </Pressable>
        </View>
        <Field label="SKU" value={f.sku} onChangeText={(v) => set({ sku: v.toUpperCase() })} autoCapitalize="characters" placeholder="Blank: made from the name" error={err?.field('sku')} />
      </Glass>

      <Glass>
        <Toggle label="Track stock" value={f.track_stock} onChange={(v) => set({ track_stock: v })} />
        {f.track_stock ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {!editing ? <View style={{ flex: 1 }}><Field label="Opening stock" value={f.opening_stock} onChangeText={(v) => set({ opening_stock: v })} keyboardType="decimal-pad" /></View> : null}
            <View style={{ flex: 1 }}><Field label="Warn when below" value={f.reorder_level} onChangeText={(v) => set({ reorder_level: v })} keyboardType="decimal-pad" /></View>
          </View>
        ) : null}
        <Toggle label="On sale (shown in billing)" value={f.is_active} onChange={(v) => set({ is_active: v })} />
        <Field label="Description" value={f.description} onChangeText={(v) => set({ description: v })} multiline style={{ minHeight: 80, textAlignVertical: 'top' }} />
      </Glass>

      {err && Object.keys(err.errors).length === 0 ? <T color={colors.danger} weight="600" style={{ marginBottom: 10 }}>{err.message}</T> : null}
      {err && Object.keys(err.errors).length > 0 ? <T color={colors.danger} style={{ marginBottom: 10 }}>Please fix the marked fields.</T> : null}
      <Button title={editing ? 'Save changes' : 'Add product'} icon="checkmark" onPress={save} busy={busy} disabled={!f.name || !f.sale_price} />
    </Screen>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const { colors } = useAuth();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
      <T>{label}</T>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.brand }} accessibilityLabel={label} />
    </View>
  );
}

import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Image, Platform, Pressable, Switch, View } from 'react-native';

import { Button, Chip, Field, Glass, Loading, Screen, Section, T } from '@/components/ui';
import { api, ApiError, photoPart } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { paiseToInput } from '@/lib/money';
import { KINDS, kindOf, kindsFor, type Kind } from '@/lib/productKinds';
import { scanBus } from '@/lib/scanBus';
import type { Bootstrap, ProductDetail } from '@/lib/types';

type Form = {
  name: string; sku: string; barcode: string; category_id: number | null; unit: string; sale_price: string; mrp: string; cost_price: string;
  tax_rate_id: number | null; price_includes_tax: boolean; hsn_sac: string; track_stock: boolean; opening_stock: string; reorder_level: string;
  description: string; is_active: boolean;
  sizes: string[]; size_stock: Record<string, string>; color: string; fabric: string; pattern: string;
  online_publish: boolean; online_category_id: number | null;
};

/** Empty form with the defaults for this kind of item. */
function blank(k: Kind, boot: Bootstrap | null): Form {
  const s = KINDS[k];
  return {
    name: '', sku: '', barcode: '', category_id: null, unit: s.units[0], sale_price: '', mrp: '', cost_price: '',
    tax_rate_id: boot?.tax_rates.find((t) => t.rate === s.gst)?.id ?? boot?.tax_rates[0]?.id ?? null, price_includes_tax: true, hsn_sac: '',
    track_stock: s.trackStock, opening_stock: '', reorder_level: s.trackStock ? '5' : '0', description: '', is_active: true,
    sizes: [], size_stock: {}, color: '', fabric: '', pattern: '',
    online_publish: false, online_category_id: boot?.product_form?.default_website_category ?? null,
  };
}

/** Add or edit a product; the fields follow the kind of business (clothing, café, grocery, medicine, services…). */
export default function EditProduct() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { boot, colors, can } = useAuth();
  const editing = !!id;
  const kinds = useMemo(() => kindsFor(boot?.business.types ?? []), [boot]);
  const [kind, setKind] = useState<Kind>(kinds[0]);
  const spec = KINDS[kind];
  const pf = boot?.product_form;
  const rateId = (r: number) => boot?.tax_rates.find((t) => t.rate === r)?.id ?? null;

  const [f, setF] = useState<Form>(() => blank(kinds[0], boot));
  const [photo, setPhoto] = useState<string | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [loading, setLoading] = useState(editing);
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const [err, setErr] = useState<ApiError | null>(null);
  const set = (patch: Partial<Form>) => setF((x) => ({ ...x, ...patch }));

  // Changing the kind of a new item resets the defaults that depend on it (GST, unit, stock).
  const pickKind = (k: Kind) => {
    setKind(k);
    const s = KINDS[k];
    set({ unit: s.units.includes(f.unit) ? f.unit : s.units[0], tax_rate_id: rateId(s.gst) ?? f.tax_rate_id, track_stock: s.trackStock,
      reorder_level: s.trackStock ? (f.reorder_level === '0' ? '5' : f.reorder_level) : '0', sizes: s.sizes ? f.sizes : [] });
  };

  useEffect(() => {
    if (!editing) return;
    api.get<{ data: ProductDetail }>(`/mobile/products/${id}`).then(({ data: p }) => {
      setKind(kindOf(p, kinds));
      setF({
        name: p.name, sku: p.sku, barcode: p.barcode ?? '', category_id: p.category_id, unit: p.unit, sale_price: paiseToInput(p.price),
        mrp: paiseToInput(p.mrp), cost_price: paiseToInput(p.cost_price), tax_rate_id: p.tax_rate_id, price_includes_tax: p.price_includes_tax,
        hsn_sac: p.hsn_sac ?? '', track_stock: p.track_stock, opening_stock: '', reorder_level: p.reorder_level, description: p.description ?? '', is_active: p.active,
        sizes: p.size ? [p.size] : [], size_stock: {}, color: p.color ?? '', fabric: p.fabric ?? '', pattern: p.pattern ?? '',
        online_publish: false, online_category_id: pf?.default_website_category ?? null,
      });
      setCurrent(p.image);
    }).finally(() => setLoading(false));
  }, [editing, id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => scanBus.listen((code) => set({ barcode: code.replace(/[^A-Za-z0-9\-]/g, '').slice(0, 64) })), []);

  const toggleSize = (sz: string) => {
    if (editing) { set({ sizes: f.sizes[0] === sz ? [] : [sz] }); return; }
    set({ sizes: f.sizes.includes(sz) ? f.sizes.filter((x) => x !== sz) : [...f.sizes, sz] });
  };

  const pick = async (camera: boolean) => {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 };
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return;
    }
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!r.canceled && r.assets[0]) setPhoto(r.assets[0].uri);
  };

  const style = !editing && f.sizes.length > 1;

  const save = async () => {
    setBusy(true);
    setErr(null);
    const fields: Record<string, string | string[] | Record<string, string>> = {
      name: f.name.trim(), sku: f.sku.trim(), barcode: spec.barcode && !style ? f.barcode.trim() : '', unit: f.unit, sale_price: f.sale_price || '0',
      mrp: spec.mrp ? f.mrp : '', cost_price: f.cost_price, hsn_sac: f.hsn_sac.trim(), reorder_level: f.track_stock ? f.reorder_level || '0' : '0',
      description: f.description, price_includes_tax: f.price_includes_tax ? '1' : '0', track_stock: f.track_stock ? '1' : '0', is_active: f.is_active ? '1' : '0',
      ...(f.category_id ? { category_id: String(f.category_id) } : {}), ...(f.tax_rate_id ? { tax_rate_id: String(f.tax_rate_id) } : {}),
      ...(!editing && f.track_stock && !style && f.opening_stock ? { opening_stock: f.opening_stock } : {}),
      ...(spec.sizes && f.sizes.length ? { sizes: f.sizes } : {}),
      ...(style ? { size_stock: Object.fromEntries(Object.entries(f.size_stock).filter(([k, v]) => f.sizes.includes(k) && v)) } : {}),
      ...(spec.colour && f.color.trim() ? { color: f.color.trim() } : {}),
      ...(spec.fabric && f.fabric.trim() ? { fabric: f.fabric.trim() } : {}),
      ...(spec.pattern && f.pattern ? { pattern: f.pattern } : {}),
      ...(f.online_publish ? { online_publish: '1', ...(f.online_category_id ? { online_category_id: String(f.online_category_id) } : {}) } : {}),
    };
    try {
      let body: FormData | typeof fields = fields;
      if (photo) {
        const fd = new FormData();
        for (const [k, v] of Object.entries(fields)) {
          if (Array.isArray(v)) v.forEach((x) => fd.append(k + '[]', x));
          else if (typeof v === 'object') Object.entries(v).forEach(([sk, sv]) => fd.append(`${k}[${encodeURIComponent(sk)}]`, sv));
          else fd.append(k, v);
        }
        if (Platform.OS === 'web') fd.append('image', await (await fetch(photo)).blob(), 'photo.jpg');
        else fd.append('image', photoPart(photo) as unknown as Blob);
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
  const units = Array.from(new Set([...spec.units, f.unit])).filter((u) => boot?.units[u]);
  const otherUnits = Object.keys(boot?.units ?? {}).filter((u) => !units.includes(u));
  const online = !!boot?.features.online_store && can('products.manage') && kind !== 'services';

  return (
    <Screen>
      <Stack.Screen options={{ title: editing ? 'Edit product' : spec.title }} />
      <View style={{ height: 60 }} />

      {!editing && kinds.length > 1 ? (
        <Glass>
          <T size={13} weight="600" style={{ marginBottom: 6 }}>What are you adding?</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {kinds.map((k) => <Chip key={k} label={KINDS[k].label} active={kind === k} onPress={() => pickKind(k)} />)}
          </View>
        </Glass>
      ) : null}
      {spec.hint && !editing ? <T size={12} muted style={{ marginBottom: 10, marginHorizontal: 4 }}>{spec.hint}</T> : null}

      {spec.photo || shown ? (
        <Glass>
          <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
            {shown ? <Image source={{ uri: shown }} style={{ width: 84, height: 84, borderRadius: 16 }} />
              : <View style={{ width: 84, height: 84, borderRadius: 16, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="image-outline" size={30} color={colors.brand} /></View>}
            <View style={{ flex: 1, gap: 8 }}>
              <Button title="Take photo" icon="camera-outline" small kind="ghost" onPress={() => pick(true)} />
              <Button title="From gallery" icon="images-outline" small kind="ghost" onPress={() => pick(false)} />
            </View>
          </View>
          {boot?.features.online_store ? <T size={12} muted style={{ marginTop: 8 }}>The main photo is also the one customers see first on CrazyShoppe.</T> : null}
        </Glass>
      ) : null}

      <Glass>
        <Field label="Name" value={f.name} onChangeText={(v) => set({ name: v })} error={err?.field('name')} placeholder={spec.namePlaceholder} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><Field label={kind === 'grocery' && ['kg', 'g', 'l', 'ml'].includes(f.unit) ? `Price per ${f.unit} (₹)` : 'Selling price (₹)'} value={f.sale_price}
            onChangeText={(v) => set({ sale_price: v })} keyboardType="decimal-pad" error={err?.field('sale_price')} /></View>
          {spec.mrp ? <View style={{ flex: 1 }}><Field label="MRP (₹)" value={f.mrp} onChangeText={(v) => set({ mrp: v })} keyboardType="decimal-pad" error={err?.field('mrp')} /></View> : null}
        </View>
        {spec.cost ? <Field label="Cost price (₹)" value={f.cost_price} onChangeText={(v) => set({ cost_price: v })} keyboardType="decimal-pad" hint="For profit in reports. Customers never see it." error={err?.field('cost_price')} /> : null}
        <T size={13} weight="600" style={{ marginBottom: 6 }}>GST</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {boot?.tax_rates.map((t) => <Chip key={t.id} label={t.name} active={f.tax_rate_id === t.id} onPress={() => set({ tax_rate_id: t.id })} />)}
        </View>
        <Toggle label="Price includes GST" value={f.price_includes_tax} onChange={(v) => set({ price_includes_tax: v })} />
        <Field label={spec.hsnLabel} value={f.hsn_sac} onChangeText={(v) => set({ hsn_sac: v.replace(/\D/g, '') })} keyboardType="number-pad" maxLength={8} error={err?.field('hsn_sac')} />
      </Glass>

      {spec.sizes ? (
        <Section title={editing ? 'Size' : 'Sizes'}>
          <Glass>
            {(pf?.size_groups ?? []).map((g) => (
              <View key={g.key} style={{ marginBottom: 4 }}>
                <T size={12} muted style={{ marginBottom: 4 }}>{g.label}</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                  {g.sizes.map((sz) => <Chip key={g.key + sz} label={sz} active={f.sizes.includes(sz)} onPress={() => toggleSize(sz)} />)}
                </View>
              </View>
            ))}
            {err?.field('sizes') ? <T color={colors.danger}>{err.field('sizes')}</T> : null}
            {style ? (
              <View style={{ marginTop: 6 }}>
                <T size={13} weight="600" style={{ marginBottom: 6 }}>Opening stock per size ({f.sizes.length} sizes = one style)</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {f.sizes.map((sz) => (
                    <View key={sz} style={{ width: 86 }}>
                      <Field label={sz} value={f.size_stock[sz] ?? ''} keyboardType="number-pad" placeholder="0"
                        onChangeText={(v) => set({ size_stock: { ...f.size_stock, [sz]: v.replace(/[^0-9.]/g, '') } })} />
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </Glass>
        </Section>
      ) : null}

      {spec.colour || spec.fabric || spec.pattern ? (
        <Glass>
          {spec.colour ? (
            <>
              <Field label="Colour" value={f.color} onChangeText={(v) => set({ color: v })} placeholder="Read from the photo, or type" maxLength={30} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: -4, marginBottom: 6 }}>
                {(pf?.colours ?? []).slice(0, 14).map((c) => <Chip key={c} label={c} active={f.color.toLowerCase() === c.toLowerCase()} onPress={() => set({ color: c })} />)}
              </View>
            </>
          ) : null}
          {spec.fabric ? <Field label="Fabric" value={f.fabric} onChangeText={(v) => set({ fabric: v })} placeholder="Cotton, rayon, silk…" maxLength={60} /> : null}
          {spec.pattern ? (
            <>
              <T size={13} weight="600" style={{ marginBottom: 6 }}>Pattern</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {Object.entries(pf?.patterns ?? {}).map(([k, label]) => <Chip key={k} label={label} active={f.pattern === k} onPress={() => set({ pattern: f.pattern === k ? '' : k })} />)}
              </View>
            </>
          ) : null}
        </Glass>
      ) : null}

      <Glass>
        <T size={13} weight="600" style={{ marginBottom: 6 }}>{kind === 'cafe' ? 'Menu section' : 'Category'}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          <Chip label="None" active={!f.category_id} onPress={() => set({ category_id: null })} />
          {boot?.categories.map((c) => <Chip key={c.id} label={c.name} active={f.category_id === c.id} onPress={() => set({ category_id: c.id })} />)}
        </View>
        {units.length > 1 || otherUnits.length ? (
          <>
            <T size={13} weight="600" style={{ marginBottom: 6 }}>Unit</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {(more ? [...units, ...otherUnits] : units).map((u) => <Chip key={u} label={boot?.units[u] ?? u} active={f.unit === u} onPress={() => set({ unit: u })} />)}
              {!more && otherUnits.length ? <Chip label="More…" onPress={() => setMore(true)} /> : null}
            </View>
          </>
        ) : null}
        {spec.barcode && !style ? (
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
            <View style={{ flex: 1 }}><Field label="Barcode" value={f.barcode} onChangeText={(v) => set({ barcode: v })} autoCapitalize="characters" placeholder="Blank: made for you" error={err?.field('barcode')} /></View>
            <Pressable onPress={() => router.push({ pathname: '/scan', params: { mode: 'field' } })} accessibilityLabel="Scan barcode"
              style={{ marginBottom: 12, width: 48, height: 48, borderRadius: 12, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="barcode-outline" size={24} color="#fff" />
            </Pressable>
          </View>
        ) : null}
        {style ? <T size={12} muted style={{ marginBottom: 10 }}>Each size gets its own barcode.</T> : null}
        <Field label={style ? 'Style code' : 'SKU'} value={f.sku} onChangeText={(v) => set({ sku: v.toUpperCase() })} autoCapitalize="characters" placeholder="Blank: made from the name" error={err?.field('sku')} />
      </Glass>

      <Glass>
        <Toggle label={kind === 'cafe' ? 'Count stock (packed items)' : 'Track stock'} value={f.track_stock} onChange={(v) => set({ track_stock: v, reorder_level: v ? '5' : '0' })} />
        {f.track_stock ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {!editing && !style ? <View style={{ flex: 1 }}><Field label={`Opening stock (${f.unit})`} value={f.opening_stock} onChangeText={(v) => set({ opening_stock: v })} keyboardType="decimal-pad" /></View> : null}
            <View style={{ flex: 1 }}><Field label="Warn when below" value={f.reorder_level} onChangeText={(v) => set({ reorder_level: v })} keyboardType="decimal-pad" /></View>
          </View>
        ) : null}
        <Toggle label={kind === 'cafe' ? 'On the menu' : kind === 'services' ? 'In use' : 'On sale (shown in billing)'} value={f.is_active} onChange={(v) => set({ is_active: v })} />
        <Field label="Description" value={f.description} onChangeText={(v) => set({ description: v })} multiline style={{ minHeight: 70, textAlignVertical: 'top' }} />
      </Glass>

      {online ? (
        <Glass>
          <Toggle label="Also put on CrazyShoppe" value={f.online_publish} onChange={(v) => set({ online_publish: v })} />
          {f.online_publish && pf?.website_categories.length ? (
            <>
              <T size={13} weight="600" style={{ marginBottom: 6 }}>Website category</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {pf.website_categories.map((c) => <Chip key={c.id} label={c.name} active={f.online_category_id === c.id} onPress={() => set({ online_category_id: c.id })} />)}
              </View>
            </>
          ) : null}
          {f.online_publish ? <T size={12} muted>Customers see your price plus CrazyShoppe{"'"}s share of the commission. Stock keeps in step every 5 minutes.</T> : null}
        </Glass>
      ) : null}

      {err && Object.keys(err.errors).length === 0 ? <T color={colors.danger} weight="600" style={{ marginBottom: 10 }}>{err.message}</T> : null}
      {err && Object.keys(err.errors).length > 0 ? <T color={colors.danger} style={{ marginBottom: 10 }}>Please fix the marked fields.</T> : null}
      <Button title={editing ? 'Save changes' : style ? `Add style (${f.sizes.length} sizes)` : `Add ${spec.label.toLowerCase()}`} icon="checkmark" onPress={save} busy={busy}
        disabled={!f.name || !f.sale_price} />
    </Screen>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const { colors } = useAuth();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
      <T style={{ flex: 1 }}>{label}</T>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.brand }} accessibilityLabel={label} />
    </View>
  );
}

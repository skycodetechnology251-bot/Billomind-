import * as ImagePicker from 'expo-image-picker';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Chip, Field, Glass, Loading, Screen, Section, T , WEB_SWITCH } from '@/components/ui';
import { api, ApiError, photoPart } from '@/lib/api';
import { pickFromFiles, shrinkPhoto } from '@/lib/photo';
import { useAuth } from '@/lib/auth';
import { paiseToInput } from '@/lib/money';
import { KINDS, categoriesFor, kindOf, kindsFor, type Kind } from '@/lib/productKinds';
import { scanBus } from '@/lib/scanBus';
import type { Bootstrap, CategoryRules, ProductDetail, WebField, WebsiteOutcome } from '@/lib/types';
import { appendForm, attributesPayload, effectiveCategory, formValues, missingRequired, type AttrValue } from '@/lib/webFields';
import { Icon } from '@/components/Icon';
import { allowsSize, grouped, priceLabel, rulesFor, sizeError, unitError, usesColours, usesSizes } from '@/lib/categoryRules';

type Form = {
  name: string; sku: string; barcode: string; category_id: number | null; unit: string; sale_price: string; mrp: string; cost_price: string;
  tax_rate_id: number | null; price_includes_tax: boolean; hsn_sac: string; track_stock: boolean; opening_stock: string; reorder_level: string;
  description: string; is_active: boolean;
  sizes: string[]; size_stock: Record<string, string>; color: string; fabric: string; pattern: string;
  online_publish: boolean; online_category_id: number | null;
  attributes: Record<string, AttrValue>; min_order_qty: string; bulk: { min_qty: string; price: string }[]; bulk_touched: boolean;
  /** Sizes typed by hand (comma separated), and the category's own product details (shops without a website). */
  other_size: string; details: Record<string, AttrValue>;
};

/** Empty form with the defaults for this kind of item. */
function blank(k: Kind, boot: Bootstrap | null): Form {
  const s = KINDS[k];
  return {
    name: '', sku: '', barcode: '', category_id: null, unit: s.units[0], sale_price: '', mrp: '', cost_price: '',
    tax_rate_id: boot?.tax_rates.find((t) => t.rate === s.gst)?.id ?? boot?.tax_rates[0]?.id ?? null, price_includes_tax: true, hsn_sac: '',
    track_stock: s.trackStock, opening_stock: '', reorder_level: s.trackStock ? '5' : '0', description: '', is_active: true,
    sizes: [], size_stock: {}, color: '', fabric: '', pattern: '',
    online_publish: false, online_category_id: null,
    attributes: {}, min_order_qty: '1', bulk: [], bulk_touched: false, other_size: '', details: {},
  };
}

/** Add or edit a product; the fields follow the kind of business (clothing, café, grocery, medicine, services…). */
export default function EditProduct() {
  const { id, warn, errs, barcode: scannedCode } = useLocalSearchParams<{ id?: string; warn?: string; errs?: string; barcode?: string }>();
  const { boot, colors, can } = useAuth();
  const insets = useSafeAreaInsets();
  const editing = !!id;
  const kinds = useMemo(() => kindsFor(boot?.business.types ?? []), [boot]);
  const [kind, setKind] = useState<Kind>(kinds[0]);
  const spec = KINDS[kind];
  const pf = boot?.product_form;
  const rateId = (r: number) => boot?.tax_rates.find((t) => t.rate === r)?.id ?? null;

  // Opened from "Scan to add": the scanned barcode is already in its box.
  const [f, setF] = useState<Form>(() => ({ ...blank(kinds[0], boot), barcode: scannedCode ?? '' }));
  const [photo, setPhoto] = useState<string | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [loading, setLoading] = useState(editing);
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const [err, setErr] = useState<ApiError | null>(null);
  const [linkedCat, setLinkedCat] = useState<number | null>(null);
  const [linked, setLinked] = useState(false);
  // The website part of the last save, when CrazyShoppe needs something fixed (the product itself was saved).
  const [webWarn, setWebWarn] = useState<string | null>(warn ?? null);
  const [webErrs, setWebErrs] = useState<Record<string, string>>(() => { try { return errs ? JSON.parse(errs) : {}; } catch { return {}; } });
  const set = (patch: Partial<Form>) => setF((x) => ({ ...x, ...patch }));
  // As saved: an item keeps its unit and sizes while it stays in its category (1.38).
  const [saved, setSaved] = useState<{ category_id: number | null; unit: string; sizes: string[]; rules?: CategoryRules } | null>(null);
  const [unitNote, setUnitNote] = useState<string | null>(null);
  const [localErr, setLocalErr] = useState<Record<string, string>>({});

  // Changing the kind of a new item resets the defaults that depend on it (GST, unit, stock).
  const pickKind = (k: Kind) => {
    setKind(k);
    const s = KINDS[k];
    set({ unit: s.units.includes(f.unit) ? f.unit : s.units[0], tax_rate_id: rateId(s.gst) ?? f.tax_rate_id, track_stock: s.trackStock,
      reorder_level: s.trackStock ? (f.reorder_level === '0' ? '5' : f.reorder_level) : '0', sizes: s.sizes ? f.sizes : [],
      // Nothing carries over from the other kind: its colour, pattern, fabric and a category of its trade.
      color: s.colour ? f.color : '', pattern: s.pattern ? f.pattern : '', fabric: s.fabric ? f.fabric : '',
      category_id: categoriesFor(k, kinds, boot?.categories ?? [], null).some((c) => c.id === f.category_id) ? f.category_id : null });
  };

  useEffect(() => {
    if (!editing) return;
    api.get<{ data: ProductDetail }>(`/mobile/products/${id}`).then(({ data: p }) => {
      setKind(kindOf({ ...p, category_standard: boot?.categories.find((c) => c.id === p.category_id)?.standard ?? null }, kinds));
      setF({
        name: p.name, sku: p.sku, barcode: p.barcode ?? '', category_id: p.category_id, unit: p.unit, sale_price: paiseToInput(p.price),
        mrp: paiseToInput(p.mrp), cost_price: paiseToInput(p.cost_price), tax_rate_id: p.tax_rate_id, price_includes_tax: p.price_includes_tax,
        hsn_sac: p.hsn_sac ?? '', track_stock: p.track_stock, opening_stock: '', reorder_level: p.reorder_level, description: p.description ?? '', is_active: p.active,
        sizes: p.size ? [p.size] : [], size_stock: {}, color: p.color ?? '', fabric: p.fabric ?? '', pattern: p.pattern ?? '',
        online_publish: !!p.website?.linked || !!warn, online_category_id: null,
        attributes: formValues(p.website?.attributes), min_order_qty: String(p.website?.min_order_qty ?? 1),
        bulk: (p.website?.bulk_prices ?? []).map((t) => ({ min_qty: String(t.min_qty), price: paiseToInput(t.price) })), bulk_touched: false,
        other_size: '', details: formValues(p.details),
      });
      setSaved({ category_id: p.category_id, unit: p.unit, sizes: [p.size, ...(p.variants ?? []).map((v) => v.size ?? null)].filter((x): x is string => !!x), rules: p.rules });
      setLinked(!!p.website?.linked);
      setLinkedCat(p.website?.category_id ?? null);
      setCurrent(p.image);
    }).finally(() => setLoading(false));
  }, [editing, id]); // eslint-disable-line react-hooks/exhaustive-deps

  // A barcode another product already has: say so (with a way to open it) before saving.
  const [dupe, setDupe] = useState<{ id: number; name: string; code: string } | null>(null);
  const checkBarcode = useCallback(async (code: string) => {
    const c = code.trim();
    if (!c) { setDupe(null); return; }
    try {
      const r = await api.get<{ data: { id: number; name: string; variant?: string | null } }>('/mobile/products/lookup', { code: c });
      setDupe(String(r.data.id) === id ? null : { id: r.data.id, name: r.data.name + (r.data.variant ? ' · ' + r.data.variant : ''), code: c });
    } catch {
      setDupe(null);
    }
  }, [id]);
  useEffect(() => scanBus.listen((code) => { set({ barcode: code }); checkBarcode(code); }), [checkBarcode]);

  const toggleSize = (sz: string) => {
    if (editing) { set({ sizes: f.sizes[0] === sz ? [] : [sz] }); return; }
    set({ sizes: f.sizes.includes(sz) ? f.sizes.filter((x) => x !== sz) : [...f.sizes, sz] });
  };

  const [writing, setWriting] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  /** Asks BilloMind to write a short description from the name, kind and category; the owner can edit it after. */
  const writeDescription = async () => {
    if (!f.name.trim()) return;
    setWriting(true); setAiNote(null);
    try {
      const cat = boot?.categories.find((c) => c.id === f.category_id)?.name;
      const r = await api.post<{ description: string; source: 'ai' | 'rules' }>('/mobile/products/describe', { name: f.name.trim(), kind, category: cat ?? null, unit: f.unit, notes: f.description || null });
      set({ description: r.description });
      setAiNote(r.source === 'ai' ? 'Written by AI. Check it and change anything you like.' : 'A simple description. Change it as you like.');
    } catch (e) {
      setAiNote(e instanceof ApiError ? e.message : 'Could not write it now. Try again.');
    } finally {
      setWriting(false);
    }
  };

  const pick = async (camera: boolean) => {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.6 };
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return;
    }
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!r.canceled && r.assets[0]) setPhoto(await shrinkPhoto(r.assets[0].uri));
  };

  const online = !!boot?.features.online_store && can('products.manage') && kind !== 'services';
  // The website category in use and what it asks for, as on the website's product form.
  const webCats = pf?.website_categories ?? [];
  const webCat = effectiveCategory(webCats, f.online_category_id, f.category_id, linkedCat, pf?.default_website_category ?? null);
  const webFields: WebField[] = webCat?.fields ?? [];
  // What the category allows (units, sizes, colours, details, size chart): the website category picked here, else the
  // item's own rules while it keeps its category, else the chosen category's.
  const sameCategory = !!saved && saved.category_id === f.category_id;
  const rules: CategoryRules = f.online_category_id && webCat?.rules ? webCat.rules : (sameCategory && saved?.rules ? saved.rules : rulesFor(boot, f.category_id));
  // Only what this kind of product has, never another kind's fields: a grocery item has no colour, a menu item no sizes.
  const showSizes = usesSizes(rules) && (spec.sizes || (spec.categorySizes && !!rules.sizes));
  const showColour = usesColours(rules) && spec.colour;
  // Only this trade's categories (plus the shop's own): a grocery item never lists hardware categories.
  const kindCats = categoriesFor(kind, kinds, boot?.categories ?? [], saved?.category_id ?? null);
  const typed = f.other_size.split(',').map((x) => x.trim()).filter(Boolean);
  const sizes = showSizes ? Array.from(new Map([...f.sizes, ...typed].map((x) => [x.toLowerCase(), x])).values()) : [];
  const style = !editing && sizes.length > 1;
  const missing = f.online_publish ? missingRequired(webFields, f.attributes) : [];
  const setAttr = (k: string, v: AttrValue) => {
    setF((x) => ({ ...x, attributes: { ...x.attributes, [k]: v } }));
    if (webErrs[`attributes.${k}`]) setWebErrs(({ [`attributes.${k}`]: _gone, ...rest }) => rest);
  };
  const setBulk = (i: number, patch: Partial<{ min_qty: string; price: string }>) =>
    setF((x) => ({ ...x, bulk_touched: true, bulk: x.bulk.map((t, j) => (j === i ? { ...t, ...patch } : t)) }));

  /** Choosing a category picks its usual unit; an item moving to a category that does not use its unit switches (and says so). */
  const pickCategory = (cid: number | null) => {
    const r = rulesFor(boot, cid, f.online_category_id ? webCat : null);
    const keys = r.units.map((u) => u.key);
    setUnitNote(null);
    setLocalErr({});
    if (!editing) { set({ category_id: cid, unit: r.default_unit }); return; }
    const keep = saved && saved.category_id === cid && f.unit === saved.unit;
    if (!keys.includes(f.unit) && !keep) {
      setUnitNote(`Unit changed to ${r.units.find((u) => u.key === r.default_unit)?.name ?? r.default_unit}, because ${r.category} does not use ${f.unit}.`);
      set({ category_id: cid, unit: r.default_unit });
    } else {
      set({ category_id: cid });
    }
  };

  /** The same checks as the server, so a wrong unit or size shows before saving. @return whether all is well */
  const checkRules = (): boolean => {
    const e: Record<string, string> = {};
    const keepUnit = sameCategory && f.unit === saved?.unit;
    const u = keepUnit ? null : unitError(rules, f.unit, boot?.units ?? {});
    if (u) e.unit = u;
    const old = sameCategory ? (saved?.sizes ?? []).map((x) => x.toLowerCase()) : [];
    const bad = sizes.filter((sz) => !old.includes(sz.toLowerCase()) && !allowsSize(rules, sz));
    if (bad.length) e.sizes = bad.length === 1 ? (sizeError(rules, bad[0]) ?? '') : `Sizes ${bad.map((b) => `"${b}"`).join(', ')} cannot be used for ${rules.category}.`;
    setLocalErr(e);
    return Object.keys(e).length === 0;
  };

  // Generate: a fresh in-store EAN-13 from BilloMind (kept only when the item is saved).
  const [making, setMaking] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const generate = async () => {
    setMaking(true);
    try { const r = await api.get<{ barcode: string }>('/mobile/products/new-barcode'); set({ barcode: r.barcode }); setDupe(null); }
    catch (e) { setErr(e instanceof ApiError ? e : new ApiError(String(e), 0)); } finally { setMaking(false); }
  };

  const save = async (withoutPhoto = false) => {
    if (!checkRules()) return;
    setBusy(true);
    setErr(null);
    const fields: Record<string, string | string[] | Record<string, string>> = {
      // The kind of product (servers 1.17.3+ keep out fields and categories of other kinds).
      kind,
      name: f.name.trim(), sku: f.sku.trim(), barcode: spec.barcode && !style ? f.barcode.trim() : '', unit: f.unit, sale_price: f.sale_price || '0',
      mrp: spec.mrp ? f.mrp : '', cost_price: f.cost_price, hsn_sac: f.hsn_sac.trim(), reorder_level: f.track_stock ? f.reorder_level || '0' : '0',
      description: f.description, price_includes_tax: f.price_includes_tax ? '1' : '0', track_stock: f.track_stock ? '1' : '0', is_active: f.is_active ? '1' : '0',
      ...(f.category_id ? { category_id: String(f.category_id) } : {}), ...(f.tax_rate_id ? { tax_rate_id: String(f.tax_rate_id) } : {}),
      ...(!editing && f.track_stock && !style && f.opening_stock ? { opening_stock: f.opening_stock } : {}),
      ...(showSizes && sizes.length ? { sizes } : {}),
      ...(style ? { size_stock: Object.fromEntries(Object.entries(f.size_stock).filter(([k, v]) => sizes.includes(k) && v)) } : {}),
      ...(showColour && f.color.trim() ? { color: f.color.trim() } : {}),
      ...(spec.fabric && f.fabric.trim() ? { fabric: f.fabric.trim() } : {}),
      ...(spec.pattern && f.pattern ? { pattern: f.pattern } : {}),
      ...(f.online_publish ? { online_publish: '1', ...(f.online_category_id ? { online_category_id: String(f.online_category_id) } : {}) } : {}),
      // The category's product details, kept on the product even when not publishing yet (like the website form).
      ...(online && webCat && webFields.length ? { attributes_category: String(webCat.id), attributes: attributesPayload(webFields, f.attributes) } : {}),
      // A shop without a website keeps the category's own details ("Brand", "Shelf life"…) on the item.
      ...(!boot?.features.online_store && rules.fields.length ? { details: attributesPayload(rules.fields, f.details) } : {}),
    };
    const bulk = online && f.online_publish && (f.bulk_touched || f.min_order_qty !== '1')
      ? { bulk_present: '1', min_order_qty: f.min_order_qty || '1', bulk_prices: f.bulk.filter((t) => t.min_qty || t.price) } : {};
    try {
      const all: Record<string, unknown> = { ...fields, ...bulk };
      let body: FormData | Record<string, unknown> = all;
      if (photo && !withoutPhoto) {
        const fd = new FormData();
        for (const [k, v] of Object.entries(all)) appendForm(fd, k, v);
        if (Platform.OS === 'web') fd.append('image', await (await fetch(photo)).blob(), 'photo.jpg');
        else fd.append('image', photoPart(photo) as unknown as Blob);
        body = fd;
      }
      const r = await api.post<{ data: ProductDetail; website?: WebsiteOutcome }>(editing ? `/mobile/products/${id}` : '/mobile/products', body);
      if (r.website && !r.website.ok) {
        // Saved here, not yet on CrazyShoppe: stay on the form (now editing the saved product) with the fields to fix marked.
        if (editing) {
          setWebWarn(r.website.message);
          setWebErrs(r.website.errors ?? {});
          setLinked(!!r.data.website?.linked);
          setPhoto(null);
          setCurrent(r.data.image);
        } else {
          router.replace({ pathname: '/product/edit', params: { id: String(r.data.id), warn: r.website.message ?? '', errs: JSON.stringify(r.website.errors ?? {}) } });
        }
        return;
      }
      router.replace({ pathname: '/product/[id]', params: { id: r.data.id } });
    } catch (e) {
      const ae = e instanceof ApiError ? e : new ApiError(String(e), 0);
      // With a photo, a dropped connection is nearly always the photo being too big for the connection or the website.
      if (photo && !withoutPhoto && (ae.status === 0 || ae.status === 413)) {
        setErr(new ApiError('The photo could not be sent: it is too big for the connection or the website. Try again, or save without the photo and add it later.', ae.status));
        setPhotoFailed(true);
      } else {
        setErr(ae);
      }
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Screen><Loading /></Screen>;
  const shown = photo ?? current;
  // Units: the category's (with full names); a saved item keeps an unusual unit while it stays in its category.
  const unitNames: Record<string, string> = Object.fromEntries(rules.units.map((u) => [u.key, u.name]));
  const units = Array.from(new Set([...rules.units.map((u) => u.key), ...(sameCategory && saved ? [saved.unit] : [])]));
  const otherUnits: string[] = [];

  // The save button stays fixed at the bottom of the screen, above the phone's own buttons, so it is always one tap away.
  const footer = (
    <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10 + insets.bottom, backgroundColor: colors.glassStrong, borderTopWidth: 1, borderTopColor: colors.glassEdge, boxShadow: '0 -6px 18px rgba(0,0,0,0.08)' }}>
      {err && Object.keys(err.errors).length === 0 ? <T color={colors.danger} weight="600" style={{ marginBottom: 8 }}>{err.message}</T> : null}
      {err && Object.keys(err.errors).length > 0 ? <T color={colors.danger} style={{ marginBottom: 8 }}>{err.errors.image ? err.errors.image[0] : 'Please fix the marked fields.'}</T> : null}
      {photoFailed && photo ? <Button title="Save without the photo" kind="ghost" small onPress={() => { setPhotoFailed(false); save(true); }} disabled={busy} style={{ marginBottom: 8 }} /> : null}
      <Button title={editing ? 'Save changes' : style ? `Add style (${sizes.length} sizes)` : `Add ${spec.label.toLowerCase()}`} icon="checkmark" onPress={() => save()} busy={busy}
        disabled={!f.name || !f.sale_price} />
    </View>
  );

  return (
    <Screen footer={footer}>
      <Stack.Screen options={{ title: editing ? 'Edit product' : spec.title }} />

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
              : <View style={{ width: 84, height: 84, borderRadius: 16, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="image-outline" size={30} color={colors.brandText} /></View>}
            <View style={{ flex: 1, gap: 8 }}>
              <Button title="Take photo" icon="camera-outline" small kind="ghost" onPress={() => pick(true)} />
              <Button title="From gallery" icon="images-outline" small kind="ghost" onPress={() => pick(false)} />
              <Button title="From Google Drive" icon="add-to-drive" small kind="ghost" onPress={async () => { const u = await pickFromFiles(); if (u) setPhoto(u); }} />
            </View>
          </View>
          {boot?.features.online_store ? <T size={12} muted style={{ marginTop: 8 }}>The main photo is also the one customers see first on CrazyShoppe.</T> : null}
        </Glass>
      ) : null}

      <Glass>
        <Field label="Name" value={f.name} onChangeText={(v) => set({ name: v })} error={err?.field('name')} placeholder={spec.namePlaceholder} />
      </Glass>

      <Section title="Price and GST">
      <Glass>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><Field label={`${priceLabel(f.unit, sizes.length > 0)} (₹)`} value={f.sale_price}
            onChangeText={(v) => set({ sale_price: v })} keyboardType="decimal-pad" error={err?.field('sale_price')} /></View>
          {spec.mrp ? <View style={{ flex: 1 }}><Field label="MRP (₹)" value={f.mrp} onChangeText={(v) => set({ mrp: v })} keyboardType="decimal-pad" error={err?.field('mrp')}
            placeholder={kind === 'cafe' ? 'Packed items' : 'Optional'} /></View> : null}
        </View>
        {spec.cost && boot?.user.is_owner ? <Field label="Cost price (₹)" value={f.cost_price} onChangeText={(v) => set({ cost_price: v })} keyboardType="decimal-pad" hint="What it costs you: for profit in reports. Customers never see it." error={err?.field('cost_price')} /> : null}
        <T size={13} weight="600" style={{ marginBottom: 6 }}>GST</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {boot?.tax_rates.map((t) => <Chip key={t.id} label={t.name} active={f.tax_rate_id === t.id} onPress={() => set({ tax_rate_id: t.id })} />)}
        </View>
        <Toggle label="Price includes GST" value={f.price_includes_tax} onChange={(v) => set({ price_includes_tax: v })} />
        <Field label={spec.hsnLabel} value={f.hsn_sac} onChangeText={(v) => set({ hsn_sac: v.replace(/\D/g, '') })} keyboardType="number-pad" maxLength={8} error={err?.field('hsn_sac')} />
      </Glass>
      </Section>

      {showSizes ? (
        <Section title={editing ? 'Size' : 'Sizes'}>
          <Glass>
            {rules.sizes ? (
              <>
                <T size={12} muted style={{ marginBottom: 4 }}>Suggested for {rules.category}</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                  {rules.suggestions.map((sz) => <Chip key={sz} label={sz} active={f.sizes.some((x) => x.toLowerCase() === sz.toLowerCase())} onPress={() => toggleSize(sz)} />)}
                </View>
              </>
            ) : null}
            {!rules.sizes && (pf?.size_groups ?? []).map((g) => (
              <View key={g.key} style={{ marginBottom: 4 }}>
                <T size={12} muted style={{ marginBottom: 4 }}>{g.label}</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                  {g.sizes.map((sz) => <Chip key={g.key + sz} label={sz} active={f.sizes.includes(sz)} onPress={() => toggleSize(sz)} />)}
                </View>
              </View>
            ))}
            <Field label={editing ? 'Other size' : 'Other sizes'} value={f.other_size} onChangeText={(v) => { set({ other_size: v }); setLocalErr({}); }}
              placeholder={rules.suggestions.length ? `e.g. ${rules.suggestions.slice(0, 2).join(', ')}` : 'e.g. 28, 30'} maxLength={60} />
            {localErr.sizes || webErrs.sizes || err?.field('sizes') ? <T color={colors.danger}>{localErr.sizes ?? webErrs.sizes ?? err?.field('sizes')}</T> : null}
            {style ? (
              <View style={{ marginTop: 6 }}>
                <T size={13} weight="600" style={{ marginBottom: 6 }}>Opening stock per size ({sizes.length} sizes = one style)</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {sizes.map((sz) => (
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

      {spec.sizes && !showSizes ? <T size={12} muted style={{ marginBottom: 10, marginHorizontal: 4 }}>{rules.category || webCat?.name} takes no sizes, so this is one item.</T> : null}
      {showColour || spec.fabric || spec.pattern ? (
        <Glass>
          {showColour ? (
            <>
              <Field label="Colour" value={f.color} onChangeText={(v) => set({ color: v })} placeholder="Read from the photo, or type" maxLength={30} error={err?.field('color')} />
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
          <Chip label="None" active={!f.category_id} onPress={() => pickCategory(null)} />
        </View>
        {/* Grouped as Main › Sub-category */}
        {grouped(boot, kindCats).map(({ main, subs }) => (
          <View key={main.id} style={{ marginBottom: 2 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
              <Chip label={main.name} active={f.category_id === main.id} onPress={() => pickCategory(main.id)} />
              {subs.length && !(more || subs.some((c) => c.id === f.category_id)) ? <Chip label={`${subs.length} more ›`} onPress={() => setMore(true)} /> : null}
            </View>
            {subs.length && (more || subs.some((c) => c.id === f.category_id)) ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingLeft: 14 }}>
                {subs.map((c) => <Chip key={c.id} label={'› ' + c.name} active={f.category_id === c.id} onPress={() => pickCategory(c.id)} />)}
              </View>
            ) : null}
          </View>
        ))}
        <T size={13} weight="600" style={{ marginBottom: 6, marginTop: 4 }}>Unit</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {units.concat(otherUnits).map((u) => <Chip key={u} label={unitNames[u] ?? boot?.units[u] ?? u} active={f.unit === u} onPress={() => { set({ unit: u }); setUnitNote(null); setLocalErr({}); }} />)}
        </View>
        {unitNote ? <T size={12} color={colors.warn} style={{ marginBottom: 8 }}>{unitNote}</T> : null}
        {localErr.unit || webErrs.unit || err?.field('unit') ? <T size={12} color={colors.danger} style={{ marginBottom: 8 }}>{localErr.unit ?? webErrs.unit ?? err?.field('unit')}</T> : null}
        {spec.barcode && !style ? (
          <>
            <Field label="Barcode" value={f.barcode} onChangeText={(v) => { set({ barcode: v }); if (dupe) setDupe(null); }}
              onBlur={() => checkBarcode(f.barcode)} autoCapitalize="characters"
              placeholder={kind === 'cafe' ? 'Blank: made for you' : 'Scan it, Generate, or blank: made for you'} error={err?.field('barcode')} />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: -4, marginBottom: 12 }}>
              <Pressable onPress={generate} disabled={making} accessibilityRole="button" accessibilityLabel="Generate a barcode"
                style={{ flex: 1, height: 46, borderRadius: 12, borderWidth: 1.5, borderColor: colors.brand, backgroundColor: colors.surface, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', opacity: making ? 0.6 : 1 }}>
                <Icon name="sparkles" size={18} color={colors.brandText} />
                <T color={colors.brandText} weight="700" size={14}>{making ? 'Making…' : 'Generate barcode'}</T>
              </Pressable>
              <Pressable onPress={() => router.push({ pathname: '/scan', params: { mode: 'field' } })} accessibilityRole="button" accessibilityLabel="Scan barcode"
                style={{ flex: 1, height: 46, borderRadius: 12, backgroundColor: colors.brand, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', boxShadow: `0 6px 16px ${colors.brand}40` }}>
                <Icon name="barcode-outline" size={22} color="#fff" />
                <T color="#fff" weight="700" size={14}>Scan</T>
              </Pressable>
            </View>
          </>
        ) : null}
        {dupe && spec.barcode && !style ? (
          <Pressable onPress={() => router.push({ pathname: '/product/[id]', params: { id: String(dupe.id) } })} accessibilityRole="link"
            style={{ marginTop: -4, marginBottom: 12, flexDirection: 'row', gap: 8, alignItems: 'center', padding: 10, borderRadius: 12, backgroundColor: 'rgba(245,158,11,0.12)' }}>
            <Icon name="alert-circle-outline" size={18} color={colors.warn} />
            <T size={13} color={colors.warn} style={{ flex: 1 }}>Barcode {dupe.code} is already on “{dupe.name}”. Tap to open it.</T>
          </Pressable>
        ) : null}
        {style ? <T size={12} muted style={{ marginBottom: 10 }}>Each size gets its own barcode.</T> : null}
        <Field label={style ? 'Style code' : 'SKU'} value={f.sku} onChangeText={(v) => set({ sku: v.toUpperCase() })} autoCapitalize="characters" placeholder="Blank: made from the name" error={err?.field('sku')} />
      </Glass>

      {(!boot?.features.online_store && rules.fields.length) || rules.size_chart ? (
        <Glass>
          {!boot?.features.online_store && rules.fields.length ? (
            <>
              <T size={14} weight="700" style={{ marginBottom: 8 }}>Product details for {'"'}{rules.category}{'"'}</T>
              {rules.fields.map((wf) => <WebFieldInput key={wf.key} field={wf} value={f.details[wf.key]} onChange={(v) => setF((x) => ({ ...x, details: { ...x.details, [wf.key]: v } }))} required={false} />)}
            </>
          ) : null}
          {rules.size_chart ? <SizeChartView chart={rules.size_chart} managed={rules.managed} /> : null}
        </Glass>
      ) : null}

      <Glass>
        <Toggle label={kind === 'cafe' ? 'Count stock (packed items)' : 'Track stock'} value={f.track_stock} onChange={(v) => set({ track_stock: v, reorder_level: v ? '5' : '0' })} />
        {f.track_stock ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {!editing && !style ? <View style={{ flex: 1 }}><Field label={`Opening stock (${f.unit})`} value={f.opening_stock} onChangeText={(v) => set({ opening_stock: v })} keyboardType="decimal-pad" /></View> : null}
            <View style={{ flex: 1 }}><Field label="Warn when below" value={f.reorder_level} onChangeText={(v) => set({ reorder_level: v })} keyboardType="decimal-pad" /></View>
          </View>
        ) : null}
        <Toggle label={kind === 'cafe' ? 'On the menu' : kind === 'services' ? 'In use' : 'On sale (shown in billing)'} value={f.is_active} onChange={(v) => set({ is_active: v })} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <T size={13} weight="700">Description</T>
          <Pressable accessibilityRole="button" accessibilityLabel="Write the description with AI" disabled={!f.name.trim() || writing} onPress={writeDescription} hitSlop={8}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, opacity: f.name.trim() ? 1 : 0.5, backgroundColor: colors.brandSoft }}>
            {writing ? <ActivityIndicator size="small" color={colors.brandText} /> : <Icon name="sparkles" size={16} color={colors.brandText} />}
            <T size={13} weight="700" color={colors.brandText}>{writing ? 'Writing…' : f.description ? 'Rewrite with AI' : 'Write with AI'}</T>
          </Pressable>
        </View>
        <Field value={f.description} onChangeText={(v) => set({ description: v })} multiline maxLength={1000} placeholder={f.name.trim() ? 'Type it, or tap Write with AI' : 'Enter the name first, then tap Write with AI'} style={{ minHeight: 84, textAlignVertical: 'top' }}
          hint={aiNote ?? undefined} />
      </Glass>

      {online ? (
        <Section title="CrazyShoppe">
          <Glass>
            <Toggle label={linked ? 'Keep on CrazyShoppe (update it)' : 'Also put on CrazyShoppe'} value={f.online_publish} onChange={(v) => set({ online_publish: v })} />
            {webWarn ? <T color={colors.danger} weight="600" style={{ marginBottom: 10 }}>{webWarn}</T> : null}
            {webCats.length ? (
              <>
                <T size={13} weight="600" style={{ marginBottom: 6 }}>Website category</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                  {webCats.map((c) => <Chip key={c.id} label={(c.parent_id ? (webCats.find((x) => x.id === c.parent_id)?.name ?? '') + ' › ' : '') + c.name} active={webCat?.id === c.id} onPress={() => set({ online_category_id: c.id })} />)}
                </View>
                {webErrs.online_category_id ? <T size={12} color={colors.danger} style={{ marginBottom: 8 }}>{webErrs.online_category_id}</T> : null}
                {!f.online_category_id && webCat ? <T size={12} muted style={{ marginBottom: 8 }}>{linked ? 'Kept as it is on the website.' : 'Picked from your category or the default; tap another to change.'}</T> : null}
                {f.online_publish && webCat?.variant_options && webCat.variant_options !== 'size_color' && (spec.sizes || spec.colour) ? (
                  <T size={12} muted style={{ marginBottom: 8 }}>{{ size: 'This website category takes sizes only (no colours).', color: 'This website category takes colours only (no sizes).', none: 'This website category takes no sizes or colours.' }[webCat.variant_options]}</T>
                ) : null}
              </>
            ) : null}
          </Glass>

          {webCat && webFields.length ? (
            <Glass>
              <T size={14} weight="700" style={{ marginBottom: 8 }}>Product details for {'"'}{webCat.name}{'"'}</T>
              {webFields.map((wf) => <WebFieldInput key={wf.key} field={wf} value={f.attributes[wf.key]} onChange={(v) => setAttr(wf.key, v)}
                error={webErrs[`attributes.${wf.key}`] ?? err?.field(`attributes.${wf.key}`) ?? undefined} required={f.online_publish && wf.required} />)}
              {missing.length ? <T size={12} color={colors.danger}>Needed for the website: {missing.join(', ')}.</T> : null}
            </Glass>
          ) : null}

          {f.online_publish ? (
            <Glass>
              <T size={14} weight="700" style={{ marginBottom: 4 }}>Bulk selling</T>
              <T size={12} muted style={{ marginBottom: 8 }}>Optional: a minimum order and lower prices for bigger quantities, as on the website.</T>
              <Field label="Minimum order quantity" value={f.min_order_qty} keyboardType="number-pad" onChangeText={(v) => set({ min_order_qty: v.replace(/\D/g, ''), bulk_touched: true })}
                error={webErrs.min_order_qty ?? err?.field('min_order_qty') ?? undefined} />
              {f.bulk.map((t, i) => (
                <View key={i} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
                  <View style={{ flex: 1 }}><Field label="From quantity" value={t.min_qty} keyboardType="number-pad" placeholder="10" onChangeText={(v) => setBulk(i, { min_qty: v.replace(/\D/g, '') })}
                    error={webErrs[`bulk_prices.${i}.min_qty`]} /></View>
                  <View style={{ flex: 1 }}><Field label="Price each (₹)" value={t.price} keyboardType="decimal-pad" onChangeText={(v) => setBulk(i, { price: v })}
                    error={webErrs[`bulk_prices.${i}.price`]} /></View>
                  <Pressable accessibilityLabel="Remove this price" onPress={() => setF((x) => ({ ...x, bulk_touched: true, bulk: x.bulk.filter((_, j) => j !== i) }))}
                    style={{ marginBottom: 14, padding: 8 }}><Icon name="trash-outline" size={20} color={colors.danger} /></Pressable>
                </View>
              ))}
              {webErrs.bulk_prices ? <T size={12} color={colors.danger} style={{ marginBottom: 6 }}>{webErrs.bulk_prices}</T> : null}
              {f.bulk.length < 10 ? <Button title="Add a bulk price" icon="add" small kind="ghost" onPress={() => setF((x) => ({ ...x, bulk_touched: true, bulk: [...x.bulk, { min_qty: '', price: '' }] }))} /> : null}
              <T size={12} muted style={{ marginTop: 8 }}>Customers see your price plus CrazyShoppe{"'"}s share of the commission. Stock keeps in step every 5 minutes.</T>
            </Glass>
          ) : null}
        </Section>
      ) : null}

    </Screen>
  );
}

/** A size chart, read only (a linked store's comes from the website). */
function SizeChartView({ chart, managed }: { chart: NonNullable<CategoryRules['size_chart']>; managed: boolean }) {
  const { colors } = useAuth();
  const cell = { flex: 1, paddingVertical: 6, paddingHorizontal: 4 } as const;
  return (
    <View style={{ marginTop: 4 }}>
      <T size={14} weight="700" style={{ marginBottom: 6 }}>Size chart · {chart.name}{chart.unit ? ` (${chart.unit})` : ''}</T>
      <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.glassEdge }}>
        <T size={12} weight="700" style={cell}>Size</T>
        {chart.columns.map((c) => <T key={c} size={12} weight="700" style={cell}>{c}</T>)}
      </View>
      {chart.rows.map((r) => (
        <View key={r.size} style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.glassEdge }}>
          <T size={12} weight="600" style={cell}>{r.size}</T>
          {r.values.map((v, i) => <T key={i} size={12} style={cell}>{v}</T>)}
        </View>
      ))}
      {managed ? <T size={12} muted style={{ marginTop: 6 }}>Managed on the website.</T> : null}
    </View>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const { colors } = useAuth();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
      <T style={{ flex: 1 }}>{label}</T>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.brand, false: colors.track }} thumbColor="#ffffff" {...WEB_SWITCH} ios_backgroundColor="#d4d4d8" accessibilityLabel={label} />
    </View>
  );
}

/** One product detail asked for by the website category: text, number (with unit), a choice, or yes/no. */
function WebFieldInput({ field, value, onChange, error, required }: { field: WebField; value: AttrValue | undefined; onChange: (v: AttrValue) => void; error?: string; required: boolean }) {
  const { colors } = useAuth();
  const label = field.label + (field.unit ? ` (${field.unit})` : '') + (required ? ' *' : '');
  if (field.type === 'yesno') {
    const on = value === true || value === '1' || value === 'true';
    return (
      <View>
        <Toggle label={label} value={on} onChange={onChange} />
        {error ? <T size={12} color={colors.danger} style={{ marginTop: -8, marginBottom: 8 }}>{error}</T> : null}
      </View>
    );
  }
  if (field.type === 'select') {
    return (
      <View style={{ marginBottom: 8 }}>
        <T size={13} weight="600" style={{ marginBottom: 6 }}>{label}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {field.options.map((o) => <Chip key={o} label={o} active={value === o} onPress={() => onChange(value === o ? '' : o)} />)}
        </View>
        {error ? <T size={12} color={colors.danger}>{error}</T> : null}
      </View>
    );
  }
  return (
    <Field label={label} value={typeof value === 'string' ? value : ''} onChangeText={(v) => onChange(field.type === 'number' ? v.replace(/[^0-9.\-]/g, '') : v)}
      keyboardType={field.type === 'number' ? 'decimal-pad' : 'default'} maxLength={500} error={error} />
  );
}

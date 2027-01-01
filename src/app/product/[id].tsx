import { Stack, router, useLocalSearchParams } from 'expo-router';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useMemo, useState } from 'react';
import { Image, Platform, ScrollView, Switch, View } from 'react-native';

import { Barcode } from '@/components/Barcode';
import { Badge, Button, Chip, ErrorNote, Field, Glass, IconButton, Loading, Row, Screen, Section, T , WEB_SWITCH } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { productBarcode } from '@/lib/barcode';
import { labelGrid, labelHtml, PAPERS, type Paper } from '@/lib/labelHtml';
import { storage } from '@/lib/storage';
import { printer } from '@/lib/printer';
import { useAuth } from '@/lib/auth';
import { dateTime, rupees } from '@/lib/money';
import type { ProductDetail } from '@/lib/types';
import { useApi } from '@/lib/useApi';

const MODES = { add: 'Stock in', remove: 'Stock out', set: 'Count' } as const;
const TYPES = { purchase: 'Purchase', return: 'Customer return', damage: 'Damaged / expired', adjustment: 'Correction' } as const;

export default function Product() {
  // note: why this opened (e.g. a scanned barcode that is already in BilloMind).
  const { id, note } = useLocalSearchParams<{ id: string; note?: string }>();
  const { colors, can, boot } = useAuth();
  const { data, error, reload } = useApi<{ data: ProductDetail }>(`/mobile/products/${id}`);
  const [mode, setMode] = useState<keyof typeof MODES>('add');
  const [type, setType] = useState<keyof typeof TYPES>('purchase');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [branch, setBranch] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const p = data?.data;
  const code = useMemo(() => (p && !p.is_style ? productBarcode(p) : null), [p]);
  const [copies, setCopies] = useState(1);
  const [withPrice, setWithPrice] = useState(true);
  const [withShop, setWithShop] = useState(true);
  const [labelBusy, setLabelBusy] = useState<string | null>(null);
  const [labelMsg, setLabelMsg] = useState<{ ok: boolean; text: string } | null>(null);
  // Paper and labels across, remembered on this phone.
  const [layout, setLayout] = useState<{ paper: Paper; cols: number }>({ paper: 'a4', cols: 3 });
  useEffect(() => { storage.getJson('billomind.labels', { paper: 'a4' as Paper, cols: 3 }).then(setLayout); }, []);
  const changeLayout = (patch: Partial<{ paper: Paper; cols: number }>) => {
    const next = { ...layout, ...patch };
    setLayout(next);
    storage.setJson('billomind.labels', next);
  };
  const grid = labelGrid(layout.paper, layout.cols);

  const printLabels = async (how: 'bt' | 'pdf') => {
    if (!p || !code) return;
    setLabelBusy(how);
    setLabelMsg(null);
    const item = { name: p.name, variant: p.variant, price: p.price, mrp: p.mrp, sku: p.sku, unit: p.unit, size: p.size };
    const opts = { price: withPrice, mrp: withPrice, shop: withShop ? boot?.business.name ?? null : null };
    try {
      if (how === 'bt') {
        const cfg = await printer.load();
        if (cfg.kind === 'none' || !printer.available()) throw new Error('Set up a Bluetooth printer under More → Printer, or use the PDF labels.');
        await printer.printLabels(item, code, copies, opts);
        setLabelMsg({ ok: true, text: `${copies} label(s) sent to the printer.` });
      } else {
        const html = labelHtml(item, code, copies, layout.paper, layout.cols, opts);
        if (Platform.OS === 'web') { await Print.printAsync({ html }); return; }
        const pt = (mm: number) => Math.round((mm / 25.4) * 72);
        const { uri } = await Print.printToFileAsync({ html, width: pt(PAPERS[layout.paper].w), height: pt(PAPERS[layout.paper].h) });
        if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Labels for ' + p.name });
        else await Print.printAsync({ uri });
      }
    } catch (e) {
      setLabelMsg({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setLabelBusy(null);
    }
  };

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api.post<{ message: string }>(`/mobile/products/${id}/stock`, {
        mode, quantity, type: mode === 'set' ? 'adjustment' : mode === 'remove' && type === 'purchase' ? 'adjustment' : type, reason: reason || undefined,
        branch_id: branch ?? boot?.branches[0]?.id,
      });
      setMsg({ ok: true, text: r.message });
      setQuantity('');
      setReason('');
      await reload();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ApiError ? (e.field('quantity') ?? e.message) : String(e) });
    } finally {
      setBusy(false);
    }
  };

  if (!p) return <Screen>{error ? <ErrorNote message={error} onRetry={reload} /> : <Loading />}</Screen>;

  return (
    <Screen onRefresh={reload}>
      <Stack.Screen options={{ title: p.name, headerRight: () => can('products.manage') && !p.parent_id && !p.is_style
        ? <Button title="Edit" small kind="ghost" onPress={() => router.push({ pathname: '/product/edit', params: { id: p.id } })} /> : null }} />
      {note ? (
        <Glass style={{ borderColor: 'rgba(245,158,11,0.5)' }}>
          <T weight="600" color={colors.warn}>{note}</T>
          <T size={12} muted style={{ marginTop: 2 }}>No new product was made. Change its stock or details here.</T>
        </Glass>
      ) : null}
      {p.image || p.photos.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          {[p.image, ...p.photos.map((ph) => ph.url)].filter(Boolean).map((u, i) => (
            <Image key={i} source={{ uri: u as string }} style={{ width: 150, height: 150, borderRadius: 16, marginRight: 10 }} />
          ))}
        </ScrollView>
      ) : null}
      <Glass strong>
        <T size={20} weight="800">{p.name}{p.variant ? ` · ${p.variant}` : ''}</T>
        <T muted size={13}>{[p.sku, p.barcode, p.category].filter(Boolean).join(' · ')}</T>
        {p.web_barcode || p.qr_url ? <T muted size={12}>On CrazyShoppe: {[p.web_barcode ? `barcode ${p.web_barcode}` : null, p.qr_url].filter(Boolean).join(' · ')}</T> : null}
        <View style={{ flexDirection: 'row', gap: 16, marginTop: 10, flexWrap: 'wrap' }}>
          <Info label="Price" value={rupees(p.price)} />
          {p.mrp ? <Info label="MRP" value={rupees(p.mrp)} /> : null}
          {p.cost_price ? <Info label="Cost" value={rupees(p.cost_price)} /> : null}
          <Info label="GST" value={p.tax_rate !== null ? `${p.tax_rate}% ${p.price_includes_tax ? 'incl.' : 'extra'}` : '—'} />
          {p.stock !== null ? <Info label="In stock" value={`${p.stock} ${p.unit}`} tone={p.low ? colors.warn : undefined} /> : null}
        </View>
        {p.low ? <View style={{ marginTop: 8 }}><Badge label={`Low: reorder at ${p.reorder_level}`} tone="warn" /></View> : null}
      </Glass>

      {code ? (
        <Section title="Barcode & labels">
          <Glass>
            <Barcode modules={code.modules} text={code.text} />
            <T size={12} muted style={{ marginTop: 6 }}>
              {code.kind === 'ean13' ? 'EAN-13 barcode number.' : p.barcode ? 'Code 128 (the barcode number is not EAN-13).' : 'No barcode number yet: the label uses the SKU (Code 128).'}
            </T>
            {!p.barcode && can('products.manage') ? (
              <Button title="Make a barcode for this item" icon="barcode-outline" kind="ghost" style={{ marginTop: 8 }} busy={labelBusy === 'make'}
                onPress={async () => {
                  setLabelBusy('make'); setLabelMsg(null);
                  try { const r = await api.post<{ message: string }>(`/mobile/products/${p.id}/barcode`, {}); setLabelMsg({ ok: true, text: r.message }); await reload(); }
                  catch (e) { setLabelMsg({ ok: false, text: e instanceof Error ? e.message : String(e) }); } finally { setLabelBusy(null); }
                }} />
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12, gap: 6 }}>
              <T style={{ flex: 1 }} weight="600">Copies</T>
              <IconButton icon="remove-circle-outline" label="Fewer labels" onPress={() => setCopies(Math.max(1, copies - 1))} />
              <T size={18} weight="800" style={{ minWidth: 34, textAlign: 'center' }}>{copies}</T>
              <IconButton icon="add-circle-outline" label="More labels" onPress={() => setCopies(Math.min(200, copies + 1))} />
              {p.stock !== null && parseFloat(p.stock) > 1 ? <Chip label={`= stock (${Math.min(200, Math.floor(parseFloat(p.stock)))})`} onPress={() => setCopies(Math.min(200, Math.floor(parseFloat(p.stock!))))} /> : null}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
              <T>Price and MRP on the label</T><Switch value={withPrice} onValueChange={setWithPrice} trackColor={{ true: colors.brand, false: colors.track }} thumbColor="#ffffff" {...WEB_SWITCH} ios_backgroundColor="#d4d4d8" accessibilityLabel="Price on the label" />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
              <T>Shop name on the label</T><Switch value={withShop} onValueChange={setWithShop} trackColor={{ true: colors.brand, false: colors.track }} thumbColor="#ffffff" {...WEB_SWITCH} ios_backgroundColor="#d4d4d8" accessibilityLabel="Shop name on the label" />
            </View>
            <View style={{ gap: 10, marginTop: 12 }}>
              <Button title="Print on Bluetooth printer" icon="print-outline" busy={labelBusy === 'bt'} onPress={() => printLabels('bt')} />
              <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 }}>
                <T size={13} weight="600" style={{ marginBottom: 6 }}>Paper</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                  {(Object.keys(PAPERS) as Paper[]).map((k) => <Chip key={k} label={PAPERS[k].label} active={layout.paper === k} onPress={() => changeLayout({ paper: k })} />)}
                </View>
                {layout.paper !== 'roll' ? (
                  <>
                    <T size={13} weight="600" style={{ marginBottom: 6 }}>Labels across the page</T>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                      {[1, 2, 3, 4, 5].map((c) => <Chip key={c} label={String(c)} active={layout.cols === c} onPress={() => changeLayout({ cols: c })} />)}
                    </View>
                  </>
                ) : null}
                <T size={12} muted style={{ marginBottom: 8 }}>
                  {layout.paper === 'roll' ? 'One 50 × 25 mm label per page.'
                    : `${grid.cols} × ${grid.rows} = ${grid.perPage} labels per page, each ${Math.round(grid.w)} × ${Math.round(grid.h)} mm · ${Math.ceil(copies / grid.perPage)} page(s)`}
                </T>
                <Button title={`PDF labels (${PAPERS[layout.paper].label})`} kind="ghost" icon="document-outline" busy={labelBusy === 'pdf'} onPress={() => printLabels('pdf')} />
              </View>
            </View>
            {labelMsg ? <T weight="600" color={labelMsg.ok ? colors.good : colors.danger} style={{ marginTop: 8 }}>{labelMsg.text}</T> : null}
          </Glass>
        </Section>
      ) : p.is_style && p.variants.length ? (
        <T size={12} muted style={{ marginBottom: 4 }}>Each size has its own barcode: open a size below to see it and print its labels.</T>
      ) : null}

      {p.variants.length ? (
        <Section title={`Sizes / colours (${p.variants.length})`}>
          <Glass padded={false} style={{ paddingHorizontal: 14 }}>
            {p.variants.map((v) => (
              <Row key={v.id} title={v.variant || v.name} subtitle={`${rupees(v.price)} · ${v.sku}`} right={v.stock !== null ? <Badge label={v.stock} tone={v.low ? 'warn' : 'neutral'} /> : null}
                onPress={() => router.push({ pathname: '/product/[id]', params: { id: v.id } })} />
            ))}
          </Glass>
        </Section>
      ) : null}

      {p.track_stock && !p.is_style && can('stock.adjust') ? (
        <Section title="Change stock">
          <Glass>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {(Object.keys(MODES) as (keyof typeof MODES)[]).map((m) => <Chip key={m} label={MODES[m]} active={mode === m} onPress={() => setMode(m)} />)}
            </View>
            {mode !== 'set' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {(Object.keys(TYPES) as (keyof typeof TYPES)[]).filter((k) => (mode === 'add' ? k !== 'damage' : k !== 'purchase'))
                  .map((k) => <Chip key={k} label={TYPES[k]} active={type === k} onPress={() => setType(k)} />)}
              </View>
            ) : null}
            {(boot?.branches.length ?? 0) > 1 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {boot!.branches.map((b) => <Chip key={b.id} label={b.name} active={(branch ?? boot!.branches[0].id) === b.id} onPress={() => setBranch(b.id)} />)}
              </View>
            ) : null}
            <Field label={mode === 'set' ? `Counted quantity (${p.unit})` : `Quantity (${p.unit})`} value={quantity} onChangeText={setQuantity} keyboardType="decimal-pad" />
            <Field label="Note (optional)" value={reason} onChangeText={setReason} placeholder="Supplier bill no., reason…" />
            {msg ? <T color={msg.ok ? colors.good : colors.danger} weight="600" style={{ marginBottom: 8 }}>{msg.text}</T> : null}
            <Button title="Save stock" icon="checkmark" onPress={save} busy={busy} disabled={!quantity} />
          </Glass>
        </Section>
      ) : null}

      {p.stock_by_branch.length > 1 ? (
        <Section title="By branch">
          <Glass padded={false} style={{ paddingHorizontal: 14 }}>
            {p.stock_by_branch.map((b) => <Row key={b.branch_id} title={b.branch ?? 'Branch'} right={<T weight="700">{b.quantity}</T>} />)}
          </Glass>
        </Section>
      ) : null}

      {p.movements.length ? (
        <Section title="Stock history">
          <Glass padded={false} style={{ paddingHorizontal: 14 }}>
            {p.movements.map((m, i) => (
              <Row key={i} title={`${m.type}: ${m.change.startsWith('-') ? m.change : '+' + m.change}`} subtitle={[dateTime(m.at), m.reason].filter(Boolean).join(' · ')}
                right={<T muted size={13}>= {m.balance}</T>} />
            ))}
          </Glass>
        </Section>
      ) : null}
    </Screen>
  );
}

function Info({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return <View><T size={11} muted weight="600" style={{ textTransform: 'uppercase' }}>{label}</T><T weight="700" color={tone}>{value}</T></View>;
}

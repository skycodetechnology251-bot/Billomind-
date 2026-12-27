import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { Image, View } from 'react-native';

import { Button, Chip, Field, Glass, T } from '@/components/ui';
import { api, ApiError, photoPart } from '@/lib/api';
import { pickFromFiles, shrinkPhoto } from '@/lib/photo';
import { useAuth } from '@/lib/auth';
import { toPaise } from '@/lib/money';

const today = () => new Date().toISOString().slice(0, 10);

/**
 * Add money spent (or, with `income`, money received) for today, with an optional photo of the bill, which the
 * website keeps in Google Drive. Used by Expenses and by the personal money book.
 */
export function MoneyEntry({ categories, incomeCategories, methods, income, onSaved, kind: fixed, bare }: {
  categories: string[]; incomeCategories?: string[]; methods: Record<string, string>; income?: boolean; onSaved: () => void;
  /** Personal home: opened as "Money in" or "Money out" (no switch shown); bare = no card around it. */
  kind?: 'expense' | 'income'; bare?: boolean;
}) {
  const { colors } = useAuth();
  const [kind, setKind] = useState<'expense' | 'income'>(fixed ?? 'expense');
  const [f, setF] = useState({ category: '', amount: '', gst: '', method: 'cash', paid_to: '' });
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const cats = kind === 'income' ? (incomeCategories ?? []) : categories;

  const pick = async (camera: boolean) => {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6 };
    if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return;
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!r.canceled && r.assets[0]) setPhoto(await shrinkPhoto(r.assets[0].uri));
  };

  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      const fields: Record<string, string> = { kind, spent_on: today(), category: f.category, amount: String(toPaise(f.amount)), method: f.method };
      if (f.gst && kind === 'expense') fields.gst = String(toPaise(f.gst));
      if (f.paid_to) fields.paid_to = f.paid_to;
      let body: unknown = fields;
      if (photo) {
        const fd = new FormData();
        Object.entries(fields).forEach(([k, v]) => fd.append(k, v));
        fd.append('receipt', photoPart(photo, 'bill.jpg') as unknown as Blob);
        body = fd;
      }
      const r = await api.post<{ message: string }>('/mobile/expenses', body);
      setMsg({ ok: true, text: r.message }); setF({ ...f, category: '', amount: '', gst: '', paid_to: '' }); setPhoto(null); onSaved();
    } catch (e) { setMsg({ ok: false, text: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : String(e) }); } finally { setBusy(false); }
  };

  return (
    <Wrap bare={bare}>
      {fixed ? null : income ? (
        <View style={{ flexDirection: 'row', marginBottom: 4 }}>
          <Chip label="Money spent" active={kind === 'expense'} onPress={() => setKind('expense')} />
          <Chip label="Money received" active={kind === 'income'} onPress={() => setKind('income')} />
        </View>
      ) : <T weight="700" style={{ marginBottom: 6 }}>Add an expense (today)</T>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{cats.slice(0, 10).map((c) => <Chip key={c} label={c} active={f.category === c} onPress={() => setF({ ...f, category: c })} />)}</View>
      <Field label={kind === 'income' ? 'From' : 'For'} value={f.category} onChangeText={(v) => setF({ ...f, category: v })} maxLength={60} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Field label="Amount (₹)" value={f.amount} onChangeText={(v) => setF({ ...f, amount: v })} keyboardType="decimal-pad" style={{ flex: 1 }} />
        {kind === 'expense' && !income ? <Field label="GST in it (₹)" value={f.gst} onChangeText={(v) => setF({ ...f, gst: v })} keyboardType="decimal-pad" placeholder="0" style={{ flex: 1 }} /> : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{Object.entries(methods).map(([k, l]) => <Chip key={k} label={l} active={f.method === k} onPress={() => setF({ ...f, method: k })} />)}</View>
      {kind === 'expense' ? (
        <>
          <T size={13} weight="600" style={{ marginTop: 4 }}>Bill or receipt</T>
          {photo ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 6 }}>
              <Image source={{ uri: photo }} style={{ width: 56, height: 72, borderRadius: 6 }} />
              <Button title="Remove" small kind="ghost" onPress={() => setPhoto(null)} />
            </View>
          ) : (
            <View style={{ flexDirection: 'row', gap: 8, marginVertical: 6 }}>
              <Button title="Take photo" small kind="ghost" icon="camera-outline" onPress={() => pick(true)} />
              <Button title="Gallery" small kind="ghost" icon="images-outline" onPress={() => pick(false)} />
              <Button title="Google Drive" small kind="ghost" icon="add-to-drive" onPress={async () => { const u = await pickFromFiles(); if (u) setPhoto(u); }} />
            </View>
          )}
          <T size={11} muted>Kept in Google Drive; only your account can open it.</T>
        </>
      ) : null}
      {msg ? <T color={msg.ok ? colors.good : colors.danger} weight="600" style={{ marginTop: 6 }}>{msg.text}</T> : null}
      <Button title={kind === 'income' ? 'Save money received' : 'Save'} icon="checkmark-circle-outline" busy={busy} disabled={!f.category || toPaise(f.amount) <= 0} onPress={save} style={{ marginTop: 8 }} />
    </Wrap>
  );
}

function Wrap({ bare, children }: { bare?: boolean; children: React.ReactNode }) {
  return bare ? <View>{children}</View> : <Glass>{children}</Glass>;
}

import * as ImagePicker from 'expo-image-picker';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';

import { Button, ErrorNote, Field, Glass, IconButton, Loading, Screen, Section, T } from '@/components/ui';
import { api, ApiError, photoPart } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/useApi';

type Item = { id: number; name: string; qty: string | null; message: string | null; icon: string | null; image: string | null; status: 'needed' | 'bought' | 'unavailable'; added_by: string | null; done_by: string | null };
type Data = { group: { id: number; title: string; members: { id: number; name: string }[] }; items: Item[] };
type Saved = { saved: { id: number; name: string; icon: string | null; image: string | null }[] };

const ICONS = ['🥛', '🍚', '🌾', '🥚', '🍞', '🧈', '🧀', '🍅', '🥔', '🧅', '🥕', '🥬', '🍌', '🍎', '🍋', '🫘', '🌶️', '🧂', '🍬', '☕', '🍵', '🧴', '🧼', '🧻', '🛢️', '🐟', '🍗', '🥜'];
const NEXT: Record<Item['status'], Item['status']> = { needed: 'bought', bought: 'unavailable', unavailable: 'needed' };

/** One grocery list. Tap an item: bought (green) → not available (red) → back to buy. Saved items add again in one tap. */
export default function GroceryList() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAuth();
  const { data, error, reload, setData } = useApi<Data>(`/mobile/groceries/${id}`);
  const saved = useApi<Saved>('/mobile/groceries');
  const [f, setF] = useState({ name: '', qty: '', message: '', icon: '' });
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const add = async (name = f.name, icon = f.icon) => {
    if (!name.trim()) return;
    setBusy(true); setMsg(null);
    try {
      let body: unknown = { name, qty: f.qty || null, message: f.message || null, icon: icon || null };
      if (photo) {
        const fd = new FormData();
        Object.entries(body as Record<string, string | null>).forEach(([k, v]) => { if (v) fd.append(k, v); });
        fd.append('photo', photoPart(photo, 'item.jpg') as unknown as Blob);
        body = fd;
      }
      await api.post(`/mobile/groceries/${id}/items`, body);
      setF({ name: '', qty: '', message: '', icon: '' }); setPhoto(null); reload(); saved.reload();
    } catch (e) { setMsg(e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : String(e)); } finally { setBusy(false); }
  };
  const tap = async (it: Item) => {
    if (!data) return;
    const status = NEXT[it.status];
    setData({ ...data, items: data.items.map((x) => (x.id === it.id ? { ...x, status } : x)) });
    try { await api.post(`/mobile/groceries/${id}/items/${it.id}/status`, { status }); } catch { reload(); }
  };
  const remove = async (it: Item) => { try { await api.del(`/mobile/groceries/${id}/items/${it.id}`); reload(); } catch { /* reload shows it */ } };
  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.5, allowsEditing: true, aspect: [1, 1] });
    if (!r.canceled && r.assets[0]) setPhoto(r.assets[0].uri);
  };

  const tone = (s: Item['status']) => s === 'bought' ? { bg: 'rgba(56,142,60,0.14)', border: '#388E3C', text: '#2E7D32', label: 'Bought' }
    : s === 'unavailable' ? { bg: 'rgba(186,26,26,0.12)', border: '#BA1A1A', text: '#BA1A1A', label: 'Not available' } : { bg: colors.surface, border: colors.border, text: colors.text, label: 'To buy' };
  const onList = new Set((data?.items ?? []).filter((i) => i.status === 'needed').map((i) => i.name.toLowerCase()));

  return (
    <Screen onRefresh={reload}>
      <Stack.Screen options={{ title: data?.group.title ?? 'Grocery list' }} />
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data ? (
        <>
          <T size={12} muted style={{ marginBottom: 8 }}>Shared with {data.group.members.map((m) => m.name).join(', ')} · tap an item when bought (green) or not available (red)</T>
          {data.items.length === 0 ? <T muted style={{ marginBottom: 12 }}>Nothing on the list yet.</T> : null}
          {data.items.map((it) => {
            const t = tone(it.status);
            return (
              <Pressable key={it.id} accessibilityRole="button" accessibilityLabel={`${it.name}, ${t.label}. Tap to change.`} onPress={() => tap(it)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 12, borderWidth: 1.5, borderColor: t.border, backgroundColor: t.bg, marginBottom: 8 }}>
                {it.image ? <Image source={{ uri: it.image }} style={{ width: 44, height: 44, borderRadius: 10 }} />
                  : <View style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' }}><T size={24}>{it.icon || '🛒'}</T></View>}
                <View style={{ flex: 1 }}>
                  <T weight="700" color={t.text} style={it.status === 'bought' ? { textDecorationLine: 'line-through' } : undefined}>{it.name}{it.qty ? ` · ${it.qty}` : ''}</T>
                  {it.message ? <T size={13}>“{it.message}”</T> : null}
                  <T size={11} muted>{t.label}{it.status !== 'needed' && it.done_by ? ` by ${it.done_by}` : it.added_by ? ` · added by ${it.added_by}` : ''}</T>
                </View>
                <IconButton icon="close" label={`Remove ${it.name}`} size={18} onPress={() => remove(it)} />
              </Pressable>
            );
          })}
          {data.items.some((i) => i.status === 'bought') ? <Button title="Clear bought items" small kind="ghost" onPress={async () => { await api.post(`/mobile/groceries/${id}/clear`).catch(() => undefined); reload(); }} style={{ alignSelf: 'flex-start' }} /> : null}

          {saved.data?.saved.length ? (
            <Section title="Add again (one tap)">
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
                {saved.data.saved.filter((s) => !onList.has(s.name.toLowerCase())).map((s) => (
                  <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={`Add ${s.name}`} onPress={() => add(s.name, s.icon ?? '')}
                    style={{ alignItems: 'center', width: 76, padding: 8, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
                    {s.image ? <Image source={{ uri: s.image }} style={{ width: 40, height: 40, borderRadius: 8 }} /> : <T size={26}>{s.icon || '🛒'}</T>}
                    <T size={12} numberOfLines={2} style={{ textAlign: 'center', marginTop: 4 }}>{s.name}</T>
                  </Pressable>
                ))}
              </ScrollView>
            </Section>
          ) : null}

          <Section title="Add an item">
            <Glass>
              <Field label="Item" value={f.name} onChangeText={(v) => setF({ ...f, name: v })} placeholder="e.g. Toor dal" maxLength={80} />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Field label="How much" value={f.qty} onChangeText={(v) => setF({ ...f, qty: v })} placeholder="1 kg" maxLength={30} style={{ flex: 1 }} />
                <Field label="Message" value={f.message} onChangeText={(v) => setF({ ...f, message: v })} placeholder="Brand, size…" maxLength={200} style={{ flex: 2 }} />
              </View>
              <T size={13} weight="600">Icon</T>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 6 }}>
                {ICONS.map((ic) => (
                  <Pressable key={ic} accessibilityRole="button" accessibilityLabel={`Icon ${ic}`} onPress={() => setF({ ...f, icon: f.icon === ic ? '' : ic })}
                    style={{ width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: f.icon === ic ? colors.brandText : colors.border }}>
                    <T size={22}>{ic}</T>
                  </Pressable>
                ))}
              </ScrollView>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 6 }}>
                {photo ? <Image source={{ uri: photo }} style={{ width: 44, height: 44, borderRadius: 8 }} /> : null}
                <Button title={photo ? 'Change photo' : 'Add a photo'} small kind="ghost" icon="camera-outline" onPress={pick} />
                {photo ? <Button title="Remove" small kind="ghost" onPress={() => setPhoto(null)} /> : null}
              </View>
              {msg ? <T color={colors.danger} weight="600">{msg}</T> : null}
              <Button title="Add to list" icon="add-circle-outline" busy={busy} disabled={!f.name.trim()} onPress={() => add()} />
            </Glass>
          </Section>
        </>
      ) : null}
      <View style={{ height: 40 }} />
    </Screen>
  );
}

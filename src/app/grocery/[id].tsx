import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Button, ErrorNote, Field, Glass, IconButton, Loading, Screen, Section, T } from '@/components/ui';
import { api, ApiError, photoPart } from '@/lib/api';
import { pickFromFiles, shrinkPhoto } from '@/lib/photo';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/useApi';

type Status = 'needed' | 'bought' | 'unavailable';
type Item = { id: number; name: string; qty: string | null; message: string | null; icon: string | null; image: string | null; status: Status; added_by: string | null; done_by: string | null };
type Past = { id: number; title: string; completed_at: string | null; completed_by: string | null; bought: number; unavailable: number; left: number };
type Data = { group: { id: number; title: string; members: { id: number; name: string }[] }; list: { id: number; title: string; started: string | null } | null; items: Item[]; past: Past[] };
type Lists = { saved: { id: number; name: string; icon: string | null; image: string | null }[]; basics: { category: string; items: { name: string; icon: string }[] }[] };

const ICONS = ['🥛', '🍚', '🌾', '🥚', '🍞', '🧈', '🧀', '🍅', '🥔', '🧅', '🥕', '🥬', '🍌', '🍎', '🍋', '🫘', '🌶️', '🧂', '🍬', '☕', '🍵', '🧴', '🧼', '🧻', '🛢️', '🐟', '🍗', '🥜'];
const GREEN = '#1E8E3E';
const RED = '#C62828';
const AVATAR = ['#257de0', '#00b894', '#f47230', '#6a4ce2'];

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

/**
 * One grocery group's shopping. The open list: tap an item when bought (green), or mark it not available (red).
 * "Shopping completed" keeps the trip in past lists; then a new list starts in the same group, with what was not
 * bought carried over if wanted. Common items are one tap; any other item gets a picture found online by its name.
 */
export default function GroceryList() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAuth();
  const { data, error, reload, setData } = useApi<Data>(`/mobile/groceries/${id}`);
  const lists = useApi<Lists>('/mobile/groceries');
  const [f, setF] = useState({ name: '', qty: '', message: '', icon: '' });
  const [photo, setPhoto] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [shelf, setShelf] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [open, setOpen] = useState<{ id: number; items: Item[] } | null>(null);

  const fail = (e: unknown) => setMsg({ ok: false, text: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : String(e) });
  const add = async (name = f.name, icon = f.icon, qty = f.qty) => {
    if (!name.trim()) return;
    setBusy(`add:${name}`); setMsg(null);
    try {
      let body: unknown = { name, qty: qty || null, message: f.message || null, icon: icon || null };
      if (photo) {
        const fd = new FormData();
        Object.entries(body as Record<string, string | null>).forEach(([k, v]) => { if (v) fd.append(k, v); });
        fd.append('photo', photoPart(photo, 'item.jpg') as unknown as Blob);
        body = fd;
      }
      await api.post(`/mobile/groceries/${id}/items`, body);
      setF({ name: '', qty: '', message: '', icon: '' }); setPhoto(null); setMore(false);
      reload(); lists.reload();
    } catch (e) { fail(e); } finally { setBusy(null); }
  };
  const set = async (it: Item, status: Status) => {
    if (!data) return;
    setData({ ...data, items: data.items.map((x) => (x.id === it.id ? { ...x, status } : x)) });
    try { await api.post(`/mobile/groceries/${id}/items/${it.id}/status`, { status }); } catch (e) { fail(e); reload(); }
  };
  const remove = async (it: Item) => { try { await api.del(`/mobile/groceries/${id}/items/${it.id}`); reload(); } catch (e) { fail(e); } };
  const complete = async () => {
    setBusy('complete'); setMsg(null);
    try { const r = await api.post<{ message: string }>(`/mobile/groceries/${id}/complete`); setMsg({ ok: true, text: r.message }); reload(); lists.reload(); }
    catch (e) { fail(e); } finally { setBusy(null); }
  };
  const start = async (carry?: number) => {
    setBusy(carry ? 'carry' : 'start'); setMsg(null);
    try { const r = await api.post<{ message: string }>(`/mobile/groceries/${id}/lists`, carry ? { carry_from: carry } : {}); setMsg({ ok: true, text: r.message }); reload(); lists.reload(); }
    catch (e) { fail(e); } finally { setBusy(null); }
  };
  const showPast = async (p: Past) => {
    if (open?.id === p.id) { setOpen(null); return; }
    try { const r = await api.get<{ items: Item[] }>(`/mobile/groceries/${id}/lists/${p.id}`); setOpen({ id: p.id, items: r.items }); } catch (e) { fail(e); }
  };
  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.5, allowsEditing: true, aspect: [1, 1] });
    if (!r.canceled && r.assets[0]) setPhoto(await shrinkPhoto(r.assets[0].uri, 640));
  };

  const items = data?.items ?? [];
  const toBuy = items.filter((i) => i.status === 'needed');
  const missing = items.filter((i) => i.status === 'unavailable');
  const got = items.filter((i) => i.status === 'bought');
  const onList = new Set(items.map((i) => i.name.toLowerCase()));
  const done = got.length + missing.length;
  const last = data?.past[0];
  const typed = f.name.trim().toLowerCase();
  const known = typed ? (lists.data?.basics ?? []).flatMap((b) => b.items).concat((lists.data?.saved ?? []).map((s) => ({ name: s.name, icon: s.icon ?? '' })))
    .filter((x, i, a) => x.name.toLowerCase().includes(typed) && a.findIndex((y) => y.name.toLowerCase() === x.name.toLowerCase()) === i).slice(0, 6) : [];

  const thumb = (it: { icon: string | null; image: string | null }, size = 46) => it.image
    ? <Image source={{ uri: it.image }} style={{ width: size, height: size, borderRadius: size / 3.2 }} />
    : <View style={{ width: size, height: size, borderRadius: size / 3.2, backgroundColor: colors.dark ? 'rgba(255,255,255,0.08)' : '#FFF1E8', alignItems: 'center', justifyContent: 'center' }}>
        <T size={size * 0.52}>{it.icon || '🛒'}</T>
      </View>;

  const row = (it: Item, locked = false) => {
    const tint = it.status === 'bought' ? GREEN : it.status === 'unavailable' ? RED : null;
    return (
      <View key={it.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 16, marginBottom: 8,
        backgroundColor: tint ? `${tint}${colors.dark ? '33' : '14'}` : colors.glassStrong, borderWidth: 1, borderColor: tint ? `${tint}66` : colors.glassEdge }}>
        <Pressable accessibilityRole="button" disabled={locked} accessibilityLabel={`${it.name}. ${it.status === 'bought' ? 'Bought. Tap to put back on the list.' : 'Tap when bought.'}`}
          onPress={() => set(it, it.status === 'bought' ? 'needed' : 'bought')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
          {thumb(it)}
          <View style={{ flex: 1 }}>
            <T weight="700" color={tint ?? colors.text} style={it.status === 'bought' ? { textDecorationLine: 'line-through' } : undefined}>{it.name}</T>
            {it.qty ? <T size={13} weight="600" muted>{it.qty}</T> : null}
            {it.message ? <T size={13}>“{it.message}”</T> : null}
            <T size={11} muted>{it.status === 'needed' ? (it.added_by ? `Added by ${it.added_by}` : 'To buy') : `${it.status === 'bought' ? 'Bought' : 'Not available'}${it.done_by ? ` · ${it.done_by}` : ''}`}</T>
          </View>
        </Pressable>
        {locked ? null : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={it.status === 'unavailable' ? `${it.name}: back to buy` : `${it.name}: not available`} hitSlop={6}
              onPress={() => set(it, it.status === 'unavailable' ? 'needed' : 'unavailable')}
              style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: it.status === 'unavailable' ? RED : 'transparent', borderWidth: 1.5, borderColor: it.status === 'unavailable' ? RED : colors.border }}>
              <Icon name="remove-circle" size={18} color={it.status === 'unavailable' ? '#FFFFFF' : RED} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={it.status === 'bought' ? `${it.name}: back to buy` : `${it.name}: bought`} hitSlop={6}
              onPress={() => set(it, it.status === 'bought' ? 'needed' : 'bought')}
              style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: it.status === 'bought' ? GREEN : 'transparent', borderWidth: 1.5, borderColor: it.status === 'bought' ? GREEN : colors.border }}>
              <Icon name="checkmark" size={18} color={it.status === 'bought' ? '#FFFFFF' : GREEN} />
            </Pressable>
            {it.status === 'needed' ? <IconButton icon="close" label={`Remove ${it.name}`} size={18} onPress={() => remove(it)} /> : null}
          </View>
        )}
      </View>
    );
  };

  return (
    <Screen onRefresh={reload}>
      <Stack.Screen options={{ title: data?.group.title ?? 'Grocery list' }} />
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data ? (
        <>
          {/* The trip at a glance: list name, who shares it and how far the shopping has got. */}
          <LinearGradient colors={['#00A884', '#1B9BD1']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={{ borderRadius: 24, padding: 18, marginBottom: 14, boxShadow: '0 10px 26px rgba(0,140,130,0.28)' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 52, height: 52, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' }}><T size={28}>🛒</T></View>
              <View style={{ flex: 1 }}>
                <T size={12} color="rgba(255,255,255,0.85)" weight="600">{data.list ? `Started ${day(data.list.started)}` : 'No list open'}</T>
                <T size={20} weight="800" color="#FFFFFF">{data.list?.title ?? data.group.title}</T>
              </View>
              <View style={{ flexDirection: 'row' }}>
                {data.group.members.slice(0, 4).map((m, i) => (
                  <View key={m.id} style={{ width: 30, height: 30, borderRadius: 15, marginLeft: i ? -9 : 0, borderWidth: 2, borderColor: 'rgba(255,255,255,0.9)', alignItems: 'center', justifyContent: 'center', backgroundColor: AVATAR[i % 4] }}>
                    <T size={12} weight="800" color="#FFFFFF">{m.name.slice(0, 1).toUpperCase()}</T>
                  </View>
                ))}
              </View>
            </View>
            {data.list ? (
              <>
                <View style={{ flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', marginTop: 16, backgroundColor: 'rgba(255,255,255,0.25)', gap: got.length && missing.length ? 2 : 0 }}>
                  <View style={{ flex: got.length, backgroundColor: '#FFFFFF' }} />
                  <View style={{ flex: missing.length, backgroundColor: '#FFC1C1' }} />
                  <View style={{ flex: toBuy.length || (items.length ? 0 : 1) }} />
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                  <T size={13} weight="700" color="#FFFFFF">{toBuy.length} to buy</T>
                  <T size={13} color="#FFFFFF">{got.length} bought{missing.length ? ` · ${missing.length} not available` : ''}</T>
                </View>
              </>
            ) : null}
          </LinearGradient>

          {msg ? <T color={msg.ok ? GREEN : colors.danger} weight="600" style={{ marginBottom: 10 }}>{msg.text}</T> : null}

          {data.list ? (
            <>
              {items.length === 0 ? <Glass><T muted style={{ textAlign: 'center' }}>The list is empty. Tap common items below or add your own.</T></Glass> : null}
              {toBuy.length ? <Section title={`To buy (${toBuy.length})`}>{toBuy.map((it) => row(it))}</Section> : null}
              {missing.length ? <Section title={`Not available (${missing.length})`}>{missing.map((it) => row(it))}</Section> : null}
              {got.length ? (
                <Section title={`Bought (${got.length})`} right={<Pressable onPress={async () => { await api.post(`/mobile/groceries/${id}/clear`).catch(() => undefined); reload(); }}><T size={13} weight="600" color={colors.brandText}>Clear</T></Pressable>}>
                  {got.map((it) => row(it))}
                </Section>
              ) : null}
              {items.length ? (
                <Glass strong style={{ borderColor: `${GREEN}55` }}>
                  <T weight="800">{toBuy.length ? `Done shopping? ${toBuy.length} item${toBuy.length === 1 ? ' is' : 's are'} still to buy.` : done ? 'All done. Well shopped!' : ''}</T>
                  <T size={12} muted style={{ marginTop: 2, marginBottom: 10 }}>The list is kept in past lists. You can start a new one in this group, with anything not bought.</T>
                  <Button title="Shopping completed" icon="checkmark-done" busy={busy === 'complete'} onPress={complete} style={{ backgroundColor: GREEN, borderColor: GREEN }} />
                </Glass>
              ) : null}
            </>
          ) : (
            <Glass strong>
              <View style={{ alignItems: 'center', paddingVertical: 6 }}>
                <T size={40}>🎉</T>
                <T size={17} weight="800" style={{ marginTop: 6 }}>Shopping completed</T>
                {last ? <T size={13} muted style={{ textAlign: 'center', marginTop: 4 }}>{day(last.completed_at)}{last.completed_by ? ` by ${last.completed_by}` : ''} · {last.bought} bought{last.unavailable ? ` · ${last.unavailable} not available` : ''}{last.left ? ` · ${last.left} not bought` : ''}</T> : null}
              </View>
              <Button title="Start a new shopping list" icon="add-circle" busy={busy === 'start'} onPress={() => start()} style={{ marginTop: 12 }} />
              {last && last.unavailable + last.left > 0 ? (
                <Button title={`New list with the ${last.unavailable + last.left} not bought`} icon="refresh" kind="ghost" busy={busy === 'carry'} onPress={() => start(last.id)} style={{ marginTop: 8 }} />
              ) : null}
            </Glass>
          )}

          {data.list ? (
            <>
              <Section title="Add an item">
                <Glass>
                  <Field label="Item" value={f.name} onChangeText={(v) => setF({ ...f, name: v })} placeholder="Type any item, e.g. Kambu, Toor dal" maxLength={80} />
                  {known.length ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: -4, marginBottom: 8 }}>
                      {known.map((k) => (
                        <Pressable key={k.name} accessibilityRole="button" accessibilityLabel={`Use ${k.name}`} onPress={() => setF({ ...f, name: k.name, icon: f.icon || k.icon })}
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, backgroundColor: colors.brandSoft }}>
                          <T size={14}>{k.icon || '🛒'}</T><T size={13} weight="600">{k.name}</T>
                        </Pressable>
                      ))}
                    </View>
                  ) : f.name.trim() ? <T size={12} muted style={{ marginTop: -4, marginBottom: 8 }}>New item: a picture for it is found online and kept for next time.</T> : null}
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Field label="How much" value={f.qty} onChangeText={(v) => setF({ ...f, qty: v })} placeholder="1 kg" maxLength={30} style={{ flex: 1 }} />
                    <Field label="Message" value={f.message} onChangeText={(v) => setF({ ...f, message: v })} placeholder="Brand, size…" maxLength={200} style={{ flex: 2 }} />
                  </View>
                  <Pressable accessibilityRole="button" onPress={() => setMore(!more)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 }}>
                    <T size={13} weight="600" color={colors.brandText}>{more ? 'Hide icon and photo' : 'Choose an icon or photo'}</T>
                    <Icon name={more ? 'chevron-up' : 'chevron-down'} size={18} color={colors.brandText} />
                  </Pressable>
                  {more ? (
                    <>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 6 }}>
                        {ICONS.map((ic) => (
                          <Pressable key={ic} accessibilityRole="button" accessibilityLabel={`Icon ${ic}`} onPress={() => setF({ ...f, icon: f.icon === ic ? '' : ic })}
                            style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: f.icon === ic ? colors.brandText : colors.border }}>
                            <T size={22}>{ic}</T>
                          </Pressable>
                        ))}
                      </ScrollView>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 6 }}>
                        {photo ? <Image source={{ uri: photo }} style={{ width: 44, height: 44, borderRadius: 10 }} /> : null}
                        <Button title={photo ? 'Change photo' : 'Add a photo'} small kind="ghost" icon="camera" onPress={pick} />
                        <Button title="Google Drive" small kind="ghost" icon="add-to-drive" onPress={async () => { const u = await pickFromFiles(640); if (u) setPhoto(u); }} />
                        {photo ? <Button title="Remove" small kind="ghost" onPress={() => setPhoto(null)} /> : null}
                      </View>
                    </>
                  ) : null}
                  <Button title="Add to list" icon="add-circle" busy={busy === `add:${f.name}`} disabled={!f.name.trim()} onPress={() => add()} style={{ marginTop: 6 }} />
                </Glass>
              </Section>

              {lists.data?.saved.some((x) => !onList.has(x.name.toLowerCase())) ? (
                <Section title="Your items (one tap)">
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
                    {lists.data.saved.filter((s) => !onList.has(s.name.toLowerCase())).map((s) => (
                      <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={`Add ${s.name}`} onPress={() => add(s.name, s.icon ?? '', '')}
                        style={{ alignItems: 'center', width: 78, padding: 8, borderRadius: 16, borderWidth: 1, borderColor: colors.glassEdge, backgroundColor: colors.glassStrong }}>
                        {thumb(s, 40)}
                        <T size={12} numberOfLines={2} style={{ textAlign: 'center', marginTop: 4 }}>{s.name}</T>
                      </Pressable>
                    ))}
                  </ScrollView>
                </Section>
              ) : null}

              {lists.data?.basics.length ? (
                <Section title="Common items">
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingBottom: 10 }}>
                    {lists.data.basics.map((b, i) => (
                      <Pressable key={b.category} accessibilityRole="button" accessibilityState={{ selected: shelf === i }} onPress={() => setShelf(i)}
                        style={{ paddingHorizontal: 14, paddingVertical: 7, borderRadius: 18, backgroundColor: shelf === i ? colors.brand : colors.glassStrong, borderWidth: 1, borderColor: shelf === i ? colors.brand : colors.glassEdge }}>
                        <T size={13} weight="700" color={shelf === i ? '#FFFFFF' : colors.text}>{b.category}</T>
                      </Pressable>
                    ))}
                  </ScrollView>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {(lists.data.basics[shelf]?.items ?? []).map((b) => {
                      const has = onList.has(b.name.toLowerCase());
                      return (
                        <Pressable key={b.name} accessibilityRole="button" accessibilityLabel={has ? `${b.name} is on the list` : `Add ${b.name}`} disabled={has || !!busy} onPress={() => add(b.name, b.icon, '')}
                          style={{ width: '23%', minWidth: 74, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 4, borderRadius: 16, borderWidth: 1,
                            borderColor: has ? `${GREEN}66` : colors.glassEdge, backgroundColor: has ? `${GREEN}14` : colors.glassStrong }}>
                          <T size={28}>{b.icon}</T>
                          <T size={11} weight="600" numberOfLines={2} style={{ textAlign: 'center', marginTop: 4 }}>{b.name}</T>
                          {has ? <View style={{ position: 'absolute', top: 6, right: 6 }}><Icon name="checkmark-circle" size={16} color={GREEN} filled /></View> : null}
                        </Pressable>
                      );
                    })}
                  </View>
                </Section>
              ) : null}
            </>
          ) : null}

          {data.past.length ? (
            <Section title="Past lists">
              {data.past.map((p) => (
                <Glass key={p.id} padded={false} style={{ paddingHorizontal: 14, paddingVertical: 4 }}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`${p.title}, ${day(p.completed_at)}`} onPress={() => showPast(p)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
                    <View style={{ width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: `${GREEN}1F` }}><Icon name="history" size={20} color={GREEN} /></View>
                    <View style={{ flex: 1 }}>
                      <T weight="700">{p.title}</T>
                      <T size={12} muted>{day(p.completed_at)} · {p.bought} bought{p.unavailable ? ` · ${p.unavailable} not available` : ''}{p.left ? ` · ${p.left} not bought` : ''}</T>
                    </View>
                    <Icon name={open?.id === p.id ? 'chevron-up' : 'chevron-down'} size={20} color={colors.muted} />
                  </Pressable>
                  {open?.id === p.id ? <View style={{ paddingBottom: 6 }}>{open.items.map((it) => row(it, true))}</View> : null}
                </Glass>
              ))}
            </Section>
          ) : null}
        </>
      ) : null}
      <View style={{ height: 40 }} />
    </Screen>
  );
}

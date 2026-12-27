import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Chip, Empty, ErrorNote, Field, Glass, Loading, Screen, Section, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/useApi';

type Groups = { groups: { id: number; title: string; open: number; bought: number; unavailable: number; has_list: boolean; trips: number; last_trip: string | null; members: { id: number; name: string }[] }[]; can_manage: boolean };
type Family = { members: { id: number; name: string; owner: boolean }[] };

/** Grocery groups: shared lists with a title. The owner makes them and picks who is in each. */
export default function GroceryGroups({ header }: { header?: React.ReactNode } = {}) {
  const { colors } = useAuth();
  const { data, error, reload } = useApi<Groups>('/mobile/groceries');
  const fam = useApi<Family>(data?.can_manage ? '/mobile/family' : null);
  const [title, setTitle] = useState('');
  const [pick, setPick] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const make = async () => {
    setBusy(true); setMsg(null);
    try { const r = await api.post<{ message: string; id: number }>('/mobile/groceries', { title, members: pick }); setTitle(''); setPick([]); reload(); router.push({ pathname: '/grocery/[id]', params: { id: String(r.id) } }); }
    catch (e) { setMsg({ ok: false, text: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : String(e) }); } finally { setBusy(false); }
  };
  return (
    <Screen onRefresh={reload} header={header}>
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data ? (
        <>
          {data.groups.length === 0 ? <Glass><Empty icon="bag-handle-outline" title="No grocery lists yet" text={data.can_manage ? 'Make one below and add your family.' : 'The family owner adds you to a list.'} /></Glass> : null}
          {data.groups.map((g) => {
            const total = g.open + g.bought + g.unavailable;
            return (
              <Pressable key={g.id} accessibilityRole="button" accessibilityLabel={`${g.title}, ${g.open} to buy`} onPress={() => router.push({ pathname: '/grocery/[id]', params: { id: String(g.id) } })}>
                <Glass>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <LinearGradient colors={['#00A884', '#1B9BD1']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 50, height: 50, borderRadius: 17, alignItems: 'center', justifyContent: 'center' }}><T size={25}>🛒</T></LinearGradient>
                    <View style={{ flex: 1 }}>
                      <T size={16} weight="800">{g.title}</T>
                      <T size={12} muted>{g.has_list ? `${g.open} to buy · ${g.bought} bought${g.unavailable ? ` · ${g.unavailable} not available` : ''}` : 'Shopping completed · start a new list'}</T>
                      {g.trips ? <T size={11} muted>{g.trips} past list{g.trips === 1 ? '' : 's'}{g.last_trip ? ` · last ${new Date(g.last_trip).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''}</T> : null}
                    </View>
                    <View style={{ flexDirection: 'row' }}>
                      {g.members.slice(0, 4).map((m, i) => (
                        <View key={m.id} style={{ width: 28, height: 28, borderRadius: 14, marginLeft: i ? -8 : 0, borderWidth: 2, borderColor: colors.surface, alignItems: 'center', justifyContent: 'center', backgroundColor: ['#257de0', '#00b894', '#f47230', '#6a4ce2'][i % 4] }}>
                          <T size={11} weight="800" color="#FFFFFF">{m.name.slice(0, 1).toUpperCase()}</T>
                        </View>
                      ))}
                    </View>
                  </View>
                  {total ? (
                    <View style={{ flexDirection: 'row', height: 6, borderRadius: 3, overflow: 'hidden', marginTop: 12, backgroundColor: colors.neutralSoft }}>
                      <View style={{ flex: g.bought, backgroundColor: '#388E3C' }} />
                      <View style={{ flex: g.unavailable, backgroundColor: '#BA1A1A' }} />
                      <View style={{ flex: g.open }} />
                    </View>
                  ) : null}
                </Glass>
              </Pressable>
            );
          })}
          {data.can_manage ? (
            <Section title="New list">
              <Glass>
                <Field label="Title" value={title} onChangeText={setTitle} placeholder="e.g. Monthly groceries, Vegetables" maxLength={80} />
                {fam.data && fam.data.members.length > 1 ? (
                  <>
                    <T size={13} weight="600">Who can add to it</T>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{fam.data.members.filter((m) => !m.owner).map((m) => <Chip key={m.id} label={m.name} active={pick.includes(m.id)} onPress={() => setPick(pick.includes(m.id) ? pick.filter((x) => x !== m.id) : [...pick, m.id])} />)}</View>
                  </>
                ) : <T size={12} muted style={{ marginBottom: 8 }}>Invite your family in More → Family to share lists.</T>}
                {msg ? <T color={colors.danger} weight="600">{msg.text}</T> : null}
                <Button title="Make list" icon="add-circle-outline" busy={busy} disabled={!title.trim()} onPress={make} style={{ marginTop: 6 }} />
              </Glass>
            </Section>
          ) : null}
        </>
      ) : null}
      <View style={{ height: 70 }} />
    </Screen>
  );
}

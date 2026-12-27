import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { Button, Chip, Empty, ErrorNote, Field, Glass, Loading, Row, Screen, Section, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/useApi';

type Groups = { groups: { id: number; title: string; open: number; members: { id: number; name: string }[] }[]; can_manage: boolean };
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
          <Glass padded={false} style={{ paddingHorizontal: 14 }}>
            {data.groups.length === 0 ? <Empty icon="bag-handle-outline" title="No grocery lists yet" text={data.can_manage ? 'Make one below and add your family.' : 'The family owner adds you to a list.'} /> : data.groups.map((g) => (
              <Row key={g.id} icon="bag-handle-outline" title={g.title} subtitle={`${g.open} to buy · ${g.members.map((m) => m.name.split(' ')[0]).join(', ')}`} onPress={() => router.push({ pathname: '/grocery/[id]', params: { id: String(g.id) } })} />
            ))}
          </Glass>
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

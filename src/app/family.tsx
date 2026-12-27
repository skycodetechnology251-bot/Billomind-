import React, { useState } from 'react';
import { Platform, Share, View } from 'react-native';

import { Button, ErrorNote, Glass, IconButton, Loading, Screen, Section, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/useApi';

type Data = { members: { id: number; name: string; email: string; owner: boolean }[]; invites: { id: number; code: string; uses: number }[]; limits: Record<string, number | null>; plus: boolean };

/** Owner (personal account): family members, and invite codes to share. */
export default function Family() {
  const { colors } = useAuth();
  const { data, error, reload } = useApi<Data>('/mobile/family');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const invite = async () => {
    setBusy(true); setMsg(null);
    try {
      const r = await api.post<{ code: string; message: string }>('/mobile/family/invite');
      setMsg({ ok: true, text: r.message }); reload();
      const text = `Join our family on BilloMind: install the app, choose “Create a free account” → “I have a family invite code” and enter ${r.code}.`;
      if (Platform.OS !== 'web') await Share.share({ message: text });
    } catch (e) { setMsg({ ok: false, text: e instanceof ApiError ? e.message : String(e) }); } finally { setBusy(false); }
  };
  const remove = async (id: number) => { try { const r = await api.del<{ message: string }>(`/mobile/family/${id}`); setMsg({ ok: true, text: r.message }); reload(); } catch (e) { setMsg({ ok: false, text: String(e) }); } };
  const max = data?.limits.family;
  return (
    <Screen onRefresh={reload}>
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data ? (
        <>
          <Glass padded={false} style={{ paddingHorizontal: 14 }}>
            {data.members.map((m) => (
              <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line }}>
                <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: ['#257de0', '#00b894', '#f47230', '#6a4ce2', '#ee7fac'][m.id % 5] }}>
                  <T weight="800" color="#FFFFFF">{m.name.slice(0, 1).toUpperCase()}</T>
                </View>
                <View style={{ flex: 1 }}><T weight="700">{m.name}{m.owner ? ' (you)' : ''}</T><T size={12} muted>{m.email}</T></View>
                {m.owner ? null : <IconButton icon="close" label={`Remove ${m.name}`} size={18} onPress={() => remove(m.id)} />}
              </View>
            ))}
          </Glass>
          {max ? <T size={12} muted style={{ marginBottom: 8 }}>Free plan: up to {max} family members. Personal Plus has no limit.</T> : null}
          {msg ? <T color={msg.ok ? colors.good : colors.danger} weight="600" style={{ marginBottom: 8 }}>{msg.text}</T> : null}
          <Button title="Invite a family member" icon="person-add-outline" busy={busy} onPress={invite} />
          {data.invites.length ? (
            <Section title="Invite codes">
              <Glass>{data.invites.map((i) => <View key={i.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}><T weight="800" size={18}>{i.code}</T><T muted size={12}>used {i.uses}×</T></View>)}</Glass>
            </Section>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

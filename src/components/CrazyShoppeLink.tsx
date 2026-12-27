import React, { useState } from 'react';
import { View } from 'react-native';

import { Button, Glass, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApi } from '@/lib/useApi';

type State = { linked: boolean; store?: string; found?: { name: string; email: string | null } | null; email_confirmed?: boolean };

/**
 * Owner's home: when a CrazyShoppe store has the same email as this account, offer to link it. Linking switches on
 * online orders and price ideas in the app; disconnecting (More → CrazyShoppe) removes everything about the store.
 */
export function CrazyShoppeLink() {
  const { boot, colors, reload: reloadBoot } = useAuth();
  const owner = !!boot?.user.is_owner && !boot?.features.online_store && !boot?.features.personal;
  const { data, setData } = useApi<State>(owner ? '/mobile/crazyshoppe' : null, { check: 1 });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (!owner || !data?.found || data.linked) return msg ? <T color={msg.ok ? colors.good : colors.danger} weight="600" style={{ marginBottom: 10 }}>{msg.text}</T> : null;
  const link = async () => {
    setBusy(true); setMsg(null);
    try {
      const r = await api.post<{ message: string; linked?: boolean }>('/mobile/crazyshoppe/link');
      setMsg({ ok: true, text: r.message });
      if (r.linked) { setData({ linked: true }); await reloadBoot(); }
    } catch (e) { setMsg({ ok: false, text: e instanceof ApiError ? e.message : String(e) }); } finally { setBusy(false); }
  };
  return (
    <Glass style={{ borderColor: colors.cta }}>
      <T weight="800">Your CrazyShoppe store: {data.found.name}</T>
      <T size={13} muted style={{ marginTop: 2 }}>It uses your email{data.found.email ? ` (${data.found.email})` : ''}. Link it to get online orders, stock and products here.</T>
      {msg ? <T color={msg.ok ? colors.good : colors.danger} weight="600" style={{ marginTop: 6 }}>{msg.text}</T> : null}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        <Button title="Link my store" small icon="storefront-outline" busy={busy} onPress={link} />
        <Button title="Not now" small kind="ghost" onPress={() => setData({ linked: false, found: null })} />
      </View>
    </Glass>
  );
}

/** More → CrazyShoppe: disconnect (removes every detail of the store from BilloMind). */
export function CrazyShoppeDisconnect() {
  const { colors, reload } = useAuth();
  const [sure, setSure] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const go = async () => {
    try { const r = await api.del<{ message: string }>('/mobile/crazyshoppe'); setMsg(r.message); await reload(); } catch (e) { setMsg(String(e)); }
  };
  return (
    <View style={{ paddingVertical: 10 }}>
      {msg ? <T color={colors.good} weight="600">{msg}</T> : sure ? (
        <>
          <T size={13} style={{ marginBottom: 8 }}>This removes the store, its online orders, product links and price ideas from BilloMind. Bills and products stay.</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button title="Disconnect" small kind="danger" onPress={go} />
            <Button title="Cancel" small kind="ghost" onPress={() => setSure(false)} />
          </View>
        </>
      ) : <Button title="Disconnect CrazyShoppe" small kind="ghost" icon="close-circle-outline" onPress={() => setSure(true)} style={{ alignSelf: 'flex-start' }} />}
    </View>
  );
}

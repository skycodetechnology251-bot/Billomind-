import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, ErrorNote, Field, Glass, Loading, Screen, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { StaffRole, Team } from '@/lib/types';
import { useApi } from '@/lib/useApi';

/** Make or change your own role by ticking what it can do. Ready-made roles are shown read-only. */
export default function RoleForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, reload } = useApi<Team>('/mobile/team');
  const role = id && data ? data.roles.find((r) => String(r.id) === id) : undefined;
  if (error && !data) return <Screen><View style={{ height: 90 }} /><ErrorNote message={error} onRetry={reload} /></Screen>;
  if (!data) return <Screen><View style={{ height: 90 }} /><Loading /></Screen>;
  return <Form key={role?.id ?? 'new'} team={data} role={role} />;
}

function Form({ team, role }: { team: Team; role?: StaffRole }) {
  const { colors } = useAuth();
  const readOnly = !!role?.ready_made;
  const [name, setName] = useState(role?.name ?? '');
  const [ticks, setTicks] = useState<string[]>(role?.permissions ?? ['pos.use', 'sales.create', 'sales.view', 'products.view']);
  const [err, setErr] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const toggle = (k: string) => setTicks((t) => (t.includes(k) ? t.filter((x) => x !== k) : [...t, k]));

  const call = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    setErr(null);
    try {
      await fn();
      router.back();
    } catch (e) {
      setErr(e instanceof ApiError ? e : new ApiError(String(e), 0));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: role ? role.name : 'New role' }} />
      <View style={{ height: 90 }} />
      {readOnly ? <Glass><T size={13} muted>Ready-made roles can{"'"}t be changed. Make your own role to pick exactly what someone can do.</T></Glass> : (
        <Glass><Field label="Role name" value={name} onChangeText={setName} placeholder="e.g. Kitchen, Delivery, Store keeper" maxLength={40} error={err?.field('name')} /></Glass>
      )}
      <Glass padded={false} style={{ paddingHorizontal: 14 }}>
        {team.can.map((c, i) => {
          const on = ticks.includes(c.key);
          return (
            <Pressable key={c.key} disabled={readOnly} onPress={() => toggle(c.key)} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: readOnly }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderTopWidth: i ? 1 : 0, borderColor: colors.line }}>
              <View style={{ width: 24, height: 24, borderRadius: 7, borderWidth: on ? 0 : 1.5, borderColor: '#cbd5e1', backgroundColor: on ? colors.brand : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                {on ? <Ionicons name="checkmark" size={16} color="#fff" /> : null}
              </View>
              <T style={{ flex: 1, opacity: readOnly && !on ? 0.45 : 1 }}>{c.label}</T>
            </Pressable>
          );
        })}
      </Glass>
      {err?.field('permissions') ? <T size={12} color={colors.danger}>{err.field('permissions')}</T> : null}
      <T size={12} muted style={{ marginTop: 4, marginBottom: 10 }}>{team.owner_only}</T>
      {err && Object.keys(err.errors).length === 0 ? <ErrorNote message={err.message} /> : null}
      {!readOnly ? (
        <>
          <Button title={role ? 'Save' : 'Make role'} icon="checkmark" busy={busy === 'save'} disabled={!name.trim() || !ticks.length}
            onPress={() => call('save', () => (role ? api.put(`/mobile/roles/${role.id}`, { name, permissions: ticks }) : api.post('/mobile/roles', { name, permissions: ticks })))} />
          {role ? <Button kind="ghost" title="Remove role" icon="trash-outline" busy={busy === 'remove'} style={{ marginTop: 10 }} onPress={() => call('remove', () => api.del(`/mobile/roles/${role.id}`))} /> : null}
        </>
      ) : null}
      <View style={{ height: 40 }} />
    </Screen>
  );
}

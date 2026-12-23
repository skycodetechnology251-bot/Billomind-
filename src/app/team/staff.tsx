import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';

import { Button, Chip, ErrorNote, Field, Glass, Loading, Screen, Section, T, Toggle } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Staff, Team } from '@/lib/types';
import { useApi } from '@/lib/useApi';

/** Add or change one staff member: sign-in, role, branches; switch off or remove. */
export default function StaffForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, reload } = useApi<Team>('/mobile/team');
  const staff = id && data ? data.staff.find((s) => String(s.id) === id) : undefined;
  if (error && !data) return <Screen><View style={{ height: 90 }} /><ErrorNote message={error} onRetry={reload} /></Screen>;
  if (!data) return <Screen><View style={{ height: 90 }} /><Loading /></Screen>;
  return <Form key={staff?.id ?? 'new'} team={data} staff={staff} />;
}

function Form({ team, staff }: { team: Team; staff?: Staff }) {
  const { colors } = useAuth();
  const roles = team.roles.filter((r) => r.assignable);
  const [f, setF] = useState({
    name: staff?.name ?? '', email: staff?.email ?? '', phone: staff?.phone ?? '', password: '',
    role_id: staff?.role?.id ?? roles.find((r) => r.slug === 'cashier')?.id ?? roles[0]?.id ?? 0,
    branch_ids: staff?.branch_ids ?? team.branches.map((b) => b.id),
  });
  const [err, setErr] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [active, setActive] = useState(staff?.active ?? true);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const role = roles.find((r) => r.id === f.role_id);

  const call = async (key: string, fn: () => Promise<{ message: string }>, close = true, after?: () => void) => {
    setBusy(key);
    setErr(null);
    try {
      const r = await fn();
      after?.();
      if (close) router.back();
      else setNote(r.message);
    } catch (e) {
      setErr(e instanceof ApiError ? e : new ApiError(String(e), 0));
    } finally {
      setBusy(null);
    }
  };
  const body = { ...f, phone: f.phone || null, password: f.password || null, branch_ids: f.branch_ids };

  return (
    <Screen>
      <Stack.Screen options={{ title: staff ? staff.name : 'Add staff' }} />
      <View style={{ height: 90 }} />
      {note ? <Glass><T color={colors.good} weight="600">{note}</T></Glass> : null}
      <Glass>
        <Field label="Name" value={f.name} onChangeText={(v) => set({ name: v })} error={err?.field('name')} />
        <Field label="Email (they sign in with this)" value={f.email} onChangeText={(v) => set({ email: v })} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} error={err?.field('email')} />
        <Field label="Phone (optional)" value={f.phone} onChangeText={(v) => set({ phone: v })} keyboardType="phone-pad" error={err?.field('phone')} />
        <Field label={staff ? 'New password (leave blank to keep)' : 'Password'} value={f.password} onChangeText={(v) => set({ password: v })} secureTextEntry autoCapitalize="none"
          hint="At least 8 characters. Tell them yourself; they can't see it in the app." error={err?.field('password')} />
      </Glass>
      <Section title="Role">
        <Glass>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {roles.map((r) => <Chip key={r.id} label={r.name} active={f.role_id === r.id} onPress={() => set({ role_id: r.id })} />)}
          </View>
          {role ? <T size={12} muted>{role.permissions.map((p) => team.can.find((c) => c.key === p)?.label).filter(Boolean).join(' · ')}</T> : null}
          {err?.field('role_id') ? <T size={12} color={colors.danger}>{err.field('role_id')}</T> : null}
        </Glass>
      </Section>
      {team.branches.length > 1 ? (
        <Section title="Branches">
          <Glass>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {team.branches.map((b) => <Chip key={b.id} label={b.name} active={f.branch_ids.includes(b.id)}
                onPress={() => set({ branch_ids: f.branch_ids.includes(b.id) ? f.branch_ids.filter((x) => x !== b.id) : [...f.branch_ids, b.id] })} />)}
            </View>
          </Glass>
        </Section>
      ) : null}
      {err && Object.keys(err.errors).length === 0 ? <ErrorNote message={err.message} /> : null}
      <Button title={staff ? 'Save' : 'Add staff'} icon="checkmark" busy={busy === 'save'} style={{ marginTop: 14 }}
        disabled={!f.name || !f.email || (!staff && f.password.length < 8)}
        onPress={() => call('save', () => (staff ? api.put(`/mobile/team/${staff.id}`, body) : api.post('/mobile/team', body)))} />
      {staff ? (
        <Glass style={{ marginTop: 14 }}>
          <Toggle label="Can sign in" value={active} disabled={busy === 'status'}
            hint="Switching off signs them out at once on every phone."
            onChange={(v) => call('status', () => api.post(`/mobile/team/${staff.id}/status`, { active: v }), false, () => setActive(v))} />
          <Button kind="ghost" title="Remove" icon="trash-outline" busy={busy === 'remove'}
            onPress={() => call('remove', () => api.del(`/mobile/team/${staff.id}`))} />
          <T size={12} muted style={{ marginTop: 6 }}>Someone with bills is switched off instead, so their name stays on those bills.</T>
        </Glass>
      ) : null}
      <View style={{ height: 40 }} />
    </Screen>
  );
}

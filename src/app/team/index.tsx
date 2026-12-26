import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback } from 'react';
import { View } from 'react-native';

import { Badge, Button, ErrorNote, Glass, Loading, Screen, Section, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { dateTime } from '@/lib/money';
import { PressScale } from '@/lib/motion';
import type { Team } from '@/lib/types';
import { useApi } from '@/lib/useApi';

/** Staff and roles (shop owner only). */
export default function TeamScreen() {
  const { colors } = useAuth();
  const { data, error, loading, reload } = useApi<Team>('/mobile/team');
  // Back from adding or editing someone: show the change.
  useFocusEffect(useCallback(() => { reload(); }, [])); // eslint-disable-line react-hooks/exhaustive-deps
  const full = data && data.limit !== null && data.used >= data.limit;

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <View style={{ height: 90 }} />
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data ? (
        <>
          <Glass>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <Ionicons name="shield-checkmark-outline" size={20} color={colors.brandText} />
              <T size={13} style={{ flex: 1 }}>{data.owner_only}</T>
            </View>
          </Glass>

          <Section title={`Staff (${data.used}${data.limit !== null ? ' of ' + data.limit : ''})`}>
            {data.staff.map((s) => (
              <PressScale key={s.id} scaleTo={0.98} disabled={s.is_owner} accessibilityRole="button" accessibilityLabel={`${s.name}, ${s.role?.name ?? ''}`}
                onPress={() => router.push({ pathname: '/team/staff', params: { id: String(s.id) } })}>
                <Glass style={{ marginBottom: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: s.active ? colors.brandSoft : '#f1f5f9', alignItems: 'center', justifyContent: 'center' }}>
                      <T weight="800" color={s.active ? colors.brand : colors.muted}>{s.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()}</T>
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T weight="700" numberOfLines={1}>{s.name}</T>
                      <T size={12} muted numberOfLines={1}>{s.email}{s.last_seen ? ' · last used ' + dateTime(s.last_seen) : ''}</T>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <Badge label={s.is_owner ? 'Owner' : s.role?.name ?? 'No role'} tone={s.is_owner ? 'brand' : 'neutral'} />
                      {!s.active ? <Badge label="Switched off" tone="bad" /> : null}
                    </View>
                  </View>
                </Glass>
              </PressScale>
            ))}
            <Button title="Add staff" icon="person-add-outline" disabled={!!full} onPress={() => router.push('/team/staff')} />
            {full ? <T size={12} color={colors.warn} style={{ marginTop: 6 }}>Your plan allows {data.limit} users. Switch off someone who left, or upgrade the plan.</T> : null}
          </Section>

          <Section title="Roles">
            {data.roles.filter((r) => r.assignable).map((r) => (
              <PressScale key={r.id} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`Role ${r.name}`}
                onPress={() => router.push({ pathname: '/team/role', params: { id: String(r.id) } })}>
                <Glass style={{ marginBottom: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <T weight="700">{r.name}</T>
                      <T size={12} muted numberOfLines={2}>{r.permissions.map((p) => data.can.find((c) => c.key === p)?.label).filter(Boolean).join(' · ') || 'Nothing ticked'}</T>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      {r.ready_made ? <Badge label="Ready-made" /> : <Badge label="Yours" tone="brand" />}
                      <T size={11} muted>{r.people} {r.people === 1 ? 'person' : 'people'}</T>
                    </View>
                  </View>
                </Glass>
              </PressScale>
            ))}
            <Button title="Make a role" icon="add" kind="ghost" onPress={() => router.push('/team/role')} />
          </Section>
        </>
      ) : null}
      <View style={{ height: 40 }} />
    </Screen>
  );
}

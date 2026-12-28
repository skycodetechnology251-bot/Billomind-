import { router, Stack, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { shortRupees } from '@/components/goals';
import { Icon } from '@/components/Icon';
import { Badge, Button, Chip, Empty, ErrorNote, Loading, Screen, SearchBox, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { followUpText, STATUS_TONE, type LeadList } from '@/lib/leads';
import { Appear, PressScale } from '@/lib/motion';
import { useApi } from '@/lib/useApi';

const FILTERS: [string, string][] = [['active', 'Open'], ['due', 'To call back'], ['quoted', 'Quoted'], ['won', 'Won'], ['lost', 'Lost']];

/** Hardware shops: calls and enquiries to follow up — who, what they need, for which site, and when to call back. */
export default function Leads() {
  const { colors } = useAuth();
  const [status, setStatus] = useState('active');
  const [q, setQ] = useState('');
  const { data, error, loading, reload } = useApi<LeadList>('/mobile/leads', { status, q: q.trim() || undefined });
  useFocusEffect(useCallback(() => { reload(); }, [])); // eslint-disable-line react-hooks/exhaustive-deps
  const s = data?.summary;

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <Stack.Screen options={{ title: 'Leads and follow-ups' }} />
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
        <Tile label="Call back today" value={s ? String(s.due) : '—'} tone={s?.due ? colors.warn : undefined} onPress={() => setStatus('due')} />
        <Tile label="Open leads" value={s ? String(s.active) : '—'} onPress={() => setStatus('active')} />
        <Tile label="Expected" value={s ? shortRupees(s.pipeline) : '—'} />
      </View>
      <Button title="Add a lead" icon="person-add" onPress={() => router.push('/leads/new')} />
      <View style={{ marginTop: 12 }}>
        <SearchBox value={q} onChangeText={setQ} placeholder="Search name, phone, item or site" label="Search leads" />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }}>
        {FILTERS.map(([k, l]) => <Chip key={k} label={`${l}${data?.counts[k] !== undefined ? ` · ${data.counts[k]}` : ''}`} active={status === k} onPress={() => setStatus(k)} />)}
      </View>
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data && data.leads.length === 0 ? (
        <Empty icon="call" title={status === 'due' ? 'No one to call back today' : 'No leads here'} text="Add every enquiry — a phone call, a walk-in, a contractor — and set when to call back." />
      ) : null}
      {data?.leads.map((l, i) => {
        const fu = followUpText(l);
        return (
          <Appear key={l.id} delay={Math.min(i, 8) * 50}>
            <PressScale onPress={() => router.push({ pathname: '/leads/[id]', params: { id: l.id } })} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`${l.name}, ${l.status_label}${fu ? `, ${fu}` : ''}`}
              style={{ marginBottom: 10, borderRadius: 18, padding: 14, backgroundColor: colors.glassStrong, borderWidth: l.due ? 1.5 : 1, borderColor: l.due ? colors.warn : colors.glassEdge, boxShadow: colors.shadowSmall }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <T size={16} weight="800" numberOfLines={1} style={{ flexShrink: 1 }}>{l.name}</T>
                    <Badge label={l.status_label} tone={STATUS_TONE[l.status]} />
                  </View>
                  {l.need ? <T size={14} numberOfLines={2}>{l.need}</T> : null}
                  <T size={12} muted numberOfLines={1}>{[l.site, l.source_label].filter(Boolean).join(' · ')}</T>
                </View>
                {l.phone ? (
                  <Pressable onPress={() => Linking.openURL(`tel:${l.phone}`)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Call ${l.name}`}
                    style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.cta, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="call" size={20} color={colors.onCta} />
                  </Pressable>
                ) : null}
              </View>
              {fu || l.value ? (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.line }}>
                  <T size={12} weight="700" color={l.due ? colors.warn : colors.muted}>{fu ?? ''}</T>
                  {l.value ? <T size={13} weight="800">{shortRupees(l.value)}</T> : null}
                </View>
              ) : null}
            </PressScale>
          </Appear>
        );
      })}
      <View style={{ height: 40 }} />
    </Screen>
  );
}

function Tile({ label, value, tone, onPress }: { label: string; value: string; tone?: string; onPress?: () => void }) {
  const { colors } = useAuth();
  return (
    <PressScale onPress={onPress} disabled={!onPress} outerStyle={{ flex: 1 }} scaleTo={0.96} accessibilityRole={onPress ? 'button' : undefined}
      style={{ borderRadius: 16, padding: 12, backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: tone ?? colors.glassEdge, boxShadow: colors.shadowSmall }}>
      <T size={11} muted numberOfLines={1}>{label}</T>
      <T size={20} weight="800" color={tone} numberOfLines={1}>{value}</T>
    </PressScale>
  );
}

import { router, Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Button, Chip, Empty, ErrorNote, Loading, Screen, SearchBox, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { type DocKind, type DocRow, day, KIND_LABEL, MONO, pill } from '@/lib/documents';
import { rupees } from '@/lib/money';
import { PressScale } from '@/lib/motion';
import { useApi } from '@/lib/useApi';

type Data = { summary: { to_collect: number; overdue: number; month: number; open_quotes: number }; documents: DocRow[] };
type Kind = 'all' | DocKind;
type Status = '' | 'unpaid' | 'overdue' | 'paid' | 'draft';

/** Quotations, proforma invoices and invoices: search, filter by kind and status, open one, or make a new one. */
export default function Documents() {
  const params = useLocalSearchParams<{ kind?: Kind }>();
  const { colors, can } = useAuth();
  const [kind, setKind] = useState<Kind>(params.kind && ['invoice', 'quotation', 'proforma'].includes(params.kind) ? params.kind : 'all');
  const [status, setStatus] = useState<Status>('');
  const [q, setQ] = useState('');
  const query: Record<string, string> = { kind };
  if (status) query.status = status;
  if (q.trim()) query.q = q.trim();
  const { data, error, loading, reload } = useApi<Data>('/mobile/documents', query);
  const title = kind === 'quotation' ? 'Quotations' : kind === 'proforma' ? 'Proforma invoices' : kind === 'invoice' ? 'Invoices' : 'Invoices and quotations';

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data}>
      <Stack.Screen options={{ title }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <T size={24} weight="800" style={{ flex: 1 }}>{title}</T>
        {can('sales.create') ? (
          <Button title="Create" icon="add-circle" small onPress={() => router.push({ pathname: '/documents/new', params: { kind: kind === 'all' ? 'invoice' : kind } })} />
        ) : null}
      </View>

      {data ? (
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
          {[['To collect', data.summary.to_collect, colors.text], ['Overdue', data.summary.overdue, '#BA1A1A'], ['This month', data.summary.month, '#0D7A5F']].map(([l, v, c]) => (
            <View key={l as string} style={{ flex: 1, padding: 10, borderRadius: 14, backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: colors.glassEdge }}>
              <T size={11} muted weight="600">{l as string}</T>
              <T size={15} weight="800" color={c as string} numberOfLines={1}>{rupees(v as number, { decimals: false })}</T>
            </View>
          ))}
        </View>
      ) : null}

      <SearchBox value={q} onChangeText={setQ} placeholder="Search number, customer or phone" label="Search invoices and quotations" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 4, paddingBottom: 4 }}>
        {(['all', 'invoice', 'quotation', 'proforma'] as Kind[]).map((k) => (
          <Chip key={k} label={k === 'all' ? `All${data && kind === 'all' ? ` (${data.documents.length})` : ''}` : `${KIND_LABEL[k as DocKind]}s`} active={kind === k} onPress={() => { setKind(k); setStatus(''); }} />
        ))}
      </ScrollView>
      {kind === 'all' || kind === 'invoice' ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 4, paddingBottom: 8 }}>
          {([['', 'Any status'], ['unpaid', 'Unpaid'], ['overdue', 'Overdue'], ['paid', 'Paid'], ['draft', 'Draft']] as [Status, string][]).map(([k, l]) => (
            <Chip key={k || 'any'} label={l} active={status === k} onPress={() => setStatus(k)} />
          ))}
        </ScrollView>
      ) : null}

      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data && data.documents.length === 0 ? (
        <Empty icon="document-text-outline" title={q || status ? 'Nothing found' : `No ${title.toLowerCase()} yet`} text={can('sales.create') ? 'Tap Create to make one.' : undefined} />
      ) : null}

      {data?.documents.map((d) => {
        const p = pill(d.state, d.due_date);
        const when = d.state === 'paid' || !d.due_date ? day(d.issue_date) : `Due ${day(d.due_date)}`;
        return (
          <PressScale key={d.id} accessibilityRole="button" accessibilityLabel={`${d.label} ${d.number}, ${d.client ?? ''}, ${rupees(d.total)}, ${p.text}`} scaleTo={0.98}
            onPress={() => router.push({ pathname: '/documents/[id]', params: { id: String(d.id) } })}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, marginBottom: 10, borderRadius: 18, backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: colors.glassEdge, boxShadow: colors.shadow }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T size={16} weight="800" numberOfLines={1}>{d.client || 'Customer'}</T>
              <T size={12} muted numberOfLines={1} style={{ fontFamily: MONO, marginTop: 3 }}>{d.number} · {d.label} · {when}</T>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 5 }}>
              <T size={17} weight="800">{rupees(d.total)}</T>
              <View style={{ paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10, backgroundColor: p.bg }}><T size={11} weight="700" color={p.fg}>{p.text}</T></View>
            </View>
          </PressScale>
        );
      })}
      <View style={{ height: 24 }} />
      {can('sales.create') ? (
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/documents/new', params: { kind: kind === 'all' ? 'invoice' : kind } })}
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8 }}>
          <Icon name="add-circle" size={18} color={colors.brandText} /><T weight="700" color={colors.brandText}>New {kind === 'all' ? 'invoice' : KIND_LABEL[kind].toLowerCase()}</T>
        </Pressable>
      ) : null}
    </Screen>
  );
}

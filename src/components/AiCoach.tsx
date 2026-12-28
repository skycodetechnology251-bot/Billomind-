import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Progress, shortRupees } from '@/components/goals';
import { Icon } from '@/components/Icon';
import { Button, ErrorNote, T } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Appear } from '@/lib/motion';

export type CoachReport = {
  period: string; summary: string; wins: string[]; watch: string[]; actions: { title: string; why: string }[];
  budget: { category: string; spent: number; limit: number }[]; source: 'ai' | 'rules'; note?: string | null; used: number; limit: number | null;
};

/**
 * The AI coach card: a button that asks for the report, then the report itself — summary, what went well, what to
 * watch, numbered steps, and (personal) a suggested budget. Shops: steps to sell more; families: to spend less and save.
 */
export function CoachCard({ kind, body, auto, title, intro }: {
  kind: 'sales' | 'money'; body: Record<string, string | undefined>; auto?: boolean; title: string; intro: string;
}) {
  const { colors } = useAuth();
  const [got, setGot] = useState<{ key: string; report: CoachReport } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = JSON.stringify(body);
  const ask = async () => {
    setBusy(true); setError(null);
    try {
      const r = await api.post<{ report: CoachReport }>(`/mobile/ai/${kind}`, body);
      setGot({ key, report: r.report });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  // Opened from "AI sales coach" on the home screen: ask straight away.
  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => { void ask(); }, 50);
    return () => clearTimeout(t);
  }, [auto]); // eslint-disable-line react-hooks/exhaustive-deps
  const report = got?.report ?? null;
  const stale = !!got && got.key !== key;

  return (
    <View style={{ borderRadius: 20, overflow: 'hidden', marginBottom: 12, backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: colors.glassEdge, boxShadow: colors.shadow }}>
      <LinearGradient colors={colors.barGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="sparkles" size={21} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <T size={16} weight="800" color="#FFFFFF">{title}</T>
            <T size={12} color="#FFFFFF" style={{ opacity: 0.9 }}>{report && !stale ? report.period : intro}</T>
          </View>
        </View>
        {!report || stale ? (
          <View style={{ marginTop: 12 }}>
            <Button title={busy ? 'Reading your figures…' : stale ? 'Ask again for this period' : 'Ask the AI coach'} icon="sparkles" busy={busy} onPress={ask}
              kind="ghost" style={{ backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }} />
          </View>
        ) : null}
      </LinearGradient>
      {busy && report ? <View style={{ padding: 12, alignItems: 'center' }}><ActivityIndicator color={colors.brand} /></View> : null}
      {error ? <View style={{ padding: 12 }}><ErrorNote message={error} onRetry={ask} /></View> : null}
      {report && !stale ? (
        <Appear delay={40}>
          <View style={{ padding: 16, gap: 12 }}>
            {report.note ? <View style={{ borderRadius: 12, padding: 10, backgroundColor: colors.accentSoft }}><T size={13} color={colors.accentText}>{report.note}</T></View> : null}
            <T size={15} style={{ lineHeight: 22 }}>{report.summary}</T>
            {report.wins.length ? <List title="Going well" icon="checkmark-circle" tone={colors.good} items={report.wins} /> : null}
            {report.watch.length ? <List title="Watch" icon="alert-circle" tone={colors.warn} items={report.watch} /> : null}
            {report.actions.length ? (
              <View style={{ gap: 10 }}>
                <T weight="800">Do this next</T>
                {report.actions.map((a, i) => (
                  <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.cta, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
                      <T size={12} weight="800" color={colors.onCta}>{i + 1}</T>
                    </View>
                    <View style={{ flex: 1 }}>
                      <T weight="700">{a.title}</T>
                      {a.why ? <T size={13} muted>{a.why}</T> : null}
                    </View>
                  </View>
                ))}
              </View>
            ) : null}
            {report.budget.length ? (
              <View style={{ gap: 10 }}>
                <T weight="800">Suggested monthly budget</T>
                {report.budget.map((b) => (
                  <View key={b.category} accessible accessibilityLabel={`${b.category}: spent ${shortRupees(b.spent)} of ${shortRupees(b.limit)}`}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                      <T size={13} weight="600">{b.category}</T>
                      <T size={13} weight="700" color={b.spent > b.limit ? colors.danger : colors.text}>{shortRupees(b.spent)} of {shortRupees(b.limit)}</T>
                    </View>
                    <Progress pct={b.limit ? (b.spent / b.limit) * 100 : 0} color={b.spent > b.limit ? colors.danger : colors.cta} track={colors.line} height={8} />
                  </View>
                ))}
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 }}>
              <T size={11} muted style={{ flex: 1 }}>
                {report.source === 'ai' ? '✨ Written by AI from your totals' : 'BilloMind tips from your totals'}
                {report.limit !== null ? ` · ${report.used} of ${report.limit} AI reports this month` : ''}
              </T>
              <Button title="Refresh" small kind="ghost" icon="refresh" onPress={ask} disabled={busy} />
            </View>
            <T size={11} muted>Advice only. Customer names and phone numbers are never sent to the AI.</T>
          </View>
        </Appear>
      ) : null}
    </View>
  );
}

function List({ title, icon, tone, items }: { title: string; icon: 'checkmark-circle' | 'alert-circle'; tone: string; items: string[] }) {
  return (
    <View style={{ gap: 6 }}>
      <T weight="800" color={tone}>{title}</T>
      {items.map((w, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
          <Icon name={icon} size={17} color={tone} />
          <T size={14} style={{ flex: 1 }}>{w}</T>
        </View>
      ))}
    </View>
  );
}

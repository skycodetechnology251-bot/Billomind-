import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import React, { useMemo, useState } from 'react';
import { Platform, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { MoneySheet } from '@/components/personal/MoneySheet';
import { Button, Chip, Empty, ErrorNote, Glass, IconButton, Loading, Screen, T, TopBar } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { rupees } from '@/lib/money';
import { useApi } from '@/lib/useApi';

type Line = { id: number; date: string; kind: 'income' | 'expense'; category: string; amount: number; method: string; note: string | null; paid_to: string | null; by: string | null; receipt: boolean; balance: number };
type Statement = { month: string; label: string; opening: number; closing: number; income: number; spent: number; lines: Line[] };
const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const day = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

/** Personal accounts: the month's statement — opening balance, every entry with the balance after it, closing balance. */
export default function StatementScreen() {
  const { boot, colors } = useAuth();
  const [month, setMonth] = useState(ym(new Date()));
  const [kind, setKind] = useState<'all' | 'income' | 'expense'>('all');
  const [sheet, setSheet] = useState<'income' | 'expense' | null>(null);
  const { data, error, loading, reload } = useApi<Statement>('/mobile/money/statement', { month, kind: kind === 'all' ? undefined : kind });
  const shift = (n: number) => { const [y, m] = month.split('-').map(Number); setMonth(ym(new Date(y, m - 1 + n, 1))); };
  const groups = useMemo(() => {
    const g: { date: string; lines: Line[] }[] = [];
    for (const l of data?.lines ?? []) { const last = g[g.length - 1]; if (last && last.date === l.date) last.lines.push(l); else g.push({ date: l.date, lines: [l] }); }
    return g;
  }, [data]);

  const share = async () => {
    if (!data) return;
    const rows = [...data.lines].reverse().map((l) => `<tr><td>${esc(l.date.split('-').reverse().join('/'))}</td><td>${esc(l.category)}${l.note ? `<br><small>${esc(l.note)}</small>` : ''}</td>
      <td class="r">${l.kind === 'income' ? rupees(l.amount) : ''}</td><td class="r">${l.kind === 'expense' ? rupees(l.amount) : ''}</td><td class="r">${rupees(l.balance)}</td></tr>`).join('');
    const html = `<html><head><meta charset="utf-8"><style>body{font-family:sans-serif;padding:24px;color:#1B2540}h1{color:#CF2C44;margin:0}table{width:100%;border-collapse:collapse;margin-top:16px;font-size:12px}
      th{background:#FF3654;color:#fff;text-align:left;padding:6px}td{padding:6px;border-bottom:1px solid #F1DDCD}.r{text-align:right}small{color:#666}.sum{display:flex;gap:24px;margin-top:10px}</style></head><body>
      <h1>Statement · ${esc(data.label)}</h1><p>${esc(boot?.user.name ?? '')}</p>
      <div class="sum"><div>Opening<br><b>${rupees(data.opening)}</b></div><div>Money in<br><b>${rupees(data.income)}</b></div><div>Money out<br><b>${rupees(data.spent)}</b></div><div>Closing<br><b>${rupees(data.closing)}</b></div></div>
      <table><tr><th>Date</th><th>Details</th><th class="r">In</th><th class="r">Out</th><th class="r">Balance</th></tr>${rows}</table><p><small>Made with BilloMind</small></p></body></html>`;
    if (Platform.OS === 'web') { await Print.printAsync({ html }); return; }
    const { uri } = await Print.printToFileAsync({ html });
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: `Statement ${data.label}`, UTI: 'com.adobe.pdf' });
  };

  return (
    <Screen onRefresh={reload} refreshing={loading && !!data} header={<TopBar title="Statement" subtitle="Every rupee in and out" />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
        <IconButton icon="arrow-back" label="Previous month" onPress={() => shift(-1)} />
        <T weight="800" size={16}>{data?.label ?? ''}</T>
        <IconButton icon="chevron-forward" label="Next month" onPress={() => shift(1)} />
      </View>
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data ? (
        <>
          <Glass>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {[['Opening', data.opening, colors.muted], ['In', data.income, colors.good], ['Out', data.spent, colors.cta], ['Closing', data.closing, colors.text]].map(([l, v, c]) => (
                <View key={String(l)} style={{ alignItems: 'center', flex: 1 }}>
                  <T size={11} muted>{String(l)}</T>
                  <T size={15} weight="800" color={String(c)}>{rupees(Number(v), { decimals: false })}</T>
                </View>
              ))}
            </View>
          </Glass>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
            <Chip label="All" active={kind === 'all'} onPress={() => setKind('all')} />
            <Chip label="Money in" active={kind === 'income'} onPress={() => setKind('income')} />
            <Chip label="Money out" active={kind === 'expense'} onPress={() => setKind('expense')} />
            <View style={{ flex: 1 }} />
            <IconButton icon="share" label="Share as PDF" onPress={share} />
          </View>
          {groups.length === 0 ? <Empty icon="receipt-outline" title="No entries" text="Tap Money in or Money out to add one." /> : null}
          {groups.map((g) => (
            <View key={g.date} style={{ marginBottom: 6 }}>
              <T size={12} weight="700" muted style={{ marginTop: 6, marginBottom: 4, textTransform: 'uppercase' }}>{day(g.date)}</T>
              <Glass padded={false} style={{ paddingHorizontal: 14 }}>
                {g.lines.map((l, i) => (
                  <View key={l.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
                    <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: l.kind === 'income' ? 'rgba(56,142,60,0.12)' : colors.brandSoft }}>
                      <Icon name={l.kind === 'income' ? 'arrow-down' : 'arrow-up'} size={16} color={l.kind === 'income' ? colors.good : colors.cta} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <T weight="700">{l.category}{l.receipt ? ' 📎' : ''}</T>
                      <T size={12} muted numberOfLines={1}>{[l.note, l.paid_to, l.by].filter(Boolean).join(' · ') || (l.kind === 'income' ? 'Money in' : 'Money out')}</T>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <T weight="800" color={l.kind === 'income' ? colors.good : colors.text}>{l.kind === 'income' ? '+' : '−'}{rupees(l.amount, { decimals: false })}</T>
                      {kind === 'all' ? <T size={11} muted>Bal {rupees(l.balance, { decimals: false })}</T> : null}
                    </View>
                  </View>
                ))}
              </Glass>
            </View>
          ))}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
            <Button title="Money in" icon="add-circle-outline" kind="ghost" onPress={() => setSheet('income')} style={{ flex: 1 }} />
            <Button title="Money out" icon="remove" onPress={() => setSheet('expense')} style={{ flex: 1 }} />
          </View>
        </>
      ) : null}
      <View style={{ height: 70 }} />
      <MoneySheet kind={sheet} onClose={() => setSheet(null)} onSaved={reload} />
    </Screen>
  );
}

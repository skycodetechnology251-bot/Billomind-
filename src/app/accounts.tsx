import React, { useState } from 'react';
import { View } from 'react-native';

import { Pie, slices } from '@/components/personal/Pie';
import { Chip, ErrorNote, Glass, Loading, Screen, Section, T } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { rupees } from '@/lib/money';
import { useApi } from '@/lib/useApi';

type Data = {
  pl: { income: number; sales: number; invoices: number; cogs: number; gross_profit: number; expenses: Record<string, number>; expenses_total: number; net_profit: number };
  bs: { as_of: string; assets: Record<string, number>; liabilities: Record<string, number>; total_assets: number; capital: number };
  gst: { output: { taxable: number; cgst: number; sgst: number; igst: number }; output_tax: number; input_tax: number; net: number };
};
const iso = (d: Date) => d.toISOString().slice(0, 10);
const RANGES: [string, () => [string, string]][] = [
  ['This month', () => { const d = new Date(); return [iso(new Date(d.getFullYear(), d.getMonth(), 1)), iso(d)]; }],
  ['Last month', () => { const d = new Date(); return [iso(new Date(d.getFullYear(), d.getMonth() - 1, 1)), iso(new Date(d.getFullYear(), d.getMonth(), 0))]; }],
  ['This year', () => { const d = new Date(); const fy = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; return [iso(new Date(fy, 3, 1)), iso(d)]; }],
];

function Line({ label, value, bold, minus }: { label: string; value: number; bold?: boolean; minus?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 }}>
      <T size={bold ? 15 : 14} weight={bold ? '700' : undefined} style={{ flex: 1 }}>{label}</T>
      <T size={bold ? 15 : 14} weight={bold ? '800' : '600'}>{minus ? '− ' : ''}{rupees(value)}</T>
    </View>
  );
}

/** Owner: Profit & Loss, Balance sheet and GST (GSTR-1 JSON and Tally export are on the website). */
export default function Accounts() {
  const { colors } = useAuth();
  const [r, setR] = useState(0);
  const [from, to] = RANGES[r][1]();
  const { data, error, reload } = useApi<Data>('/mobile/accounts', { from, to });
  return (
    <Screen onRefresh={reload}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{RANGES.map(([l], i) => <Chip key={l} label={l} active={r === i} onPress={() => setR(i)} />)}</View>
      {error && !data ? <ErrorNote message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data ? (
        <>
          <Section title="Profit & Loss">
            <Glass>
              <Line label="Income (before GST)" value={data.pl.income} bold />
              <Line label="Cost of goods sold" value={data.pl.cogs} minus />
              <Line label="Gross profit" value={data.pl.gross_profit} bold />
              {Object.entries(data.pl.expenses).map(([k, v]) => <Line key={k} label={'  ' + k} value={v} minus />)}
              <View style={{ borderTopWidth: 1, borderTopColor: colors.line, marginTop: 4 }} />
              <Line label={data.pl.net_profit < 0 ? 'Net loss' : 'Net profit'} value={data.pl.net_profit} bold />
            </Glass>
            {(() => {
              const split = { 'Cost of goods': data.pl.cogs, ...data.pl.expenses, ...(data.pl.net_profit > 0 ? { Profit: data.pl.net_profit } : {}) };
              const sum = Object.values(split).reduce((t, v) => t + Math.max(0, v), 0);
              return sum > 0 ? (
                <Glass>
                  <T weight="700" style={{ marginBottom: 8 }}>{data.pl.net_profit > 0 ? 'Where each rupee of income went' : 'What it cost'}</T>
                  <Pie data={slices(split, colors.dark)} total={sum} centreLabel={data.pl.net_profit > 0 ? 'Income' : 'Costs'} />
                </Glass>
              ) : null;
            })()}
          </Section>
          <Section title="Balance sheet">
            <Glass>
              {Object.entries(data.bs.assets).map(([k, v]) => <Line key={k} label={k} value={v} />)}
              <Line label="Total assets" value={data.bs.total_assets} bold />
              {Object.entries(data.bs.liabilities).map(([k, v]) => <Line key={k} label={k} value={v} minus />)}
              <Line label="Owner's capital" value={data.bs.capital} bold />
            </Glass>
          </Section>
          <Section title="GST">
            <Glass>
              <Line label="Taxable sales" value={data.gst.output.taxable} />
              <Line label="Output GST" value={data.gst.output_tax} />
              <Line label="Input GST (expenses)" value={data.gst.input_tax} minus />
              <Line label={data.gst.net < 0 ? 'Credit to carry forward' : 'GST to pay'} value={Math.abs(data.gst.net)} bold />
              <T size={12} muted style={{ marginTop: 6 }}>GSTR-1 JSON and the Tally export are on the website: Accounts and GST.</T>
            </Glass>
          </Section>
        </>
      ) : null}
    </Screen>
  );
}

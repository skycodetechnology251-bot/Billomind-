import { router } from 'expo-router';
import Constants from 'expo-constants';
import React from 'react';
import { View } from 'react-native';

import { CrazyShoppeDisconnect } from '@/components/CrazyShoppeLink';
import { Button, Chip, Glass, Row, Screen, Section, T, Toggle, TopBar } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { setAddSound, useAddSound } from '@/lib/sound';
import { setAppearance, useAppearance, type Appearance } from '@/lib/theme';

const APPEARANCES: [Appearance, string][] = [['light', 'Light'], ['dark', 'Dark'], ['system', 'Same as phone']];

export default function More() {
  const { boot, can, signOut } = useAuth();
  const f = boot?.features;
  const personal = !!f?.personal;
  const appearance = useAppearance();
  const sound = useAddSound();
  return (
    <Screen header={<TopBar title="More" subtitle={boot?.business.name} />}>
      {personal ? (
        <Section title="Home">
          <Glass padded={false} style={{ paddingHorizontal: 14 }}>
            <Row icon="receipt-outline" title="Money book" subtitle="All income and expenses, with bills attached" onPress={() => router.push('/expenses')} />
            <Row icon="bag-handle-outline" title="Grocery lists" subtitle="Shared with your family" onPress={() => router.push('/(tabs)/groceries')} />
            {boot?.user.is_owner ? <Row icon="people-outline" title="Family" subtitle="Invite family members to join" onPress={() => router.push('/family')} /> : null}
            {boot?.user.is_owner ? <Row icon="alarm-outline" title="Reminders" subtitle="Rent, EMI, bills to pay" onPress={() => router.push('/reminders')} /> : null}
            {can('billing.manage') ? <Row icon="card-outline" title="Personal Plus" subtitle="No limits · pay with Razorpay" onPress={() => router.push('/billing')} /> : null}
            {boot?.user.is_owner ? <Row icon="backup" title="Backup" subtitle="Save to your Google Drive or this phone · restore" onPress={() => router.push('/backup')} /> : null}
          </Glass>
        </Section>
      ) : (
        <>
      <Section title="Business">
        <Glass padded={false} style={{ paddingHorizontal: 14 }}>
          {can('sales.view') ? <Row icon="people-outline" title="Customers" subtitle={f?.it_services ? 'Shoppers and service clients with dues' : 'Who buys from you'} onPress={() => router.push('/customers')} /> : null}
          {can('sales.view') ? <Row icon="hourglass" title="Customer dues" subtitle="Pay-later bills · take payment, remind on WhatsApp" onPress={() => router.push('/dues')} /> : null}
          {can('expenses.manage') ? <Row icon="receipt-outline" title="Expenses" subtitle="Rent, salaries, bills — for Profit & Loss" onPress={() => router.push('/expenses')} /> : null}
          {boot?.user.is_owner ? <Row icon="trending-up-outline" title="Accounts and GST" subtitle="Profit & Loss, Balance sheet, GST to pay" onPress={() => router.push('/accounts')} /> : null}
          {can('stock.adjust') && !f?.it_services ? <Row icon="cube-outline" title="Godowns" subtitle="Stock in store rooms; move it to the shop" onPress={() => router.push('/godowns')} /> : null}
          {can('sales.refund') ? <Row icon="trash-outline" title="Recycle bin" subtitle="Bring back cancelled bills and deleted drafts" onPress={() => router.push('/bin')} /> : null}
          {boot?.user.is_owner ? <Row icon="alarm-outline" title="Reminders" subtitle="Your reminders, GST dates, plan, quotation follow-ups" onPress={() => router.push('/reminders')} /> : null}
          {boot?.user.is_owner ? <Row icon="stats-chart-outline" title="Reports" subtitle="Sales, GST, top items, payments" onPress={() => router.push('/reports')} /> : null}
          {f?.it_services && can('sales.view') ? <Row icon="refresh-circle-outline" title="Renewals" subtitle="Domains, hosting, SSL due soon" onPress={() => router.push('/renewals')} /> : null}
        </Glass>
      </Section>
      {f?.online_store ? (
        <Section title="CrazyShoppe">
          <Glass padded={false} style={{ paddingHorizontal: 14 }}>
            {can('sales.view') ? <Row icon="bag-handle-outline" title="Online orders" subtitle="Pack, ship and track website orders" onPress={() => router.push('/online')} /> : null}
            {boot?.user.is_owner ? <CrazyShoppeDisconnect /> : null}
            {can('products.manage') ? <Row icon="sparkles-outline" title="Price ideas" subtitle="Other sellers' prices for the same product" onPress={() => router.push('/price-ideas')} /> : null}
          </Glass>
        </Section>
      ) : null}
      {boot?.user.is_owner || can('billing.manage') ? (
        <Section title="Owner">
          <Glass padded={false} style={{ paddingHorizontal: 14 }}>
            {can('billing.manage') ? <Row icon="card-outline" title="Plan and billing" subtitle="Your BilloMind plan · pay or renew with Razorpay" onPress={() => router.push('/billing')} /> : null}
            {boot?.user.is_owner ? <Row icon="people-circle-outline" title="Staff and roles" subtitle="Add staff, choose what each role can do" onPress={() => router.push('/team')} /> : null}
            {boot?.user.is_owner ? <Row icon="calendar" title="Attendance and payroll" subtitle="Mark attendance, pay salaries" onPress={() => router.push('/payroll')} /> : null}
            {boot?.user.is_owner ? <Row icon="card-outline" title="Business card" subtitle="Share your digital visiting card" onPress={() => router.push('/card')} /> : null}
            {boot?.user.is_owner ? <Row icon="backup" title="Backup" subtitle="Save to your Google Drive or this phone · restore" onPress={() => router.push('/backup')} /> : null}
          </Glass>
        </Section>
      ) : null}
        </>
      )}
      <Section title="This phone">
        <Glass padded={false} style={{ paddingHorizontal: 14 }}>
          <Row icon="print-outline" title="Printer" subtitle="Bluetooth receipt printer, paper size, auto-print" onPress={() => router.push('/printer')} />
          <View style={{ paddingVertical: 12 }} accessibilityLabel="Appearance">
            <T weight="600">Appearance</T>
            <T size={12} muted style={{ marginTop: 2, marginBottom: 10 }}>Colours are set for your type of business by BilloMind.</T>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              {APPEARANCES.map(([key, label]) => <Chip key={key} label={label} active={appearance === key} onPress={() => setAppearance(key)} />)}
            </View>
          </View>
          <Toggle label="Sound when adding items" hint="A soft pop as an item goes on the bill (follows the silent switch)" value={sound} onChange={setAddSound} />
        </Glass>
      </Section>
      <Section title="BilloMind">
        <Glass padded={false} style={{ paddingHorizontal: 14 }}>
          <Row icon="info-outline" title="About us" subtitle="Who we are and how to reach us" onPress={() => router.push('/about')} />
        </Glass>
      </Section>
      <Section title="Account">
        <Glass>
          <T weight="700">{boot?.user.name}</T>
          <T muted size={13}>{boot?.user.email}</T>
          <T muted size={12} style={{ marginTop: 6 }}>BilloMind {boot?.server_version} · app {Constants.expoConfig?.version}</T>
          <Button title="Sign out" kind="ghost" icon="log-out-outline" onPress={signOut} style={{ marginTop: 12 }} />
        </Glass>
      </Section>
      <View style={{ height: 70 }} />
    </Screen>
  );
}

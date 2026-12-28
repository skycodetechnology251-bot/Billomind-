import { router } from 'expo-router';
import Constants from 'expo-constants';
import React, { useState } from 'react';
import { View } from 'react-native';

import { TablesCountSheet } from '@/components/CafeMenu';
import { CrazyShoppeDisconnect } from '@/components/CrazyShoppeLink';
import { Button, Chip, Glass, Row, Screen, Section, T, Toggle, TopBar } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { setAddSound, useAddSound } from '@/lib/sound';
import { setAppearance, useAppearance, type Appearance } from '@/lib/theme';

const APPEARANCES: [Appearance, string][] = [['light', 'Light'], ['dark', 'Dark'], ['system', 'Same as phone']];

export default function More() {
  const { boot, can, signOut } = useAuth();
  const f = boot?.features;
  const [tablesOpen, setTablesOpen] = useState(false);
  const types = boot?.business.types ?? [];
  const owner = !!boot?.user.is_owner;
  // As on the website: an IT business only works with invoices; a café or restaurant (and no shop) has a menu.
  const it = types.length > 0 && types.every((t) => t === 'it_services');
  const invoicing = types.includes('it_services');
  const menu = types.some((t) => t === 'cafe' || t === 'restaurant') && !types.some((t) => ['retail', 'grocery', 'garments', 'pharmacy', 'hardware'].includes(t));
  // Pages the app has no screen of its own for yet open inside the app (signed in), never in the browser.
  const go = (path: string, title: string) => router.push({ pathname: '/web', params: { path, title } });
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
      {/* The same sections as the website's menu for this kind of business; pages only on the website open there, signed in. */}
      <Section title={it ? 'Invoicing' : 'Selling'}>
        <Glass padded={false} style={{ paddingHorizontal: 14 }}>
          {invoicing && can('sales.view') ? <Row icon="request-quote" title="Quotations" subtitle="Send quotes, follow up, turn into invoices" onPress={() => router.push({ pathname: '/documents', params: { kind: 'quotation' } })} /> : null}
          {invoicing && can('sales.view') ? <Row icon="receipt-outline" title="Proforma invoices" subtitle="Advance bills before the work starts" onPress={() => router.push({ pathname: '/documents', params: { kind: 'proforma' } })} /> : null}
          {invoicing && can('sales.view') ? <Row icon="document-text-outline" title="Invoices" subtitle="GST invoices for clients" onPress={() => router.push({ pathname: '/documents', params: { kind: 'invoice' } })} /> : null}
          {!invoicing && can('sales.view') ? <Row icon="request-quote" title="Quotations and invoices" subtitle="Quotes and GST invoices for bigger orders" onPress={() => router.push('/documents')} /> : null}
          {f?.online_store && can('sales.view') ? <Row icon="bag-handle-outline" title="Online orders" subtitle="Pack, ship and track website orders" onPress={() => router.push('/online')} /> : null}
          {f?.hardware && can('customers.manage') ? <Row icon="call" title="Leads and follow-ups" subtitle="Calls and enquiries · who to call back" onPress={() => router.push('/leads')} /> : null}
          {can('sales.view') ? <Row icon="people-outline" title={invoicing ? 'Clients and customers' : 'Customers'} subtitle={invoicing ? 'Service clients and shoppers, with dues' : 'Who buys from you, points and notes'} onPress={() => router.push('/customers')} /> : null}
          {can('sales.view') ? <Row icon="hourglass" title="Customer dues" subtitle="Pay-later bills · take payment, remind on WhatsApp" onPress={() => router.push('/dues')} /> : null}
          {invoicing && can('sales.view') ? <Row icon="refresh-circle-outline" title="Domains and hosting" subtitle="Renewals due soon" onPress={() => router.push('/renewals')} /> : null}
          {invoicing && owner ? <Row icon="wallet" title="Receivables" subtitle="Invoices still to collect" onPress={() => router.push({ pathname: '/documents', params: { kind: 'invoice' } })} /> : null}
          {can('sales.refund') ? <Row icon="trash-outline" title="Recycle bin" subtitle="Bring back cancelled bills and deleted drafts" onPress={() => router.push('/bin')} /> : null}
        </Glass>
      </Section>
      <Section title="Money">
        <Glass padded={false} style={{ paddingHorizontal: 14 }}>
          {can('expenses.manage') ? <Row icon="receipt-outline" title="Expenses" subtitle="Rent, salaries, bills, with receipts" onPress={() => router.push('/expenses')} /> : null}
          {owner ? <Row icon="trending-up-outline" title="Accounts and GST" subtitle="Profit & Loss, Balance sheet, GST to pay" onPress={() => router.push('/accounts')} /> : null}
          {owner ? <Row icon="stats-chart-outline" title="Reports" subtitle="Sales, GST, top items, payments" onPress={() => router.push('/reports')} /> : null}
        </Glass>
      </Section>
      {can('products.view') ? (
        <Section title={it ? 'Services and plans' : menu ? 'Menu' : 'Products and stock'}>
          <Glass padded={false} style={{ paddingHorizontal: 14 }}>
            <Row icon="pricetags-outline" title={it ? 'Services and plans' : menu ? 'Menu items' : 'Products'} subtitle={menu ? 'Dishes and drinks, prices, photos' : 'Prices, photos, barcodes'} onPress={() => router.push('/(tabs)/products')} />
            {!it ? <Row icon="layers-outline" title="Stock" subtitle="What is in each branch, low stock" onPress={() => go('/stock', 'Stock')} /> : null}
            {!it && can('stock.adjust') ? <Row icon="cube-outline" title="Godowns" subtitle="Stock in store rooms; move it to the shop" onPress={() => router.push('/godowns')} /> : null}
            {f?.garments ? <Row icon="resize-outline" title="Size charts" subtitle="Sizes for each kind of garment" onPress={() => go('/size-charts', 'Size charts')} /> : null}
            {can('products.manage') ? <Row icon="grid-outline" title="Categories" subtitle={menu ? 'Menu sections' : 'Groups for products'} onPress={() => go('/categories', 'Categories')} /> : null}
            {f?.online_store && can('products.manage') ? <Row icon="sparkles-outline" title="Price ideas" subtitle="Other sellers' prices for the same product" onPress={() => router.push('/price-ideas')} /> : null}
          </Glass>
        </Section>
      ) : null}
      <Section title="Reminders and alerts">
        <Glass padded={false} style={{ paddingHorizontal: 14 }}>
          {owner ? <Row icon="alarm-outline" title="Reminders" subtitle="Your reminders, GST dates, plan, quotation follow-ups" onPress={() => router.push('/reminders')} /> : null}
          <Row icon="notifications-outline" title="Alerts" subtitle="Low stock, new orders, payments" onPress={() => go('/alerts', 'Alerts')} />
        </Glass>
      </Section>
      {can('settings.manage') || owner || can('billing.manage') ? (
        <Section title="Settings">
          <Glass padded={false} style={{ paddingHorizontal: 14 }}>
            {can('settings.manage') ? <Row icon="settings-outline" title="Business settings" subtitle="Name, GSTIN, address, logo, branches" onPress={() => go('/settings', 'Business settings')} /> : null}
            {can('settings.manage') ? <Row icon="color-palette-outline" title="Invoice design" subtitle="Look, colour, footer and terms on bills" onPress={() => go('/settings/invoice', 'Invoice design')} /> : null}
            {can('settings.manage') ? <Row icon="business-outline" title="Bank accounts" subtitle="Bank and UPI printed on bills" onPress={() => go('/settings/banks', 'Bank accounts')} /> : null}
            {can('settings.manage') && !it ? <Row icon="storefront-outline" title="Online store" subtitle="Your CrazyShoppe store" onPress={() => go('/settings/online-store', 'Online store')} /> : null}
            {owner && f?.online_store ? <CrazyShoppeDisconnect /> : null}
            {owner && f?.cafe ? <Row icon="table" title="Tables" subtitle="How many tables show on the bill screen" onPress={() => setTablesOpen(true)} /> : null}
            {owner ? <Row icon="people-circle-outline" title="Staff and roles" subtitle="Add staff, choose what each role can do" onPress={() => router.push('/team')} /> : null}
            {owner ? <Row icon="card-outline" title="Business card" subtitle="Share your digital visiting card" onPress={() => router.push('/card')} /> : null}
            {owner ? <Row icon="calendar" title="Attendance and payroll" subtitle="Mark attendance, pay salaries" onPress={() => router.push('/payroll')} /> : null}
            {owner ? <Row icon="backup" title="Backup" subtitle="Save to your Google Drive or this phone · restore" onPress={() => router.push('/backup')} /> : null}
            {can('billing.manage') ? <Row icon="workspace-premium" title="Plan and billing" subtitle="Pay monthly or yearly with Razorpay" onPress={() => router.push('/billing')} /> : null}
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
          <Button title="Delete my account" kind="ghost" icon="trash-outline" style={{ marginTop: 8 }}
            onPress={() => router.push({ pathname: '/web', params: { path: '/contact?topic=delete', title: 'Delete my account', public: '1' } })} />
          <T size={11} muted style={{ marginTop: 6 }}>We confirm it is you by email, then delete the account and its data within 30 days.</T>
        </Glass>
      </Section>
      <View style={{ height: 70 }} />
      <TablesCountSheet open={tablesOpen} onClose={() => setTablesOpen(false)} />
    </Screen>
  );
}

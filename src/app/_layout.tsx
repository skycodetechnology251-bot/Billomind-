import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LogoMark } from '@/components/Logo';
import { Backdrop, Button, T } from '@/components/ui';
import { AuthProvider, useAuth } from '@/lib/auth';
import { CartProvider } from '@/lib/cart';
import { FONT_FILES, font } from '@/lib/fonts';
import { OrderAlertsProvider } from '@/lib/orderAlerts';
import { useReminderTaps } from '@/lib/reminderAlerts';

export default function RootLayout() {
  // Crane's typeface. Text shows in the phone's font for a moment if the files are slow; never a blank screen.
  const [loaded, failed] = useFonts(FONT_FILES);
  if (!loaded && !failed) return null;
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <CartProvider>
          <OrderAlertsProvider>
            <Navigator />
          </OrderAlertsProvider>
        </CartProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

function Navigator() {
  const { ready, token, boot, colors, error, reload, signOut } = useAuth();
  useReminderTaps();
  if (ready && token && !boot) {
    // Signed in, but the shop could not be loaded (offline, or the website is being updated): say so, never spin for ever.
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14 }}>
        <Backdrop />
        <T size={18} weight="700" style={{ textAlign: 'center' }}>Could not open your shop</T>
        <T muted style={{ textAlign: 'center' }}>{error ?? 'Please try again.'}</T>
        <Button title="Try again" icon="refresh" onPress={() => { reload().catch(() => undefined); }} style={{ alignSelf: 'stretch' }} />
        <Button title="Sign out" icon="log-out-outline" kind="ghost" onPress={signOut} style={{ alignSelf: 'stretch' }} />
      </View>
    );
  }
  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Backdrop />
        {/* Matches the launch screen: the logo, then a small spinner under it. */}
        <LogoMark size={120} />
        <ActivityIndicator color={colors.brandText} style={{ marginTop: 24 }} />
      </View>
    );
  }
  const signedIn = !!token && !!boot;
  return (
    <>
      <StatusBar style={colors.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{
        // Material top app bar: the shop's colour (Crane plum by default) with white text.
        headerStyle: { backgroundColor: colors.appBar },
        headerShadowVisible: false,
        headerTintColor: colors.onAppBar,
        headerTitleStyle: { color: colors.onAppBar, ...font('700') },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: 'transparent' },
      }}>
        <Stack.Screen name="about" options={{ title: 'About us' }} />
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="signup" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="scan" options={{ presentation: 'fullScreenModal', headerShown: false }} />
          <Stack.Screen name="checkout" options={{ presentation: 'modal', title: 'Payment' }} />
          <Stack.Screen name="sale/[id]" options={{ title: 'Bill' }} />
          <Stack.Screen name="product/[id]" options={{ title: 'Product' }} />
          <Stack.Screen name="product/edit" options={{ presentation: 'modal', title: 'Product' }} />
          <Stack.Screen name="customers" options={{ title: 'Customers' }} />
          <Stack.Screen name="billing" options={{ title: 'Plan and billing' }} />
          <Stack.Screen name="client/[id]" options={{ title: 'Client' }} />
          <Stack.Screen name="reports" options={{ title: 'Reports' }} />
          <Stack.Screen name="online/index" options={{ title: 'Online orders' }} />
          <Stack.Screen name="online/[id]" options={{ title: 'Order' }} />
          <Stack.Screen name="price-ideas" options={{ title: 'Price ideas' }} />
          <Stack.Screen name="renewals" options={{ title: 'Renewals' }} />
          <Stack.Screen name="dues" options={{ title: 'Customer dues' }} />
          <Stack.Screen name="reminders" options={{ title: 'Reminders' }} />
          <Stack.Screen name="backup" options={{ title: 'Backup' }} />
          <Stack.Screen name="crm/[phone]" options={{ title: 'Customer' }} />
          <Stack.Screen name="expenses" options={{ title: 'Expenses' }} />
          <Stack.Screen name="accounts" options={{ title: 'Accounts and GST' }} />
          <Stack.Screen name="bin" options={{ title: 'Recycle bin' }} />
          <Stack.Screen name="godowns" options={{ title: 'Godowns' }} />
          <Stack.Screen name="payroll" options={{ title: 'Attendance and payroll' }} />
          <Stack.Screen name="card" options={{ title: 'Business card' }} />
          <Stack.Screen name="family" options={{ title: 'Family' }} />
          <Stack.Screen name="grocery/index" options={{ title: 'Grocery lists' }} />
          <Stack.Screen name="grocery/[id]" options={{ title: 'Grocery list' }} />
          <Stack.Screen name="printer" options={{ title: 'Printer' }} />
          <Stack.Screen name="team/index" options={{ title: 'Staff and roles' }} />
          <Stack.Screen name="team/staff" options={{ title: 'Staff' }} />
          <Stack.Screen name="team/role" options={{ title: 'Role' }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

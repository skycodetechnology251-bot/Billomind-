import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { Stack, router, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Backdrop, Button, T } from '@/components/ui';
import { AuthProvider, useAuth } from '@/lib/auth';
import { CartProvider } from '@/lib/cart';
import { FONT_FILES, font } from '@/lib/fonts';
import { OrderAlertsProvider } from '@/lib/orderAlerts';
import { useReminderTaps } from '@/lib/reminderAlerts';

// One welcome screen only: the phone's launch screen (logo) stays up until the fonts and the sign-in check are done,
// then the app opens straight on the sign-in page or Home. No second logo screen in between.
SplashScreen.preventAutoHideAsync().catch(() => undefined);
SplashScreen.setOptions({ duration: 300, fade: true });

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
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);
  // Right after signing in or creating an account, go straight to the home screen; after signing out, to login.
  // (The screen guards below do this too, but a sign-up screen opened on top of login could stay showing its spinner.)
  const segments = useSegments();
  const signedInNow = !!token && !!boot;
  const onAuthScreen = segments[0] === 'login' || segments[0] === 'signup';
  useEffect(() => {
    if (!ready) return;
    if (signedInNow && onAuthScreen) {
      if (router.canDismiss()) router.dismissAll();
      router.replace('/');
    }
  }, [ready, signedInNow, onAuthScreen]);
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
  // Still checking the saved sign-in: the launch screen is still showing, so draw nothing under it.
  if (!ready) return null;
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
        // Screens slide in from the side; pressing back slides them out.
        animation: 'slide_from_right',
        animationDuration: 260,
      }}>
        {/* Login comes first, so a signed-out app always opens on it (the first screen listed is where the app starts). */}
        <Stack.Protected guard={!signedIn} redirectTo="(tabs)">
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="signup" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn} redirectTo="login">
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
          <Stack.Screen name="documents/index" options={{ title: 'Invoices and quotations' }} />
          <Stack.Screen name="documents/[id]" options={{ title: 'Invoice' }} />
          <Stack.Screen name="documents/new" options={{ title: 'New invoice' }} />
          <Stack.Screen name="leads/index" options={{ title: 'Leads and follow-ups' }} />
          <Stack.Screen name="leads/new" options={{ title: 'Add a lead' }} />
          <Stack.Screen name="leads/[id]" options={{ title: 'Lead' }} />
          <Stack.Screen name="family" options={{ title: 'Family' }} />
          <Stack.Screen name="grocery/index" options={{ title: 'Grocery lists' }} />
          <Stack.Screen name="grocery/[id]" options={{ title: 'Grocery list' }} />
          <Stack.Screen name="printer" options={{ title: 'Printer' }} />
          <Stack.Screen name="team/index" options={{ title: 'Staff and roles' }} />
          <Stack.Screen name="team/staff" options={{ title: 'Staff' }} />
          <Stack.Screen name="team/role" options={{ title: 'Role' }} />
        </Stack.Protected>
        {/* Open to everyone, signed in or not. Kept last: it must never be the screen the app opens on. */}
        <Stack.Screen name="about" options={{ title: 'About us' }} />
        <Stack.Screen name="web" options={{ title: 'BilloMind' }} />
        <Stack.Screen name="google" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}

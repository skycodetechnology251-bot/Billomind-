import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Backdrop } from '@/components/ui';
import { AuthProvider, useAuth } from '@/lib/auth';
import { CartProvider } from '@/lib/cart';
import { OrderAlertsProvider } from '@/lib/orderAlerts';

export default function RootLayout() {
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
  const { ready, token, boot, colors } = useAuth();
  if (!ready || (token && !boot)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Backdrop />
        <ActivityIndicator size="large" color={colors.brand} />
      </View>
    );
  }
  const signedIn = !!token && !!boot;
  return (
    <>
      <StatusBar style={colors.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{
        headerTransparent: true,
        headerBlurEffect: colors.dark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight',
        headerTintColor: colors.brand,
        headerTitleStyle: { color: colors.text, fontWeight: '700' },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: 'transparent' },
      }}>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="login" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="scan" options={{ presentation: 'fullScreenModal', headerShown: false }} />
          <Stack.Screen name="checkout" options={{ presentation: 'modal', title: 'Payment' }} />
          <Stack.Screen name="sale/[id]" options={{ title: 'Bill' }} />
          <Stack.Screen name="product/[id]" options={{ title: 'Product' }} />
          <Stack.Screen name="product/edit" options={{ presentation: 'modal', title: 'Product' }} />
          <Stack.Screen name="customers" options={{ title: 'Customers' }} />
          <Stack.Screen name="client/[id]" options={{ title: 'Client' }} />
          <Stack.Screen name="reports" options={{ title: 'Reports' }} />
          <Stack.Screen name="online/index" options={{ title: 'Online orders' }} />
          <Stack.Screen name="online/[id]" options={{ title: 'Order' }} />
          <Stack.Screen name="price-ideas" options={{ title: 'Price ideas' }} />
          <Stack.Screen name="renewals" options={{ title: 'Renewals' }} />
          <Stack.Screen name="printer" options={{ title: 'Printer' }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

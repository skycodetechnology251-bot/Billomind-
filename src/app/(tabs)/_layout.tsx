import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Tabs } from 'expo-router/tabs';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { useAuth } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import { useOrderAlerts } from '@/lib/orderAlerts';

export default function TabsLayout() {
  const { colors, can, boot } = useAuth();
  const cart = useCart();
  const { newOrders } = useOrderAlerts();
  const online = !!boot?.features.online_store && can('sales.view');
  const count = cart.lines.length;
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: colors.brand,
      tabBarInactiveTintColor: colors.muted,
      tabBarStyle: { position: 'absolute', borderTopColor: colors.border, backgroundColor: 'transparent', elevation: 0 },
      tabBarBackground: () => (
        <>
          <BlurView intensity={60} tint={colors.dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.glassStrong }]} />
        </>
      ),
      sceneStyle: { backgroundColor: 'transparent' },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" color={color as string} size={size} /> }} />
      <Tabs.Screen name="bill" options={{
        title: 'Bill', href: can('pos.use') ? undefined : null, tabBarBadge: count || undefined,
        tabBarIcon: ({ color, size }) => <Ionicons name="cart-outline" color={color as string} size={size} />,
      }} />
      <Tabs.Screen name="products" options={{ title: 'Products', href: can('products.view') ? undefined : null, tabBarIcon: ({ color, size }) => <Ionicons name="cube-outline" color={color as string} size={size} /> }} />
      <Tabs.Screen name="orders" options={{
        title: 'Orders', href: online ? undefined : null, tabBarBadge: newOrders || undefined, tabBarBadgeStyle: { backgroundColor: colors.accent, color: '#1c1917' },
        tabBarIcon: ({ color, size }) => <Ionicons name="bag-handle-outline" color={color as string} size={size} />,
      }} />
      <Tabs.Screen name="sales" options={{ title: 'Bills', href: can('sales.view') ? undefined : null, tabBarIcon: ({ color, size }) => <Ionicons name="receipt-outline" color={color as string} size={size} /> }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: ({ color, size }) => <Ionicons name="grid-outline" color={color as string} size={size} /> }} />
    </Tabs>
  );
}

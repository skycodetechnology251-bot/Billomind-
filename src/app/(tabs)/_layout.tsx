import { BlurView } from 'expo-blur';
import { Tabs } from 'expo-router/tabs';
import React, { useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';

import { useAuth } from '@/lib/auth';
import { font } from '@/lib/fonts';
import { NATIVE } from '@/lib/motion';
import { useCart } from '@/lib/cart';
import { useOrderAlerts } from '@/lib/orderAlerts';
import { Icon, type IconName } from '@/components/Icon';

export default function TabsLayout() {
  const { colors, can, boot } = useAuth();
  const cart = useCart();
  const { newOrders } = useOrderAlerts();
  const online = !!boot?.features.online_store && can('sales.view');
  const count = cart.lines.length;
  const personal = !!boot?.features.personal;
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: colors.brandText,
      tabBarInactiveTintColor: colors.muted,
      tabBarLabelStyle: { fontSize: 11, marginTop: 2, ...font('600') },
      // White menu bar with a sandal line; the chosen tab sits on a light sandal pill.
      tabBarStyle: { position: 'absolute', borderTopWidth: 1, borderTopColor: colors.glassEdge, backgroundColor: colors.bar, elevation: 0, height: Platform.OS === 'web' ? 64 : undefined, paddingTop: 6, boxShadow: '0 -6px 20px rgba(207,44,68,0.08)' },
      tabBarBackground: Platform.OS === 'android' ? undefined : () => <BlurView intensity={40} tint={colors.dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />,
      sceneStyle: { backgroundColor: 'transparent' },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: ({ color, size, focused }) => <TabIcon name="home" color={color as string} size={size} focused={focused} /> }} />
      <Tabs.Screen name="bill" options={{
        title: 'Bill', href: can('pos.use') && !personal ? undefined : null, tabBarBadge: count || undefined,
        tabBarIcon: ({ color, size, focused }) => <TabIcon name="calculator" color={color as string} size={size} focused={focused} />,
      }} />
      <Tabs.Screen name="products" options={{ title: 'Products', href: can('products.view') && !personal ? undefined : null, tabBarIcon: ({ color, size, focused }) => <TabIcon name="pricetags" color={color as string} size={size} focused={focused} /> }} />
      <Tabs.Screen name="orders" options={{
        title: 'Orders', href: online && !personal ? undefined : null, tabBarBadge: newOrders || undefined, tabBarBadgeStyle: { backgroundColor: colors.deal, color: colors.onDeal },
        tabBarIcon: ({ color, size, focused }) => <TabIcon name="bag-handle" color={color as string} size={size} focused={focused} />,
      }} />
      <Tabs.Screen name="statement" options={{ title: 'Statement', href: personal ? undefined : null, tabBarIcon: ({ color, size, focused }) => <TabIcon name="receipt" color={color as string} size={size} focused={focused} /> }} />
      <Tabs.Screen name="groceries" options={{ title: 'Groceries', href: personal ? undefined : null, tabBarIcon: ({ color, size, focused }) => <TabIcon name="bag-handle" color={color as string} size={size} focused={focused} /> }} />
      <Tabs.Screen name="sales" options={{ title: 'Bills', href: can('sales.view') && !personal ? undefined : null, tabBarIcon: ({ color, size, focused }) => <TabIcon name="receipt" color={color as string} size={size} focused={focused} /> }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: ({ color, size, focused }) => <TabIcon name="apps" color={color as string} size={size} focused={focused} /> }} />
    </Tabs>
  );
}

/** Menu bar icon: outlined when idle; when chosen it fills in, sits on a light sandal pill and gives a small bounce. */
function TabIcon({ name, color, size, focused }: { name: IconName; color: string; size: number; focused: boolean }) {
  const { colors } = useAuth();
  const [v] = useState(() => new Animated.Value(focused ? 1 : 0));
  useEffect(() => {
    Animated.spring(v, { toValue: focused ? 1 : 0, useNativeDriver: NATIVE, speed: 18, bounciness: 12 }).start();
  }, [focused, v]);
  return (
    <View style={{ width: 54, height: 30, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ position: 'absolute', width: 54, height: 30, borderRadius: 15, backgroundColor: colors.barPill, opacity: v, transform: [{ scaleX: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }} />
      <Animated.View style={{ transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }) }] }}>
        <Icon name={name} filled={focused} color={color} size={size} />
      </Animated.View>
    </View>
  );
}

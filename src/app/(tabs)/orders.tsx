import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OnlineOrders } from '@/components/OnlineOrders';

export default function OrdersTab() {
  const insets = useSafeAreaInsets();
  return <OnlineOrders top={insets.top + 8} title="Online orders" />;
}

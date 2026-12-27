import React from 'react';

import { TopBar } from '@/components/ui';
import GroceryGroups from '@/app/grocery/index';

/** Personal accounts: the grocery lists tab. */
export default function GroceriesTab() {
  return <GroceryGroups header={<TopBar title="Grocery lists" subtitle="Shared with your family" />} />;
}

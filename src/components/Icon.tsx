/**
 * Material Symbols Outlined icons (filled for the chosen menu tab), from a font cut down to the icons the app uses:
 * assets/fonts/MaterialSymbols*.ttf, made by tools/icons.py from the list in ICONS below.
 * Names are the app's own short names (kept from the old icon set, so screens did not change); "-outline" is accepted.
 */
import React from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';

import GLYPHS from '@/lib/icon-glyphs.json';

/** App name → Material Symbols name. */
export const ICONS = {
  add: 'add', 'add-circle': 'add_circle', airplane: 'flight', alarm: 'alarm', 'alert-circle': 'error', apps: 'apps',
  'bag-handle': 'shopping_bag', barcode: 'barcode_scanner', bluetooth: 'bluetooth', calculator: 'calculate', call: 'call',
  camera: 'photo_camera', card: 'credit_card', checkmark: 'check', 'checkmark-circle': 'check_circle', 'checkmark-done': 'done_all',
  'chevron-forward': 'chevron_right', 'chevron-up': 'expand_less', 'chevron-down': 'expand_more', close: 'close', 'close-circle': 'cancel', cube: 'inventory_2',
  document: 'description', 'document-text': 'article', flash: 'flash_on', 'flash-off': 'flash_off', home: 'home', image: 'image', images: 'photo_library',
  'log-in': 'login', 'log-out': 'logout', 'logo-whatsapp': 'chat', mail: 'mail', notifications: 'notifications',
  people: 'group', 'people-circle': 'supervised_user_circle', 'person-add': 'person_add', pricetags: 'sell', print: 'print',
  receipt: 'receipt_long', refresh: 'refresh', 'refresh-circle': 'sync', remove: 'remove', 'remove-circle': 'do_not_disturb_on',
  scan: 'qr_code_scanner', search: 'search', share: 'share', 'shield-checkmark': 'verified_user', sparkles: 'auto_awesome',
  'stats-chart': 'bar_chart', trash: 'delete', 'trending-up': 'trending_up', 'trending-down': 'trending_down', star: 'star', radio: 'radio_button_checked',
  'arrow-down': 'south_west', 'arrow-up': 'north_east', 'pie-chart': 'donut_large', hourglass: 'hourglass_top', download: 'download', backup: 'backup', info: 'info', calendar: 'event', bank: 'account_balance', premium: 'workspace_premium',
  storefront: 'storefront', send: 'send', 'information-circle': 'info', location: 'place', business: 'account_balance', 'color-palette': 'palette', grid: 'category', layers: 'warehouse', open: 'open_in_new', 'request-quote': 'request_quote', resize: 'straighten', settings: 'settings', 'workspace-premium': 'workspace_premium', 'add-to-drive': 'add_to_drive', wallet: 'account_balance_wallet', history: 'history', cart: 'shopping_cart', 'cart-check': 'shopping_cart_checkout', payments: 'payments', dark: 'dark_mode', light: 'light_mode', menu: 'menu', 'arrow-back': 'arrow_back',
  'arrow-forward': 'arrow_forward', restaurant: 'restaurant', fire: 'local_fire_department', flag: 'flag', savings: 'savings', subscriptions: 'subscriptions', table: 'table_restaurant', timer: 'timer', 'room-service': 'room_service', edit: 'edit',
} as const;

type Base = keyof typeof ICONS;
export type IconName = Base | `${Base}-outline`;

export function Icon({ name, size = 24, color, filled, style }: { name: IconName; size?: number; color?: string; filled?: boolean; style?: StyleProp<TextStyle> }) {
  const symbol = ICONS[name.replace(/-outline$/, '') as Base];
  const map = GLYPHS as Record<string, number>;
  const code = map[symbol];
  return (
    <Text accessible={false} importantForAccessibility="no" allowFontScaling={false} selectable={false}
      style={[{ fontFamily: filled ? 'MaterialSymbolsFilled' : 'MaterialSymbols', fontSize: size, lineHeight: size, width: size, height: size, textAlign: 'center', color, includeFontPadding: false, fontWeight: 'normal' }, style]}>
      {code ? String.fromCodePoint(code) : ''}
    </Text>
  );
}

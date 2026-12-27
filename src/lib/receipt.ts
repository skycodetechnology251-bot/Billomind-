import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Linking, Platform } from 'react-native';

import { downloadTarget } from '@/lib/api';

/** Opens an expense's bill (photo or PDF): downloaded with the sign-in, then shown by the phone's viewer. */
export async function openReceipt(url: string) {
  const id = /\/expenses\/(\d+)\/receipt/.exec(url)?.[1];
  if (!id) return;
  const t = downloadTarget(`/mobile/expenses/${id}/receipt`);
  if (Platform.OS === 'web') { await Linking.openURL(url); return; }
  const dir = new Directory(Paths.cache, 'receipts');
  if (!dir.exists) dir.create();
  const f = await File.downloadFileAsync(t.url, dir, { headers: t.headers, idempotent: true });
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(f.uri);
}

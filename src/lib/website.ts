import * as WebBrowser from 'expo-web-browser';

import { api } from '@/lib/api';

/**
 * Opens a page of the BilloMind website in the phone's browser, already signed in (a one-time link that works for
 * 2 minutes), for the settings that are only on the website (invoice design, bank accounts, WhatsApp…).
 */
export async function openWebsite(path: string, colors?: { appBar: string; onAppBar: string }): Promise<void> {
  const { url } = await api.post<{ url: string }>('/mobile/web-link', { path });
  await WebBrowser.openBrowserAsync(url, colors ? { toolbarColor: colors.appBar, controlsColor: colors.onAppBar, showTitle: true } : { showTitle: true });
}

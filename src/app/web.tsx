import * as IntentLauncher from 'expo-intent-launcher';
import * as Print from 'expo-print';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, View } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewNavigation } from 'react-native-webview';

import { ErrorNote, Screen, T } from '@/components/ui';
import { api, SERVER } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { intentToUrl } from '@/lib/intent';

/** Lets the page's Print buttons print through the phone (a web view cannot print by itself). */
const PRINT_BRIDGE = `
  window.print = function () {
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'print', html: '<!DOCTYPE html>' + document.documentElement.outerHTML }));
  };
  true;
`;

function openOutside(raw: string) {
  const { url, fallback, packageName } = intentToUrl(raw);
  const viaLink = () => Linking.openURL(url).catch(() => {
    if (fallback) Linking.openURL(fallback).catch(() => undefined);
  });
  // A UPI button for one app (PhonePe, Google Pay…): open that app straight away; if it is missing, any UPI app.
  if (Platform.OS === 'android' && packageName) {
    IntentLauncher.startActivityAsync('android.intent.action.VIEW', { data: url, packageName }).catch(viaLink);
    return;
  }
  viaLink();
}

/**
 * A BilloMind page that the app does not have its own screen for yet (business settings, invoice design, bank
 * accounts…), shown inside the app, already signed in, without the website's own top bar and menu.
 */
export default function WebPage() {
  const { path, title, public: isPublic } = useLocalSearchParams<{ path: string; title?: string; public?: string }>();
  const { colors } = useAuth();
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const host = new URL(SERVER).host;

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    // A public page (privacy policy, contact…) needs no sign-in, so it opens even when signed out.
    if (isPublic) return () => { live = false; };
    api.post<{ url: string }>('/mobile/web-link', { path: path || '/dashboard' })
      .then((r) => { if (live) setUrl(r.url); })
      .catch((e: unknown) => { if (live) { setError(e instanceof Error ? e.message : String(e)); setLoading(false); } });
    return () => { live = false; };
  }, [path, attempt, isPublic]);
  const shown = isPublic ? SERVER + (path || '/') : url;
  const open = () => { setError(null); setUrl(null); setLoading(true); setAttempt((n) => n + 1); };
  // A sign-in link that has run out (403): get a fresh one by itself, once.
  const [retried, setRetried] = useState(false);

  // Pages of this BilloMind site stay in the app; phone, WhatsApp, maps, UPI and other sites open in their own apps.
  // While a Razorpay payment is open, its pages and the bank's card / net-banking pages stay in the app too.
  const paying = useRef(false);
  const allow = (req: WebViewNavigation & { isTopFrame?: boolean }) => {
    try {
      const u = new URL(req.url);
      const web = u.protocol === 'https:' || u.protocol === 'http:';
      if (u.protocol === 'about:' || u.protocol === 'data:' || u.protocol === 'blob:' || u.protocol === 'javascript:') return true;
      if (web && u.host === host) { paying.current = false; return true; }
      if (web && (u.host === 'razorpay.com' || u.host.endsWith('.razorpay.com'))) { paying.current = true; return true; }
      if (web && (paying.current || req.isTopFrame === false)) return true;
    } catch { /* not a normal address */ }
    openOutside(req.url);
    return false;
  };

  const onMessage = async (e: WebViewMessageEvent) => {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { type: string; html?: string };
      if (m.type === 'print' && m.html) await Print.printAsync({ html: m.html });
    } catch { /* not ours */ }
  };

  if (Platform.OS === 'web') {
    // The test preview in a browser: show the page in a frame.
    return (
      <Screen scroll={false} padded={false}>
        <Stack.Screen options={{ title: title || 'BilloMind' }} />
        {error ? <ErrorNote message={error} onRetry={open} /> : shown ? React.createElement('iframe', { src: shown, style: { border: 0, width: '100%', height: '100%' }, title: title || 'BilloMind' }) : <ActivityIndicator style={{ marginTop: 40 }} color={colors.brandText} />}
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ title: title || 'BilloMind' }} />
      {error ? (
        <Screen><ErrorNote message={error} onRetry={open} /></Screen>
      ) : shown ? (
        <WebView source={{ uri: shown }} applicationNameForUserAgent="BilloMindApp/1" style={{ flex: 1, backgroundColor: 'transparent' }}
          sharedCookiesEnabled thirdPartyCookiesEnabled={false} pullToRefreshEnabled setSupportMultipleWindows={false}
          onShouldStartLoadWithRequest={allow} injectedJavaScriptBeforeContentLoaded={PRINT_BRIDGE} onMessage={onMessage}
          onLoadStart={() => setLoading(true)} onLoadEnd={() => setLoading(false)}
          onError={(e) => setError(e.nativeEvent.description || 'Could not open the page.')}
          onHttpError={(e) => {
            const code = e.nativeEvent.statusCode;
            if (code === 403 && !isPublic && !retried) { setRetried(true); open(); return; }
            if (code === 403) setError('You do not have access to this page, or the sign-in link ran out. Tap Try again.');
            else if (code >= 500) setError(`BilloMind could not open this page (error ${code}).`);
          }} />
      ) : null}
      {loading && !error ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', paddingTop: 30 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: colors.glassStrong }}>
            <ActivityIndicator color={colors.brandText} /><T size={13} weight="600">Opening…</T>
          </View>
        </View>
      ) : null}
    </View>
  );
}

import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button, Loading, Screen, T } from '@/components/ui';
import { handGoogleLink, useAuth } from '@/lib/auth';

/**
 * Where the app opens at billomind://google?code=… after "Continue with Google" (Android opens the app with that
 * link when the browser could not hand it back by itself). Finishes the sign-in, then goes home, or to the sign-up form
 * for a new email.
 */
export default function GoogleReturn() {
  const { code, error } = useLocalSearchParams<{ code?: string; error?: string }>();
  const { swapGoogle } = useAuth();
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const url = `billomind://google?${code ? `code=${encodeURIComponent(code)}` : `error=${encodeURIComponent(error ?? '')}`}`;
    // "Continue with Google" is still waiting on the login or sign-up screen: give it the link and go back there.
    if (handGoogleLink(url)) { if (router.canGoBack()) router.back(); else router.replace('/login'); return; }
    if (!code) { Promise.resolve().then(() => { if (live) setProblem(error || 'Google sign-in did not finish.'); }); return; }
    swapGoogle(String(code))
      .then((r) => {
        if (!live) return;
        if (r === 'signed-in') router.replace('/');
        else if (r) router.replace({ pathname: '/signup', params: { gEmail: r.email, gName: r.name, gTicket: r.ticket } });
        else router.replace('/login');
      })
      .catch((e: unknown) => { if (live) setProblem(e instanceof Error ? e.message : String(e)); });
    return () => { live = false; };
  }, [code, error, swapGoogle]);

  return (
    <Screen>
      {problem ? (
        <View style={{ paddingTop: 40, gap: 14 }}>
          <T size={18} weight="800">Google sign-in did not finish</T>
          <T muted>{problem}</T>
          <Button title="Back to sign in" onPress={() => router.replace('/login')} />
        </View>
      ) : <Loading />}
    </Screen>
  );
}

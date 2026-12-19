import * as Linking from 'expo-linking';
import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { Loading, Screen } from '@/components/ui';
import { consumeAuthNext, destinationAfterSignIn, parseAuthRedirect, useAuth } from '@/lib/auth';

// Google sign-in lands here: the API redirects to /auth#ticket=… (or #error=…).
// On web this is a full page load. On phones the auth session usually catches the redirect first;
// if the deep link opens this screen as well, the same ticket is only exchanged once.
export default function AuthCallback() {
  const { user, finishSignIn } = useAuth();
  const deepLink = Linking.useURL();
  const handled = useRef(false);

  // Web: read the address once, before we clear the ticket out of it.
  const [pageUrl] = useState(() => (Platform.OS === 'web' ? window.location.href : null));
  const url = pageUrl ?? deepLink;
  const { ticket, error } = url ? parseAuthRedirect(url) : {};

  useEffect(() => {
    if (handled.current || (!ticket && !error)) return;
    handled.current = true;
    // Drop the ticket from the address bar and history.
    if (Platform.OS === 'web') window.history.replaceState(null, '', '/auth');

    (async () => {
      const next = await consumeAuthNext();
      if (error || !ticket) {
        router.replace({ pathname: '/login', params: { error: error ?? 'Sign-in failed.', ...(next ? { next } : {}) } });
        return;
      }
      try {
        const signedIn = await finishSignIn(ticket);
        router.replace(destinationAfterSignIn(signedIn, next));
      } catch (e) {
        router.replace({ pathname: '/login', params: { error: (e as Error).message, ...(next ? { next } : {}) } });
      }
    })();
  }, [ticket, error, finishSignIn]);

  // Opened without a ticket (e.g. reloaded after signing in): go home, or to sign-in.
  // On phones the deep link can arrive a moment later, so wait for it unless already signed in.
  if (!ticket && !error) {
    if (user) return <Redirect href={destinationAfterSignIn(user)} />;
    if (Platform.OS === 'web') return <Redirect href="/login" />;
  }

  return (
    <Screen scroll={false}>
      <Loading />
    </Screen>
  );
}

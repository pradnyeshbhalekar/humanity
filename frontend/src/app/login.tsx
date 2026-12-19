import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { GoogleButton } from '@/components/google-button';
import { ErrorText, Screen, Segmented, Small, Title, TopBar } from '@/components/ui';
import type { Role } from '@/lib/api';
import { destinationAfterSignIn, useAuth } from '@/lib/auth';

// Sign in and sign up are the same Google flow. The role only matters for a brand-new account.
export default function Login() {
  const params = useLocalSearchParams<{ next?: string; role?: string; error?: string }>();
  const { signInWithGoogle } = useAuth();
  const [role, setRole] = useState<Role>(params.role === 'counselor' ? 'counselor' : 'student');
  const [error, setError] = useState<string | null>(params.error ?? null);
  const [busy, setBusy] = useState(false);

  const signIn = async () => {
    setBusy(true);
    setError(null);
    try {
      const user = await signInWithGoogle(role, params.next);
      // Web has already left for Google; on phones we get the user back here.
      if (user) router.replace(destinationAfterSignIn(user, params.next));
      else setBusy(false);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar />
      <Title sub="Use your Google account. New here? This creates your account too.">Sign in</Title>

      <View className="mb-6">
        <Segmented
          value={role}
          onChange={setRole}
          options={[
            { value: 'student', label: "I'm a student" },
            { value: 'counselor', label: "I'm a counselor" },
          ]}
        />
      </View>

      <ErrorText message={error} />
      <GoogleButton onPress={signIn} loading={busy} />

      <View className="mt-6">
        {role === 'student' ? (
          <Small>
            We only get your name and email from Google. When you book a session, the invite and any
            Google Meet link show up in your Google Calendar.
          </Small>
        ) : (
          <>
            <Small>
              Google will also ask to let Positive Campus manage events in your Google Calendar. When a
              student books you, the slot is blocked in your calendar, with a Google Meet link for online
              sessions.
            </Small>
            <Text className="mt-3 text-sm leading-5 text-sage-800">
              Already have an account? Signing in again here reconnects your calendar.
            </Text>
          </>
        )}
      </View>

      <Small className="mt-10 text-center">
        Your role is set when you first sign up. You can’t switch it later.
      </Small>
    </Screen>
  );
}

import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/text';
import { GoogleButton } from '@/components/google-button';
import { SunMark } from '@/components/logo';
import { ErrorText, Screen, TopBar } from '@/components/ui';
import type { Role } from '@/lib/api';
import { destinationAfterSignIn, useAuth } from '@/lib/auth';

const ROLES: { value: Role; title: string; body: string }[] = [
  { value: 'student', title: 'Student', body: 'Take the check-in and book a counselor.' },
  { value: 'counselor', title: 'Counselor', body: 'Meet students, with sessions in your Google Calendar.' },
];

function RoleOption({
  title,
  body,
  selected,
  onPress,
}: {
  title: string;
  body: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      className={
        selected
          ? 'mb-3 flex-row items-center rounded-2xl border-2 border-sage-950 bg-sage-50 px-4 py-4'
          : 'mb-3 flex-row items-center rounded-2xl border-2 border-transparent bg-sage-50/60 px-4 py-4 active:bg-sage-50'
      }
    >
      <View className="flex-1 pr-3">
        <Text className="font-brand-bold text-base text-sage-950">{title}</Text>
        <Text className="mt-0.5 font-brand text-sm leading-5 text-sage-800">{body}</Text>
      </View>
      <View
        className={
          selected
            ? 'h-6 w-6 items-center justify-center rounded-full bg-sage-950'
            : 'h-6 w-6 rounded-full border-2 border-sage-500'
        }
      >
        {selected ? <View className="h-2 w-2 rounded-full bg-white" /> : null}
      </View>
    </Pressable>
  );
}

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

      <View className="items-center pb-10 pt-4">
        <SunMark width={64} />
        <Text className="mt-6 text-center font-brand-bold text-3xl tracking-tight text-sage-950">
          Welcome
        </Text>
        <Text className="mt-2 max-w-xs text-center font-brand text-base leading-6 text-sage-800">
          Sign in with Google. New here? This creates your account too.
        </Text>
      </View>

      <Text className="mb-3 font-brand-medium text-xs uppercase tracking-widest text-sage-800">
        I’m signing in as
      </Text>
      <View accessibilityRole="radiogroup">
        {ROLES.map((r) => (
          <RoleOption
            key={r.value}
            title={r.title}
            body={r.body}
            selected={role === r.value}
            onPress={() => setRole(r.value)}
          />
        ))}
      </View>

      <View className="mt-5">
        <ErrorText message={error} />
        <GoogleButton onPress={signIn} loading={busy} />
      </View>

      <Text className="mt-5 text-center font-brand text-sm leading-5 text-sage-800">
        {role === 'student'
          ? 'We only get your name and email from Google. Session invites and Meet links go to your Google Calendar.'
          : 'Google will also ask to manage events in your calendar, so bookings block the slot and online sessions get a Meet link. Signing in again reconnects it.'}
      </Text>

      <View className="mt-10 border-t border-sage-400 pt-5">
        <Text className="text-center font-brand text-xs leading-5 text-sage-700">
          Your role is set when you first sign up and can’t be switched later.
        </Text>
      </View>
    </Screen>
  );
}

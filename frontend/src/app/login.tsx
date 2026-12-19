import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { Button, ErrorText, Field, Screen, Title, TopBar } from '@/components/ui';
import { homeFor, useAuth } from '@/lib/auth';

export default function Login() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) return setError('Enter your email and password.');
    setBusy(true);
    setError(null);
    try {
      const user = await login(email.trim(), password);
      const allowed = next && next.startsWith(`/${user.role}`);
      router.replace((allowed ? next : homeFor(user)) as Href);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar />
      <Title sub="Students and counselors both log in here.">Log in</Title>
      <ErrorText message={error} />
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        placeholder="you@college.edu"
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        placeholder="••••••••"
        onSubmitEditing={submit}
      />
      <Button className="mt-2" title="Log in" loading={busy} onPress={submit} />
      <Text className="mt-6 text-center text-sm text-neutral-500">
        New here?{' '}
        <Text
          className="text-sage-950 underline"
          onPress={() => router.replace({ pathname: '/register', params: next ? { next } : {} })}
        >
          Create an account
        </Text>
      </Text>
    </Screen>
  );
}

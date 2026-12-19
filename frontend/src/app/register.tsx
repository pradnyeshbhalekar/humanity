import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import {
  CounselorForm,
  counselorPayload,
  emptyCounselorForm,
  validateCounselorForm,
} from '@/components/counselor-form';
import { Button, Divider, ErrorText, Field, Screen, Segmented, Title, TopBar } from '@/components/ui';
import { YearPicker } from '@/components/year-picker';
import type { Role } from '@/lib/api';
import { homeFor, useAuth } from '@/lib/auth';

export default function Register() {
  const params = useLocalSearchParams<{ role?: string; next?: string }>();
  const { register } = useAuth();

  const [role, setRole] = useState<Role>(params.role === 'counselor' ? 'counselor' : 'student');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [institution, setInstitution] = useState('');
  const [degree, setDegree] = useState('');
  const [year, setYear] = useState<number | null>(null);
  const [counselor, setCounselor] = useState(emptyCounselorForm);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!name.trim()) return setError('Enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email.');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (role === 'student') {
      if (!institution.trim()) return setError('Enter your college or university.');
      if (!degree.trim()) return setError('Enter your degree, e.g. B.Tech Computer Science.');
      if (!year) return setError('Pick your year of study.');
    }
    if (role === 'counselor') {
      const problem = validateCounselorForm(counselor);
      if (problem) return setError(problem);
    }

    setBusy(true);
    setError(null);
    try {
      const base = {
        role,
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() || undefined,
      };
      const user = await register(
        role === 'student'
          ? { ...base, institution: institution.trim(), degree: degree.trim(), year: year ?? undefined }
          : { ...base, ...counselorPayload(counselor) },
      );
      const next = params.next;
      router.replace((next && next.startsWith(`/${user.role}`) ? next : homeFor(user)) as Href);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar />
      <Title
        sub={
          role === 'student'
            ? 'Save your results and book a session with a counselor.'
            : 'Students who need support will be able to find and book you.'
        }
      >
        Create an account
      </Title>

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

      <Field label="Full name" value={name} onChangeText={setName} autoComplete="name" />
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
      />
      <Field
        label="Phone (optional)"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        autoComplete="tel"
        hint={role === 'student' ? 'Only shared with a counselor you book.' : undefined}
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        hint="At least 8 characters."
      />

      {role === 'student' ? (
        <>
          <Field
            label="College / university"
            placeholder="e.g. IIT Bombay"
            value={institution}
            onChangeText={setInstitution}
            hint="Used to show you counselors on your campus."
          />
          <Field
            label="Degree"
            placeholder="e.g. B.Tech Computer Science"
            value={degree}
            onChangeText={setDegree}
          />
          <YearPicker value={year} onChange={setYear} />
        </>
      ) : (
        <>
          <Divider />
          <Text className="mb-4 text-base font-semibold text-sage-950">Your practice</Text>
          <CounselorForm value={counselor} onChange={setCounselor} />
        </>
      )}

      <ErrorText message={error} />
      <Button className="mt-2" title="Create account" loading={busy} onPress={submit} />

      <Text className="mt-6 text-center text-sm text-neutral-500">
        Already have an account?{' '}
        <Text
          className="text-sage-950 underline"
          onPress={() =>
            router.replace({ pathname: '/login', params: params.next ? { next: params.next } : {} })
          }
        >
          Log in
        </Text>
      </Text>
    </Screen>
  );
}

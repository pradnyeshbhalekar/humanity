import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Text } from '@/components/text';
import { CalendarStatus } from '@/components/calendar-status';
import {
  CounselorForm,
  counselorPayload,
  emptyCounselorForm,
  validateCounselorForm,
} from '@/components/counselor-form';
import { Button, Divider, ErrorText, Field, Screen, Title, TopBar } from '@/components/ui';
import { YearPicker } from '@/components/year-picker';
import { api } from '@/lib/api';
import { destinationAfterSignIn, homeFor, useAuth } from '@/lib/auth';
import { firstName } from '@/lib/format';

// After a first Google sign-in: collect what Google doesn't give us.
export default function Onboarding() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { user, setUser, logout } = useAuth();

  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [institution, setInstitution] = useState(user?.institution ?? '');
  const [degree, setDegree] = useState(user?.degree ?? '');
  const [year, setYear] = useState<number | null>(user?.year ?? null);
  const [counselor, setCounselor] = useState(emptyCounselorForm);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!user) return <Redirect href={{ pathname: '/login', params: next ? { next } : {} }} />;
  if (user.profile_complete) return <Redirect href={homeFor(user)} />;

  const student = user.role === 'student';

  const submit = async () => {
    if (!name.trim()) return setError('Enter your name.');
    if (student) {
      if (!institution.trim()) return setError('Enter your college or university.');
      if (!degree.trim()) return setError('Enter your degree, e.g. B.Tech Computer Science.');
      if (!year) return setError('Pick your year of study.');
    } else {
      const problem = validateCounselorForm(counselor);
      if (problem) return setError(problem);
    }

    setBusy(true);
    setError(null);
    try {
      const base = { name: name.trim(), phone: phone.trim() || null };
      const res = await api.updateMe(
        student
          ? { ...base, institution: institution.trim(), degree: degree.trim(), year }
          : { ...base, ...counselorPayload(counselor) },
      );
      setUser(res.user);
      router.replace(destinationAfterSignIn(res.user, next));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar back={false} />
      <Title
        sub={
          student
            ? 'A few details so we can show you counselors on your campus.'
            : 'Students will see this when they look for a counselor.'
        }
      >
        Welcome, {firstName(user.name)}
      </Title>

      <Field label="Full name" value={name} onChangeText={setName} autoComplete="name" />
      <Field
        label="Email"
        value={user.email}
        editable={false}
        hint={
          student
            ? 'From your Google account. Session invites are sent here.'
            : 'From your Google account. Shown to students on your profile.'
        }
      />
      <Field
        label="Phone (optional)"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        autoComplete="tel"
        hint={student ? 'Only shared with a counselor you book.' : 'Not shown on your public profile.'}
      />

      {student ? (
        <>
          <Field
            label="College / university"
            placeholder="e.g. IIT Bombay"
            value={institution}
            onChangeText={setInstitution}
            hint="Used to show you counselors on your campus."
          />
          <Field label="Degree" placeholder="e.g. B.Tech Computer Science" value={degree} onChangeText={setDegree} />
          <YearPicker value={year} onChange={setYear} />
        </>
      ) : (
        <>
          <CalendarStatus />
          <Divider />
          <Text className="mb-4 text-base font-brand-semibold text-sage-950">Your practice</Text>
          <CounselorForm value={counselor} onChange={setCounselor} />
        </>
      )}

      <ErrorText message={error} />
      <Button className="mt-2" title="Continue" loading={busy} onPress={submit} />
      <Button
        className="mt-3"
        variant="ghost"
        title="Not you? Sign out"
        onPress={async () => {
          await logout();
          router.replace('/');
        }}
      />
    </Screen>
  );
}

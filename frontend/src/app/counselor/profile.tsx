import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { HelpLinks } from '@/components/help-links';
import { Text } from '@/components/text';
import { CalendarStatus } from '@/components/calendar-status';
import { CounselorCard } from '@/components/counselor-card';
import {
  CounselorForm,
  counselorFormFrom,
  counselorPayload,
  emptyCounselorForm,
  validateCounselorForm,
} from '@/components/counselor-form';
import { Button, Divider, ErrorText, Field, Notice, Screen, Section, Title, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export default function CounselorProfileScreen() {
  const { user, setUser, logout } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [form, setForm] = useState(user?.counselor ? counselorFormFrom(user.counselor) : emptyCounselorForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const save = async () => {
    if (!name.trim()) return setError('Enter your name.');
    const problem = validateCounselorForm(form);
    if (problem) return setError(problem);
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const res = await api.updateMe({ name: name.trim(), phone: phone.trim() || null, ...counselorPayload(form) });
      setUser(res.user);
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const preview = user?.counselor
    ? { ...user.counselor, ...counselorPayload(form), name: name || user.name }
    : null;

  return (
    <Screen>
      <TopBar backTo="/counselor" />
      <View className="mb-2">
        <Avatar name={user?.name ?? ''} url={user?.avatar_url} size={72} />
      </View>
      <Title sub={`Signed in with Google as ${user?.email ?? ''}`}>Your profile</Title>
      <CalendarStatus />

      {preview ? (
        <Section title="How students see you">
          <CounselorCard counselor={preview} />
        </Section>
      ) : null}

      <Field label="Full name" value={name} onChangeText={setName} />
      <Field
        label="Phone"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        hint="Not shown on your public profile."
      />
      <Divider />
      <Text className="mb-4 text-base font-brand-semibold text-sage-950">Your practice</Text>
      <CounselorForm value={form} onChange={setForm} />

      {saved ? <Notice>Saved. Students now see your updated profile.</Notice> : null}
      <ErrorText message={error} />
      <Button className="mt-2" title="Save profile" loading={busy} onPress={save} />
      <Divider />
      <HelpLinks />
      <Button
        className="mt-6"
        variant="secondary"
        title="Log out"
        onPress={async () => {
          await logout();
          router.replace('/');
        }}
      />
    </Screen>
  );
}

import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { HelpLinks } from '@/components/help-links';
import { Button, Divider, ErrorText, Field, Notice, Screen, Title, TopBar } from '@/components/ui';
import { YearPicker } from '@/components/year-picker';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export default function StudentProfile() {
  const { user, setUser, logout } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [institution, setInstitution] = useState(user?.institution ?? '');
  const [degree, setDegree] = useState(user?.degree ?? '');
  const [year, setYear] = useState<number | null>(user?.year ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const save = async () => {
    if (!name.trim() || !institution.trim() || !degree.trim() || !year)
      return setError('Name, college, degree and year are required.');
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const res = await api.updateMe({
        name: name.trim(),
        phone: phone.trim() || null,
        institution: institution.trim(),
        degree: degree.trim(),
        year,
      });
      setUser(res.user);
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar backTo="/student" />
      <View className="mb-2">
        <Avatar name={user?.name ?? ''} url={user?.avatar_url} size={72} />
      </View>
      <Title sub={`Signed in with Google as ${user?.email ?? ''}`}>Profile</Title>
      {saved ? <Notice>Saved.</Notice> : null}
      <ErrorText message={error} />
      <Field label="Full name" value={name} onChangeText={setName} />
      <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Field
        label="College / university"
        value={institution}
        onChangeText={setInstitution}
        hint="Campus counselors are matched on this."
      />
      <Field label="Degree" placeholder="e.g. B.Tech Computer Science" value={degree} onChangeText={setDegree} />
      <YearPicker value={year} onChange={setYear} />
      <Button className="mt-2" title="Save" loading={busy} onPress={save} />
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

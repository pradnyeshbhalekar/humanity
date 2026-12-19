import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { CounselorCard } from '@/components/counselor-card';
import { Chip, Empty, ErrorText, Field, Loading, Notice, Screen, Segmented, Title, TopBar } from '@/components/ui';
import { api, type CounselorType, type Mode } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useFetch } from '@/lib/use-fetch';

export default function Counselors() {
  const { user } = useAuth();
  const [type, setType] = useState<CounselorType>('campus');
  const [mode, setMode] = useState<Mode | undefined>();
  const [q, setQ] = useState('');

  const { data, loading, error } = useFetch(async () => {
    const [list, mine] = await Promise.all([api.counselors({ type, mode }), api.myAssessments()]);
    return { counselors: list.counselors, latest: mine.assessments[0] };
  }, `${type}|${mode ?? ''}`);

  const term = q.trim().toLowerCase();
  const counselors = (data?.counselors ?? []).filter(
    (c) =>
      !term ||
      [c.name, c.city, c.languages, c.bio, c.qualifications]
        .filter(Boolean)
        .some((s) => s!.toLowerCase().includes(term)),
  );

  return (
    <Screen>
      <TopBar backTo="/student" />
      <Title sub="Pick someone you feel comfortable with. You can see their background before booking.">
        Find a counselor
      </Title>

      {data && !data.latest?.can_book ? (
        <Notice>
          Booking opens when your latest check-in shows moderate or severe hopelessness. You can still browse
          counselors, and helplines are always available.
        </Notice>
      ) : null}

      <Segmented
        value={type}
        onChange={setType}
        options={[
          { value: 'campus', label: 'On campus' },
          { value: 'external', label: 'Outside campus' },
        ]}
      />

      <View className="mt-4 flex-row flex-wrap">
        <Chip label="Any session" selected={!mode} onPress={() => setMode(undefined)} />
        <Chip label="Online" selected={mode === 'online'} onPress={() => setMode('online')} />
        <Chip label="In person" selected={mode === 'offline'} onPress={() => setMode('offline')} />
      </View>

      <Field
        className="mt-2"
        label="Search"
        placeholder="Name, city or language"
        value={q}
        onChangeText={setQ}
        autoCapitalize="none"
      />

      <ErrorText message={error} />
      {loading && !data ? (
        <Loading />
      ) : counselors.length ? (
        counselors.map((c) => (
          <CounselorCard key={c.id} counselor={c} onPress={() => router.push(`/student/counselor/${c.id}`)} />
        ))
      ) : type === 'campus' ? (
        <Empty title="No campus counselors yet">
          No counselors from {user?.institution ?? 'your campus'} have joined yet. Try Outside campus.
        </Empty>
      ) : (
        <Empty title="No counselors found">Try a different filter or search.</Empty>
      )}
    </Screen>
  );
}

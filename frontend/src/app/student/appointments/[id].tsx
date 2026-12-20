import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { Text } from '@/components/text';
import { Badge, Button, ErrorText, Loading, Notice, Row, Screen, Section, Small, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { formatDate, formatTime, STATUS_LABEL } from '@/lib/format';
import { useFetch } from '@/lib/use-fetch';

const NEXT_STEP: Record<string, string> = {
  pending: "Your request has been sent. You'll see the confirmation here once the counselor responds.",
  accepted: 'Your session is confirmed.',
  declined: 'The counselor could not take this session. You can request another time or another counselor.',
  cancelled: 'You cancelled this session.',
  completed: 'This session is complete.',
};

export default function StudentAppointment() {
  const { id, booked } = useLocalSearchParams<{ id: string; booked?: string }>();
  const { data: a, loading, error, setData } = useFetch(() => api.appointment(id).then((r) => r.appointment), id);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const cancel = async () => {
    setBusy(true);
    setActionError(null);
    try {
      setData((await api.updateAppointment(id, { action: 'cancel' })).appointment);
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <TopBar backTo="/student/appointments" />
      <ErrorText message={error} />
      {loading && !a ? (
        <Loading />
      ) : a ? (
        <>
          {booked && a.status === 'pending' ? <Notice>Request sent to {a.counselor.name}.</Notice> : null}

          <Text className="text-xs font-brand-medium uppercase tracking-widest text-sage-800">Session with</Text>
          <Text className="mt-2 text-3xl font-brand-semibold tracking-tight text-sage-950">{a.counselor.name}</Text>
          <Text className="mt-1 text-base text-sage-800">
            {formatDate(a.scheduled_at)} · {formatTime(a.time)} IST
          </Text>
          <View className="mt-3 flex-row flex-wrap">
            <Badge label={STATUS_LABEL[a.status]} solid={a.status === 'accepted'} />
            <Badge label={a.mode === 'online' ? 'Online' : 'In person'} />
          </View>

          <Text className="mt-5 text-base leading-6 text-sage-900">{NEXT_STEP[a.status]}</Text>

          {a.in_calendar && (a.status === 'pending' || a.status === 'accepted') ? (
            <View className="mt-5">
              <Notice>
                It’s in your Google Calendar ({a.student.email})
                {a.mode === 'online' && a.meeting_link ? ', with the Google Meet link.' : '.'}
                {a.status === 'pending' ? ' It stays marked as requested until the counselor confirms.' : ''}
              </Notice>
            </View>
          ) : null}

          {a.status === 'accepted' && a.mode === 'online' && a.meeting_link ? (
            <Button className="mt-5" title="Join meeting" onPress={() => Linking.openURL(a.meeting_link!)} />
          ) : null}

          <View className="mb-8 mt-6">
            <Row label="Meeting link" value={a.meeting_link} />
            <Row label="Where" value={a.mode === 'offline' ? (a.location ?? a.counselor.address) : null} />
            <Row label="Counselor's note" value={a.counselor_message} />
            <Row label="Your message" value={a.note} />
            <Row label="Counselor's email" value={a.counselor.email} />
            <Row label="Counselor based in" value={a.counselor.city} />
          </View>

          {a.status === 'pending' || a.status === 'accepted' ? (
            <Section title="Can't make it?">
              <ErrorText message={actionError} />
              <Button variant="secondary" title="Cancel session" loading={busy} onPress={cancel} />
              <Small className="mt-2">The counselor will see that you cancelled.</Small>
            </Section>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

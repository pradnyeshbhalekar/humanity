import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';

import { modesLabel } from '@/components/counselor-card';
import {
  Badge,
  Button,
  Chip,
  ErrorText,
  Field,
  Loading,
  Notice,
  Row,
  Screen,
  Section,
  Segmented,
  Small,
  TopBar,
} from '@/components/ui';
import { api, type Mode } from '@/lib/api';
import { formatTime, nowIstTime, SLOTS, upcomingDates } from '@/lib/format';
import { useFetch } from '@/lib/use-fetch';

const DATES = upcomingDates(14);

export default function CounselorProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error } = useFetch(async () => {
    const [c, mine] = await Promise.all([api.counselor(id), api.myAssessments()]);
    return { counselor: c.counselor, latest: mine.assessments[0] };
  }, id);

  const counselor = data?.counselor;
  const canBook = !!data?.latest?.can_book;

  const [preferredMode, setMode] = useState<Mode>('online');
  const [date, setDate] = useState(DATES[0].iso);
  const [time, setTime] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [booked, setBooked] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [bookError, setBookError] = useState<string | null>(null);

  // Only one session type offered? Use it, whatever was picked.
  const mode: Mode =
    counselor && !counselor.offers_online ? 'offline' : counselor && !counselor.offers_offline ? 'online' : preferredMode;

  const pickDate = (iso: string) => {
    setDate(iso);
    setTime(null);
  };

  useEffect(() => {
    if (!canBook) return;
    api
      .bookedSlots(id, date)
      .then((r) => setBooked(r.booked))
      .catch(() => setBooked([]));
  }, [id, date, canBook]);

  const now = nowIstTime();
  const slotTaken = (slot: string) => booked.includes(slot) || (date === DATES[0].iso && slot <= now);

  const book = async () => {
    if (!counselor || !time) return;
    setSubmitting(true);
    setBookError(null);
    try {
      const { appointment } = await api.createAppointment({
        counselor_id: counselor.id,
        mode,
        date,
        time,
        note: note.trim() || undefined,
      });
      router.replace({ pathname: '/student/appointments/[id]', params: { id: appointment.id, booked: '1' } });
    } catch (e) {
      setBookError((e as Error).message);
      setSubmitting(false);
    }
  };

  if (loading && !data) {
    return (
      <Screen>
        <TopBar backTo="/student/counselors" />
        <Loading />
      </Screen>
    );
  }

  if (!counselor) {
    return (
      <Screen>
        <TopBar backTo="/student/counselors" />
        <ErrorText message={error ?? 'Counselor not found.'} />
      </Screen>
    );
  }

  const selectedDate = DATES.find((d) => d.iso === date);

  return (
    <Screen
      footer={
        canBook ? (
          <View>
            <ErrorText message={bookError} />
            <Button
              title={
                time
                  ? `Request ${selectedDate?.label} · ${formatTime(time)}`
                  : 'Pick a time to request a session'
              }
              disabled={!time}
              loading={submitting}
              onPress={book}
            />
          </View>
        ) : undefined
      }
    >
      <TopBar backTo="/student/counselors" />

      <Text className="text-3xl font-semibold tracking-tight text-sage-950">{counselor.name}</Text>
      <Text className="mt-1 text-base text-sage-800">
        {counselor.type === 'campus' ? `Campus counselor · ${counselor.institution}` : 'Independent counselor'}
      </Text>
      <View className="mt-3 flex-row flex-wrap">
        {counselor.offers_online ? <Badge label="Online" /> : null}
        {counselor.offers_offline ? <Badge label="In person" /> : null}
      </View>

      <Text className="mt-5 text-base leading-6 text-sage-900">{counselor.bio}</Text>

      <View className="mb-8 mt-6">
        <Row
          label="Email"
          value={
            <Text
              accessibilityRole="link"
              onPress={() => Linking.openURL(`mailto:${counselor.email}`)}
              className="text-sm text-sage-950 underline"
            >
              {counselor.email}
            </Text>
          }
        />
        <Row label="Based in" value={counselor.city} />
        <Row label="Sessions" value={modesLabel(counselor)} />
        <Row label="Qualifications" value={counselor.qualifications} />
        <Row
          label="Experience"
          value={counselor.experience_years ? `${counselor.experience_years} years` : null}
        />
        <Row label="Languages" value={counselor.languages} />
        <Row label="Address" value={counselor.offers_offline ? counselor.address : null} />
      </View>

      {!canBook ? (
        <Notice>
          Booking opens when your latest check-in shows moderate or severe hopelessness. If you’re struggling
          now, the helplines are free and open.
        </Notice>
      ) : (
        <>
          {counselor.offers_online && counselor.offers_offline ? (
            <Section title="Session type">
              <Segmented
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'online', label: 'Online' },
                  { value: 'offline', label: 'In person' },
                ]}
              />
            </Section>
          ) : null}

          <Section title="Day">
            <View className="flex-row flex-wrap">
              {DATES.map((d) => (
                <Chip
                  key={d.iso}
                  label={d.label}
                  sub={d.day}
                  selected={d.iso === date}
                  onPress={() => pickDate(d.iso)}
                />
              ))}
            </View>
          </Section>

          <Section title="Time (IST)">
            <View className="flex-row flex-wrap">
              {SLOTS.map((slot) => (
                <Chip
                  key={slot}
                  label={formatTime(slot)}
                  selected={slot === time}
                  disabled={slotTaken(slot)}
                  onPress={() => setTime(slot)}
                />
              ))}
            </View>
            <Small className="mt-1">Crossed-out times are taken or already past.</Small>
          </Section>

          <Field
            label="Message for the counselor (optional)"
            placeholder="Anything you'd like them to know before the session"
            value={note}
            onChangeText={setNote}
            multiline
            maxLength={500}
          />
          <Small>
            The time is held for you as soon as you request it. If the counselor uses Google Calendar, you’ll
            also get an invite in your Google Calendar{mode === 'online' ? ' with a Google Meet link' : ''}.
            They’ll see your name, contact details and check-in result, and confirm the session.
          </Small>
        </>
      )}
    </Screen>
  );
}

import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Text } from '@/components/text';
import { SeverityScale } from '@/components/severity-scale';
import {
  Badge,
  Button,
  Card,
  ErrorText,
  Field,
  Loading,
  Row,
  Screen,
  Section,
  Small,
  TopBar,
} from '@/components/ui';
import { api, type Appointment } from '@/lib/api';
import { BHS_QUESTIONS, itemScores } from '@/lib/bhs';
import { courseLabel, formatDate, formatDateTime, formatTime, STATUS_LABEL } from '@/lib/format';
import { useFetch } from '@/lib/use-fetch';

export default function CounselorAppointment() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: a, loading, error, setData } = useFetch(
    () => api.appointment(id).then((r) => r.appointment),
    id,
  );

  const [showAnswers, setShowAnswers] = useState(false);

  if (loading && !a) {
    return (
      <Screen>
        <TopBar backTo="/counselor" />
        <Loading />
      </Screen>
    );
  }
  if (!a) {
    return (
      <Screen>
        <TopBar backTo="/counselor" />
        <ErrorText message={error ?? 'Appointment not found.'} />
      </Screen>
    );
  }

  const s = a.student;
  const editable = a.status === 'pending' || a.status === 'accepted';

  return (
    <Screen>
      <TopBar backTo="/counselor" />

      <Text className="text-xs font-brand-medium uppercase tracking-widest text-sage-800">
        {a.status === 'pending' ? 'Session request' : 'Session'}
      </Text>
      <Text className="mt-2 text-3xl font-brand-semibold tracking-tight text-sage-950">{s.name}</Text>
      <Text className="mt-1 text-base text-sage-800">
        {formatDate(a.scheduled_at)} · {formatTime(a.time)} IST
      </Text>
      <View className="mb-8 mt-3 flex-row flex-wrap">
        <Badge label={STATUS_LABEL[a.status]} solid={a.status === 'accepted'} />
        <Badge label={a.mode === 'online' ? 'Online' : 'In person'} />
        {a.in_calendar && (a.status === 'pending' || a.status === 'accepted') ? (
          <Badge label="In your Google Calendar" />
        ) : null}
      </View>

      <Section title="Student">
        <Row label="Email" value={<ContactLink href={`mailto:${s.email}`} label={s.email} />} />
        <Row label="Phone" value={s.phone ? <ContactLink href={`tel:${s.phone}`} label={s.phone} /> : null} />
        <Row label="College" value={s.institution} />
        <Row label="Course" value={courseLabel(s)} />
        <Row label="Message" value={a.note} />
        <Row label="Requested" value={formatDateTime(a.created_at)} />
      </Section>

      {a.assessment ? (
        <Section title="Check-in result">
          <Card>
            <View className="flex-row items-end justify-between">
              <Text className="text-2xl font-brand-semibold text-sage-950">{a.assessment.label}</Text>
              <Text className="text-base text-sage-800">{a.assessment.score} / 20</Text>
            </View>
            <Small className="mt-0.5">Taken {formatDate(a.assessment.created_at)}</Small>
            <View className="mt-4">
              <SeverityScale severity={a.assessment.severity} />
            </View>
            {a.assessment.severity === 'severe' ? (
              <Text className="mt-4 text-sm font-brand-medium leading-5 text-sage-950">
                Severe: this student needs support as soon as possible.
              </Text>
            ) : (
              <Text className="mt-4 text-sm leading-5 text-sage-900">
                Moderate: may not be in immediate danger, but should be checked on frequently.
              </Text>
            )}
            <Pressable onPress={() => setShowAnswers(!showAnswers)} className="mt-4">
              <Text className="text-sm text-sage-950 underline">
                {showAnswers ? 'Hide answers' : 'Show all 20 answers'}
              </Text>
            </Pressable>
            {showAnswers ? (
              <View className="mt-3">
                {a.assessment.answers.map((answer, i) => {
                  const scored = itemScores(i, answer);
                  return (
                    <View key={i} className="flex-row border-t border-sage-400 py-2">
                      <Text className="w-6 text-xs text-sage-800">{i + 1}</Text>
                      <Text
                        className={
                          scored ? 'flex-1 text-sm font-brand-medium text-sage-950' : 'flex-1 text-sm text-sage-800'
                        }
                      >
                        {BHS_QUESTIONS[i]}
                      </Text>
                      <Text className={scored ? 'ml-3 text-sm font-brand-semibold text-sage-950' : 'ml-3 text-sm text-sage-700'}>
                        {answer ? 'True' : 'False'}
                      </Text>
                    </View>
                  );
                })}
                <Small className="mt-2">Bold answers add to the hopelessness score.</Small>
              </View>
            ) : null}
          </Card>
        </Section>
      ) : null}

      {editable ? (
        <RespondForm key={`${a.id}-${a.updated_at}`} appointment={a} onChange={setData} />      ) : (
        <Section title="Details">
          <Row label="Meeting link" value={a.meeting_link} />
          <Row label="Location" value={a.mode === 'offline' ? a.location : null} />
          <Row label="Your message" value={a.counselor_message} />
          <ClosedNote appointment={a} />
        </Section>
      )}
    </Screen>
  );
}

function ContactLink({ href, label }: { href: string; label: string }) {
  return (
    <Text onPress={() => Linking.openURL(href)} className="text-sm text-sage-950 underline">
      {label}
    </Text>
  );
}

function ClosedNote({ appointment }: { appointment: Appointment }) {
  const text =
    appointment.status === 'cancelled'
      ? 'The student cancelled this session.'
      : appointment.status === 'declined'
        ? 'You declined this request.'
        : 'This session is complete.';
  return <Small className="mt-3">{text}</Small>;
}

type Action = 'accept' | 'decline' | 'update' | 'complete';

// Keyed on the appointment's updated_at, so fields reset from the server copy after each save.
function RespondForm({
  appointment: a,
  onChange,
}: {
  appointment: Appointment;
  onChange: (appointment: Appointment) => void;
}) {
  const [link, setLink] = useState(a.meeting_link ?? '');
  const [location, setLocation] = useState(a.location ?? a.counselor.address ?? '');
  const [message, setMessage] = useState(a.counselor_message ?? '');
  const [busy, setBusy] = useState<Action | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: Action) => {
    const needsPlace = action === 'accept' || action === 'update';
    if (needsPlace && a.mode === 'online' && !link.trim()) {
      return setError('Add a meeting link (Google Meet, Zoom, etc.) so the student can join.');
    }
    if (needsPlace && a.mode === 'offline' && !location.trim()) {
      return setError('Add where the student should come for the session.');
    }
    setBusy(action);
    setError(null);
    try {
      const res = await api.updateAppointment(a.id, {
        action,
        message: message.trim() || undefined,
        ...(a.mode === 'online'
          ? { meeting_link: link.trim() || undefined }
          : { location: location.trim() || undefined }),
      });
      onChange(res.appointment);
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  };

  return (
    <Section title={a.status === 'pending' ? 'Respond' : 'Session details'}>
      {a.mode === 'online' ? (
        <Field
          label="Meeting link"
          placeholder="https://meet.google.com/..."
          value={link}
          onChangeText={setLink}
          autoCapitalize="none"
          keyboardType="url"
          hint={
            a.in_calendar && a.meeting_link
              ? 'Google Meet link made with the calendar event. Replace it if you use another app.'
              : undefined
          }
        />
      ) : (
        <Field label="Where to meet" placeholder="Room / address" value={location} onChangeText={setLocation} />
      )}
      <Field
        label="Message to the student (optional)"
        placeholder="e.g. Looking forward to meeting you. Call me if anything changes."
        value={message}
        onChangeText={setMessage}
        multiline
        maxLength={500}
      />
      <ErrorText message={error} />
      {a.status === 'pending' ? (
        <>
          <Button title="Accept session" loading={busy === 'accept'} disabled={!!busy} onPress={() => run('accept')} />
          <Button
            className="mt-3"
            variant="secondary"
            title="Decline"
            loading={busy === 'decline'}
            disabled={!!busy}
            onPress={() => run('decline')}
          />
          <Small className="mt-2">If you decline, the student can request another counselor.</Small>
        </>
      ) : (
        <>
          <Button title="Save changes" loading={busy === 'update'} disabled={!!busy} onPress={() => run('update')} />
          <Button
            className="mt-3"
            variant="secondary"
            title="Mark as completed"
            loading={busy === 'complete'}
            disabled={!!busy}
            onPress={() => run('complete')}
          />
        </>
      )}
    </Section>
  );
}

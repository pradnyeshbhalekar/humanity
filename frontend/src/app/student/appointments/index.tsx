import { router } from 'expo-router';

import { AppointmentCard } from '@/components/appointment-card';
import { Empty, ErrorText, Loading, Screen, Section, Title, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { useFetch } from '@/lib/use-fetch';

export default function StudentAppointments() {
  const { data, loading, error } = useFetch(() => api.appointments().then((r) => r.appointments));

  const now = new Date();
  const all = data ?? [];
  const upcoming = all.filter(
    (a) => (a.status === 'pending' || a.status === 'accepted') && new Date(a.scheduled_at) > now,
  );
  const past = all.filter((a) => !upcoming.includes(a)).reverse();

  return (
    <Screen>
      <TopBar backTo="/student" />
      <Title>Your sessions</Title>
      <ErrorText message={error} />
      {loading && !data ? (
        <Loading />
      ) : !all.length ? (
        <Empty title="No sessions yet">When you request a session with a counselor it will show up here.</Empty>
      ) : (
        <>
          <Section title="Upcoming">
            {upcoming.length ? (
              upcoming.map((a) => (
                <AppointmentCard
                  key={a.id}
                  appointment={a}
                  viewer="student"
                  onPress={() => router.push(`/student/appointments/${a.id}`)}
                />
              ))
            ) : (
              <Empty title="Nothing coming up" />
            )}
          </Section>
          {past.length ? (
            <Section title="Past & closed">
              {past.map((a) => (
                <AppointmentCard
                  key={a.id}
                  appointment={a}
                  viewer="student"
                  onPress={() => router.push(`/student/appointments/${a.id}`)}
                />
              ))}
            </Section>
          ) : null}
        </>
      )}
    </Screen>
  );
}

import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Text } from '@/components/text';
import { AppointmentCard } from '@/components/appointment-card';
import { SeverityScale } from '@/components/severity-scale';
import { Button, Card, Empty, ErrorText, Loading, Screen, Section, TextLink, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { severityInfo } from '@/lib/bhs';
import { firstName, formatDate } from '@/lib/format';
import { useFetch } from '@/lib/use-fetch';

export default function StudentHome() {
  const { user } = useAuth();
  const { data, loading, error } = useFetch(async () => {
    const [a, b] = await Promise.all([api.myAssessments(), api.appointments()]);
    return { assessments: a.assessments, appointments: b.appointments };
  });

  const latest = data?.assessments[0];
  const upcoming = (data?.appointments ?? []).filter(
    (a) => (a.status === 'pending' || a.status === 'accepted') && new Date(a.scheduled_at) > new Date(),
  );

  return (
    <Screen>
      <TopBar
        back={false}
        right={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Profile"
              hitSlop={8}
              onPress={() => router.push('/student/profile')}
              className="active:opacity-70"
            >
              <Avatar name={user?.name ?? ''} url={user?.avatar_url} size={36} />
            </Pressable>
        }
      />
      <Text className="mb-8 text-2xl font-brand-semibold tracking-tight text-sage-950">
        Hi, {firstName(user?.name)}
      </Text>

      <ErrorText message={error} />
      {loading && !data ? (
        <Loading />
      ) : (
        <>
          <Section title="Your check-in">
            {latest ? (
              <Card>
                <View className="flex-row items-end justify-between">
                  <View>
                    <Text className="text-2xl font-brand-semibold text-sage-950">{latest.label}</Text>
                    <Text className="mt-0.5 text-sm text-sage-800">
                      Score {latest.score}/20 · {formatDate(latest.created_at)}
                    </Text>
                  </View>
                </View>
                <View className="mt-5">
                  <SeverityScale severity={latest.severity} />
                </View>
                <Text className="mt-4 text-sm leading-5 text-sage-900">
                  {severityInfo(latest.severity).summary}
                </Text>
                {latest.can_book ? (
                  <Button className="mt-4" title="Find a counselor" onPress={() => router.push('/student/counselors')} />
                ) : null}
                <Button
                  className="mt-2"
                  variant={latest.can_book ? 'ghost' : 'secondary'}
                  title="Take it again"
                  onPress={() => router.push('/assessment')}
                />
              </Card>
            ) : (
              <Card>
                <Text className="text-base font-brand-semibold text-sage-950">Start with a short check-in</Text>
                <Text className="mt-1 text-sm leading-5 text-sage-800">
                  20 true-or-false statements about how you’ve felt this past week.
                </Text>
                <Button className="mt-4" title="Take the assessment" onPress={() => router.push('/assessment')} />
              </Card>
            )}
          </Section>

          <Section
            title="Upcoming sessions"
            action={
              data?.appointments.length ? (
                <TextLink onPress={() => router.push('/student/appointments')}>See all</TextLink>
              ) : undefined
            }
          >
            {upcoming.length ? (
              upcoming.slice(0, 3).map((a) => (
                <AppointmentCard
                  key={a.id}
                  appointment={a}
                  viewer="student"
                  onPress={() => router.push(`/student/appointments/${a.id}`)}
                />
              ))
            ) : (
              <Empty title="No upcoming sessions">
                {latest?.can_book
                  ? 'Book a counselor on your campus or outside it.'
                  : 'If your check-in shows moderate or severe hopelessness, you can book a counselor here.'}
              </Empty>
            )}
          </Section>
        </>
      )}

      <Section title="Need to talk now?">
        <Button variant="secondary" title="Mental health helplines" onPress={() => router.push('/helplines')} />
      </Section>
    </Screen>
  );
}

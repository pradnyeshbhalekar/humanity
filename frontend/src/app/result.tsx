import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { call, HelplineList } from '@/components/helpline-list';
import { SeverityScale } from '@/components/severity-scale';
import { Button, Screen, Section, Small, TopBar } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { scoreToInfo } from '@/lib/bhs';

export default function Result() {
  const { score: raw } = useLocalSearchParams<{ score?: string }>();
  const { user } = useAuth();
  const score = Math.min(20, Math.max(0, Number(raw) || 0));
  const info = scoreToInfo(score);
  const severe = info.severity === 'severe';

  const findCounselor = () => {
    if (user?.role === 'student') router.push('/student/counselors');
    else router.push({ pathname: '/register', params: { next: '/student/counselors' } });
  };

  return (
    <Screen>
      <TopBar back={false} />

      {severe ? (
        <View className="mb-8 rounded-2xl bg-sage p-5">
          <Text className="text-lg font-semibold text-sage-950">Please talk to someone today</Text>
          <Text className="mt-1 text-sm leading-5 text-sage-900">
            You don’t have to wait for an appointment. Tele-MANAS is free, confidential and open 24x7.
          </Text>
          <View className="mt-4 flex-row flex-wrap">
            <Pressable
              onPress={() => call('14416')}
              accessibilityRole="link"
              className="mb-2 mr-2 rounded-xl bg-sage-950 px-4 py-2.5 active:bg-sage-800"
            >
              <Text className="text-sm font-semibold text-white">Call 14416</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/helplines')}
              className="mb-2 rounded-xl border border-sage-700 px-4 py-2.5 active:bg-sage-400"
            >
              <Text className="text-sm font-medium text-sage-950">More helplines</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <Text className="text-xs font-medium uppercase tracking-widest text-neutral-500">Your result</Text>
      <View className="mt-3 flex-row items-end">
        <Text className="text-6xl font-semibold tracking-tight text-sage-950">{score}</Text>
        <Text className="mb-2 ml-1 text-xl text-neutral-400">/ 20</Text>
      </View>
      <Text className="mt-1 text-2xl font-semibold text-sage-950">{info.label}</Text>
      <Text className="mt-3 text-base leading-6 text-neutral-600">{info.summary}</Text>

      <View className="my-8">
        <SeverityScale severity={info.severity} />
      </View>

      {info.can_book ? (
        <View className="mb-8 rounded-2xl border border-sage-400 bg-sage-50 p-5">
          <Text className="text-lg font-semibold text-sage-950">Talk to a counselor</Text>
          <Text className="mt-1 text-sm leading-5 text-neutral-500">
            Choose a counselor on your campus or one outside it, online or in person.
            {user ? '' : ' Create a free account to book. Your answers will be saved to it.'}
          </Text>
          <Button className="mt-4" title="Find a counselor" onPress={findCounselor} />
          {!user ? (
            <Button
              className="mt-2"
              variant="ghost"
              title="I already have an account"
              onPress={() => router.push({ pathname: '/login', params: { next: '/student/counselors' } })}
            />
          ) : null}
        </View>
      ) : (
        <View className="mb-8">
          <Button
            title={user ? 'Back to home' : 'Done'}
            onPress={() => router.replace(user ? (user.role === 'counselor' ? '/counselor' : '/student') : '/')}
          />
          <Button
            className="mt-3"
            variant="secondary"
            title="Retake later"
            onPress={() => router.replace('/assessment')}
          />
        </View>
      )}

      {!severe ? (
        <Section title="If you need to talk now">
          <HelplineList limit={3} />
          <Button
            className="mt-3 self-start"
            variant="ghost"
            title="All helplines →"
            onPress={() => router.push('/helplines')}
          />
        </Section>
      ) : null}

      <Small className="text-center">
        The Beck Hopelessness Scale is a screening tool, not a diagnosis.
      </Small>
    </Screen>
  );
}

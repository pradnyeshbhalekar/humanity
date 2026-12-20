import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/text';
import { call, HelplineList } from '@/components/helpline-list';
import { SeverityScale } from '@/components/severity-scale';
import { Button, Loading, Screen, Section, Small, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { loadPendingAnswers, useAuth } from '@/lib/auth';
import { scoreBhs, scoreToInfo } from '@/lib/bhs';
import { recallResult } from '@/lib/last-result';

/** The score to show, from a source the URL can't change: the check-in just taken (in memory), else
 *  a student's latest result from the server, else a visitor's answers saved on this device. With
 *  none of those (e.g. someone opened /result directly), they're sent to take the check-in. */
function useTrustedScore(): number | null {
  const { user } = useAuth();
  const remembered = recallResult(user?.id ?? null);
  const [fetched, setFetched] = useState<number | null>(null);

  useEffect(() => {
    if (remembered !== null) return;
    let cancelled = false;
    (async () => {
      let score: number | null = null;
      try {
        if (user?.role === 'student') {
          score = (await api.myAssessments()).assessments[0]?.score ?? null; // newest first
        } else if (!user) {
          const answers = await loadPendingAnswers();
          score = answers ? scoreBhs(answers).score : null;
        }
      } catch {
        score = null;
      }
      if (cancelled) return;
      if (score === null) router.replace('/assessment');
      else setFetched(score);
    })();
    return () => {
      cancelled = true;
    };
  }, [remembered, user]);

  return remembered ?? fetched;
}

export default function Result() {
  const { user } = useAuth();
  const score = useTrustedScore();

  if (score === null) {
    return (
      <Screen>
        <TopBar back={false} />
        <Loading />
      </Screen>
    );
  }

  const info = scoreToInfo(score);
  const severe = info.severity === 'severe';

  const findCounselor = () => {
    if (user?.role === 'student') router.push('/student/counselors');
    else router.push({ pathname: '/login', params: { next: '/student/counselors' } });
  };

  return (
    <Screen>
      <TopBar back={false} />

      {severe ? (
        <View className="mb-8 rounded-2xl bg-sage-950 p-5">
          <Text className="text-lg font-brand-semibold text-white">Please talk to someone today</Text>
          <Text className="mt-1 text-sm leading-5 text-sage-200">
            You don’t have to wait for an appointment. Tele-MANAS is free, confidential and open 24x7.
          </Text>
          <View className="mt-4 flex-row flex-wrap">
            <Pressable
              onPress={() => call('14416')}
              accessibilityRole="link"
              className="mb-2 mr-2 rounded-xl bg-sage px-4 py-2.5 active:bg-sage-400"
            >
              <Text className="text-sm font-brand-semibold text-sage-950">Call 14416</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/helplines')}
              className="mb-2 rounded-xl border border-sage-600 px-4 py-2.5 active:bg-sage-900"
            >
              <Text className="text-sm font-brand-medium text-white">More helplines</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <Text className="text-xs font-brand-medium uppercase tracking-widest text-sage-800">Your result</Text>
      <View className="mt-3 flex-row items-end">
        <Text className="text-6xl font-brand-semibold tracking-tight text-sage-950">{score}</Text>
        <Text className="mb-2 ml-1 text-xl text-sage-700">/ 20</Text>
      </View>
      <Text className="mt-1 text-2xl font-brand-semibold text-sage-950">{info.label}</Text>
      <Text className="mt-3 text-base leading-6 text-sage-900">{info.summary}</Text>

      <View className="my-8">
        <SeverityScale severity={info.severity} />
      </View>

      {info.can_book ? (
        <View className="mb-8 rounded-2xl border border-sage-400 bg-sage-50 p-5">
          <Text className="text-lg font-brand-semibold text-sage-950">Talk to a counselor</Text>
          <Text className="mt-1 text-sm leading-5 text-sage-800">
            Choose a counselor on your campus or one outside it, online or in person.
            {user ? '' : ' Sign in with Google to book. Your answers will be saved to your account.'}
          </Text>
          <Button className="mt-4" title="Find a counselor" onPress={findCounselor} />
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

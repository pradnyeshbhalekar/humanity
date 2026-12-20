import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/text';
import { Button, ErrorText, Notice, Screen, Small, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { savePendingAnswers, useAuth } from '@/lib/auth';
import { rememberResult } from '@/lib/last-result';
import { BHS_INSTRUCTIONS, BHS_QUESTIONS, scoreBhs } from '@/lib/bhs';

const TOTAL = BHS_QUESTIONS.length;

// Public route (/assessment): this is the link that gets shared. Works without an account.
export default function AssessmentScreen() {
  const { user } = useAuth();
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<(boolean | null)[]>(() => Array(TOTAL).fill(null));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const answeredAll = answers.every((a) => a !== null);

  const choose = (value: boolean) => {
    const next = answers.slice();
    next[index] = value;
    setAnswers(next);
    if (index < TOTAL - 1) setTimeout(() => setIndex(index + 1), 150);
  };

  const submit = async () => {
    const final = answers as boolean[];
    setSubmitting(true);
    setError(null);
    try {
      let score: number;
      if (user?.role === 'student') {
        score = (await api.submitAssessment(final)).assessment.score;
      } else {
        // Not logged in (or a counselor previewing): score on the device. A visitor's answers
        // are kept on the device and saved to their account if they sign up or log in.
        score = scoreBhs(final).score;
        if (!user) await savePendingAnswers(final);
      }
      rememberResult(score, user?.id ?? null);
      router.replace('/result');
    } catch (e) {
      setError((e as Error).message);
      setSubmitting(false);
    }
  };

  if (!started) {
    return (
      <Screen>
        <TopBar backTo="/" />
        <Text className="text-xs font-brand-medium uppercase tracking-widest text-sage-800">
          Beck Hopelessness Scale
        </Text>
        <Text className="mt-3 text-3xl font-brand-semibold leading-tight tracking-tight text-sage-950">
          A short check-in about how you see the future
        </Text>
        <Text className="mt-4 text-base leading-6 text-sage-800">{BHS_INSTRUCTIONS}</Text>
        <View className="mt-6 rounded-2xl border border-sage-400 bg-sage-50 p-4">
          <Small>• 20 statements, about 3 minutes</Small>
          <Small className="mt-1">• There are no right or wrong answers</Small>
          <Small className="mt-1">
            • {user ? 'Your result is private to you and any counselor you book' : 'You can take it without an account'}
          </Small>
        </View>
        {user?.role === 'counselor' ? (
          <View className="mt-4">
            <Notice>You’re logged in as a counselor. You can preview the form, but results won’t be saved.</Notice>
          </View>
        ) : null}
        <Button className="mt-8" title="Start" onPress={() => setStarted(true)} />
        <Small className="mt-6 text-center">
          This is a screening tool, not a diagnosis.
        </Small>
      </Screen>
    );
  }

  const current = answers[index];

  return (
    <Screen
      footer={
        <View className="flex-row items-center justify-between">
          <Button
            variant="ghost"
            title="Previous"
            disabled={index === 0}
            onPress={() => setIndex(index - 1)}
          />
          {index < TOTAL - 1 ? (
            <Button
              variant="secondary"
              title="Next"
              disabled={current === null}
              onPress={() => setIndex(index + 1)}
            />
          ) : (
            <Button title="See my result" disabled={!answeredAll} loading={submitting} onPress={submit} />
          )}
        </View>
      }
    >
      <TopBar backTo="/" />

      <View className="mb-2 flex-row justify-between">
        <Small>
          Question {index + 1} of {TOTAL}
        </Small>
        <Small>{answers.filter((a) => a !== null).length} answered</Small>
      </View>
      <View className="h-1 overflow-hidden rounded-full bg-sage-50">
        <View className="h-1 bg-sage-900" style={{ width: `${((index + 1) / TOTAL) * 100}%` }} />
      </View>

      <Text className="mt-10 min-h-[120px] text-2xl font-brand-medium leading-9 tracking-tight text-sage-950">
        {BHS_QUESTIONS[index]}
      </Text>

      <View className="mt-8">
        {[
          { value: true, label: 'True' },
          { value: false, label: 'False' },
        ].map((o) => {
          const selected = current === o.value;
          return (
            <Pressable
              key={o.label}
              onPress={() => choose(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              className={
                selected
                  ? 'mb-3 h-14 flex-row items-center rounded-xl border border-sage-950 bg-sage-950 px-5'
                  : 'mb-3 h-14 flex-row items-center rounded-xl border border-sage-400 bg-sage-50 px-5 active:bg-sage-100'
              }
            >
              <View
                className={
                  selected
                    ? 'mr-3 h-4 w-4 rounded-full border-4 border-white bg-sage-950'
                    : 'mr-3 h-4 w-4 rounded-full border border-sage-600'
                }
              />
              <Text className={selected ? 'text-base font-brand-medium text-white' : 'text-base text-sage-950'}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View className="mt-4">
        <ErrorText message={error} />
      </View>
    </Screen>
  );
}

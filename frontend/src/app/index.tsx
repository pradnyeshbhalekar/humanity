import { Redirect, router } from 'expo-router';
import { Text, View } from 'react-native';

import { Logo } from '@/components/logo';
import { Button, Screen, TextLink, TopBar } from '@/components/ui';
import { homeFor, useAuth } from '@/lib/auth';

export default function Landing() {
  const { user } = useAuth();
  if (user) return <Redirect href={homeFor(user)} />;

  return (
    <Screen>
      <TopBar
        back={false}
        brand={false}
        right={
          <TextLink className="font-brand-medium" onPress={() => router.push('/login')}>
            Sign in
          </TextLink>
        }
      />

      <View className="pb-12 pt-4">
        <Logo size={40} />
      </View>

      <View>
        <Text className="font-brand-bold text-4xl leading-tight tracking-tight text-sage-950">
          How do you feel about the future?
        </Text>
        <Text className="mt-4 font-brand text-lg leading-7 text-sage-800">
          A short, private check-in based on the Beck Hopelessness Scale. 20 true-or-false statements,
          about three minutes. If you need it, we’ll help you talk to a counselor on your campus or
          near you.
        </Text>
      </View>

      <View className="mt-10">
        <Button
          title="Take the assessment"
          textClassName="font-brand-medium"
          onPress={() => router.push('/assessment')}
        />
        <Button
          className="mt-3"
          variant="secondary"
          textClassName="font-brand-medium"
          title="Sign in with Google"
          onPress={() => router.push('/login')}
        />
      </View>

      <View className="mt-14 border-t border-sage-400 pt-6">
        <Text className="font-brand-medium text-sm text-sage-950">Need to talk to someone right now?</Text>
        <Text className="mt-1 font-brand text-sm leading-5 text-sage-800">
          Free, confidential helplines across India are available 24x7.
        </Text>
        <Button
          className="mt-4 self-start"
          variant="secondary"
          textClassName="font-brand-medium"
          title="See helplines"
          onPress={() => router.push('/helplines')}
        />
      </View>

      <View className="mt-10">
        <Text className="font-brand text-sm text-sage-800">
          Are you a counselor?{' '}
          <Text
            className="font-brand-medium text-sage-950 underline"
            onPress={() => router.push({ pathname: '/login', params: { role: 'counselor' } })}
          >
            Join as a counselor
          </Text>
        </Text>
      </View>
    </Screen>
  );
}

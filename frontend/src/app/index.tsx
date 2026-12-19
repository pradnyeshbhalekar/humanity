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
        right={<TextLink onPress={() => router.push('/login')}>Log in</TextLink>}
      />

      <View className="pb-12 pt-4">
        <Logo size={40} />
      </View>

      <View>
        <Text className="text-4xl font-semibold leading-tight tracking-tight text-sage-950">
          How do you feel about the future?
        </Text>
        <Text className="mt-4 text-lg leading-7 text-sage-800">
          A short, private check-in based on the Beck Hopelessness Scale. 20 true-or-false statements,
          about three minutes. If you need it, we’ll help you talk to a counselor on your campus or
          near you.
        </Text>
      </View>

      <View className="mt-10">
        <Button title="Take the assessment" onPress={() => router.push('/assessment')} />
        <Button
          className="mt-3"
          variant="secondary"
          title="Create an account"
          onPress={() => router.push('/register')}
        />
      </View>

      <View className="mt-14 border-t border-sage-400 pt-6">
        <Text className="text-sm font-medium text-sage-950">Need to talk to someone right now?</Text>
        <Text className="mt-1 text-sm leading-5 text-sage-800">
          Free, confidential helplines across India are available 24x7.
        </Text>
        <Button
          className="mt-4 self-start"
          variant="secondary"
          title="See helplines"
          onPress={() => router.push('/helplines')}
        />
      </View>

      <View className="mt-10">
        <Text className="text-sm text-sage-800">
          Are you a counselor?{' '}
          <Text
            className="text-sage-950 underline"
            onPress={() => router.push({ pathname: '/register', params: { role: 'counselor' } })}
          >
            Join as a counselor
          </Text>
        </Text>
      </View>
    </Screen>
  );
}

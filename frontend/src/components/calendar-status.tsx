import { usePathname } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { Text } from '@/components/text';
import { useAuth } from '@/lib/auth';
import { INK } from '@/lib/theme';

import { GoogleButton } from './google-button';
import { ErrorText, Small } from './ui';

// Counselors: whether bookings go into their Google Calendar, with a way to (re)connect it.
export function CalendarStatus() {
  const { user, signInWithGoogle } = useAuth();
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user || user.role !== 'counselor') return null;

  const connect = async () => {
    setBusy(true);
    setError(null);
    try {
      // Same Google flow as sign-in; role=counselor asks for calendar access. Web leaves the page.
      await signInWithGoogle('counselor', pathname);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const connected = user.calendar_connected;

  return (
    <View className="mb-4 rounded-2xl border border-sage-400 bg-sage-50 p-4">
      <View className="flex-row items-center">
        <View className="h-10 w-10 items-center justify-center rounded-xl bg-white">
          <CalendarIcon />
        </View>
        <View className="ml-3 flex-1">
          <Text className="font-brand-bold text-base text-sage-950">Google Calendar</Text>
          <View className="mt-0.5 flex-row items-center">
            <View className={connected ? 'h-2 w-2 rounded-full bg-sage-950' : 'h-2 w-2 rounded-full border border-sage-700'} />
            <Text className="ml-1.5 font-brand text-sm text-sage-800">
              {connected ? `Connected · ${user.email}` : 'Not connected'}
            </Text>
          </View>
        </View>
      </View>
      <Small className="mt-3">
        {connected
          ? 'When a student books you, the slot is blocked in your calendar and the student gets an invite. Online sessions get a Google Meet link automatically.'
          : 'Bookings will be blocked in your calendar, with a Google Meet link for online sessions. Until then, you add meeting links yourself when you accept.'}
      </Small>
      {connected ? null : (
        <View className="mt-4">
          <ErrorText message={error} />
          <GoogleButton title="Connect Google Calendar" onPress={connect} loading={busy} />
        </View>
      )}
    </View>
  );
}

function CalendarIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round">
      <Rect x={3.5} y={5} width={17} height={15.5} rx={3} />
      <Path d="M3.5 10h17M8 3v4M16 3v4" />
    </Svg>
  );
}

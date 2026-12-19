import { usePathname } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { useAuth } from '@/lib/auth';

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

  if (user.calendar_connected) {
    return (
      <View className="mb-4 rounded-xl border border-sage-400 bg-sage-50 px-4 py-3">
        <Text className="text-sm font-medium text-sage-950">Google Calendar connected</Text>
        <Text className="mt-1 text-sm leading-5 text-sage-800">
          When a student books you, the slot is blocked in {user.email}’s calendar and the student gets an
          invite. Online sessions get a Google Meet link automatically.
        </Text>
      </View>
    );
  }

  return (
    <View className="mb-4 rounded-xl border border-sage-400 bg-sage-50 px-4 py-3">
      <Text className="text-sm font-medium text-sage-950">Connect Google Calendar</Text>
      <Small className="mb-3 mt-1">
        Bookings will be blocked in your calendar, with a Google Meet link for online sessions. Until
        then, you add meeting links yourself when you accept.
      </Small>
      <ErrorText message={error} />
      <GoogleButton title="Connect Google Calendar" onPress={connect} loading={busy} />
    </View>
  );
}

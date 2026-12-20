import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Text } from '@/components/text';
import { AppointmentCard } from '@/components/appointment-card';
import { Empty, ErrorText, Loading, Screen, Segmented, TextLink, TopBar } from '@/components/ui';
import { api, type Appointment } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { firstName } from '@/lib/format';
import { useFetch } from '@/lib/use-fetch';

type Tab = 'requests' | 'upcoming' | 'past';

function bucket(a: Appointment, now: Date): Tab {
  if (a.status === 'pending' && new Date(a.scheduled_at) > now) return 'requests';
  if (a.status === 'accepted' && new Date(a.scheduled_at) > now) return 'upcoming';
  if (a.status === 'accepted') return 'upcoming'; // past but not marked complete yet: keep visible
  return 'past';
}

const SEVERITY_ORDER: Record<string, number> = { severe: 0, moderate: 1, mild: 2, minimal: 3 };

export default function CounselorHome() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('requests');
  const { data, loading, error } = useFetch(() => api.appointments().then((r) => r.appointments));

  const now = new Date();
  const groups: Record<Tab, Appointment[]> = { requests: [], upcoming: [], past: [] };
  (data ?? []).forEach((a) => groups[bucket(a, now)].push(a));
  // Severe cases first in the request queue, then by time.
  groups.requests.sort(
    (x, y) =>
      (SEVERITY_ORDER[x.assessment?.severity ?? 'minimal'] ?? 9) -
        (SEVERITY_ORDER[y.assessment?.severity ?? 'minimal'] ?? 9) ||
      x.scheduled_at.localeCompare(y.scheduled_at),
  );
  groups.past.reverse();

  const list = groups[tab];
  const profileIncomplete = !user?.counselor?.bio;

  return (
    <Screen>
      <TopBar
        back={false}
        right={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Profile"
              hitSlop={8}
              onPress={() => router.push('/counselor/profile')}
              className="active:opacity-70"
            >
              <Avatar name={user?.name ?? ''} url={user?.avatar_url} size={36} />
            </Pressable>
        }
      />
      <Text className="text-2xl font-brand-semibold tracking-tight text-sage-950">
        Hi, {firstName(user?.name)}
      </Text>
      <Text className="mb-6 mt-1 text-base text-sage-800">
        {groups.requests.length
          ? `${groups.requests.length} request${groups.requests.length > 1 ? 's' : ''} waiting for you`
          : 'No new requests'}
      </Text>

      {profileIncomplete ? (
        <View className="mb-4">
          <TextLink onPress={() => router.push('/counselor/profile')}>Complete your profile</TextLink>
        </View>
      ) : null}

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'requests', label: `Requests${groups.requests.length ? ` (${groups.requests.length})` : ''}` },
          { value: 'upcoming', label: 'Upcoming' },
          { value: 'past', label: 'Past' },
        ]}
      />
      <View className="mt-4">
        <ErrorText message={error} />
        {loading && !data ? (
          <Loading />
        ) : list.length ? (
          list.map((a) => (
            <AppointmentCard
              key={a.id}
              appointment={a}
              viewer="counselor"
              onPress={() => router.push(`/counselor/appointments/${a.id}`)}
            />
          ))
        ) : (
          <Empty
            title={
              tab === 'requests' ? 'No pending requests' : tab === 'upcoming' ? 'No upcoming sessions' : 'Nothing here yet'
            }
          >
            {tab === 'requests'
              ? 'Students whose check-in shows moderate or severe hopelessness can request a session with you.'
              : undefined}
          </Empty>
        )}
      </View>
    </Screen>
  );
}

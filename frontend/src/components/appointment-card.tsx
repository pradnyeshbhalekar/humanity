import { Text, View } from 'react-native';

import type { Appointment } from '@/lib/api';
import { formatDate, formatTime, STATUS_LABEL } from '@/lib/format';

import { Badge, Card } from './ui';

export function AppointmentCard({
  appointment: a,
  viewer,
  onPress,
}: {
  appointment: Appointment;
  viewer: 'student' | 'counselor';
  onPress?: () => void;
}) {
  const who = viewer === 'student' ? a.counselor.name : a.student.name;
  const severe = a.assessment?.severity === 'severe';
  return (
    <Card onPress={onPress}>
      <View className="flex-row items-start justify-between">
        <View className="flex-1 pr-3">
          <Text className="text-base font-semibold text-sage-950">{who}</Text>
          <Text className="mt-0.5 text-sm text-neutral-500">
            {formatDate(a.scheduled_at)} · {formatTime(a.time)}
          </Text>
        </View>
        <Text className="text-lg text-neutral-400">›</Text>
      </View>
      <View className="mt-3 flex-row flex-wrap">
        <Badge label={STATUS_LABEL[a.status]} solid={a.status === 'accepted'} />
        <Badge label={a.mode === 'online' ? 'Online' : 'In person'} />
        {viewer === 'counselor' && a.assessment ? (
          <Badge label={`${a.assessment.label} · ${a.assessment.score}/20`} solid={severe} />
        ) : null}
      </View>
    </Card>
  );
}

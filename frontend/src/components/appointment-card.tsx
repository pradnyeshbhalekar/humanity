import { View } from 'react-native';

import { Text } from '@/components/text';
import type { Appointment } from '@/lib/api';
import { dateParts, formatTime, STATUS_LABEL } from '@/lib/format';

import { Badge, Card } from './ui';

// A small calendar page: month over day number. Filled in for confirmed sessions.
export function DateTile({ iso, solid }: { iso: string; solid?: boolean }) {
  const { month, day } = dateParts(iso);
  return (
    <View
      className={
        solid
          ? 'h-14 w-14 items-center justify-center rounded-2xl bg-sage-950'
          : 'h-14 w-14 items-center justify-center rounded-2xl border border-sage-400 bg-white'
      }
    >
      <Text
        className={
          solid
            ? 'font-brand-medium text-[10px] uppercase tracking-widest text-sage-300'
            : 'font-brand-medium text-[10px] uppercase tracking-widest text-sage-700'
        }
      >
        {month}
      </Text>
      <Text
        className={
          solid
            ? 'font-brand-bold text-xl leading-6 text-white'
            : 'font-brand-bold text-xl leading-6 text-sage-950'
        }
      >
        {day}
      </Text>
    </View>
  );
}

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
  const { weekday } = dateParts(a.scheduled_at);
  return (
    <Card onPress={onPress}>
      <View className="flex-row items-center">
        <DateTile iso={a.scheduled_at} solid={a.status === 'accepted'} />
        <View className="flex-1 px-3">
          <Text className="font-brand-bold text-base text-sage-950">{who}</Text>
          <Text className="mt-0.5 font-brand text-sm text-sage-800">
            {weekday} · {formatTime(a.time)} · {a.mode === 'online' ? 'Online' : 'In person'}
          </Text>
        </View>
        <Text className="text-lg text-sage-700">›</Text>
      </View>
      <View className="mt-3 flex-row flex-wrap">
        <Badge label={STATUS_LABEL[a.status]} solid={a.status === 'accepted'} />
        {viewer === 'counselor' && a.assessment ? (
          <Badge label={`${a.assessment.label} · ${a.assessment.score}/20`} solid={severe} />
        ) : null}
      </View>
    </Card>
  );
}

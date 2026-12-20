import { View } from 'react-native';

import { Text } from '@/components/text';
import type { Counselor } from '@/lib/api';

import { Badge, Card } from './ui';

export function modesLabel(c: Pick<Counselor, 'offers_online' | 'offers_offline'>) {
  if (c.offers_online && c.offers_offline) return 'Online & in person';
  return c.offers_online ? 'Online only' : 'In person only';
}

export function CounselorCard({ counselor, onPress }: { counselor: Counselor; onPress?: () => void }) {
  return (
    <Card onPress={onPress}>
      <View className="flex-row items-start justify-between">
        <View className="flex-1 pr-3">
          <Text className="text-base font-brand-semibold text-sage-950">{counselor.name}</Text>
          <Text className="mt-0.5 text-sm text-sage-800">
            {counselor.type === 'campus' ? counselor.institution : 'Independent'} · {counselor.city}
          </Text>
        </View>
        {onPress ? <Text className="text-lg text-sage-700">›</Text> : null}
      </View>
      <Text numberOfLines={2} className="mt-3 text-sm leading-5 text-sage-900">
        {counselor.bio}
      </Text>
      <View className="mt-3 flex-row flex-wrap">
        {counselor.offers_online ? <Badge label="Online" /> : null}
        {counselor.offers_offline ? <Badge label="In person" /> : null}
        {counselor.experience_years ? <Badge label={`${counselor.experience_years} yrs`} /> : null}
        {counselor.languages ? <Badge label={counselor.languages} /> : null}
      </View>
    </Card>
  );
}

import { View } from 'react-native';

import { Text } from '@/components/text';
import { STUDY_YEARS } from '@/lib/format';

import { Chip } from './ui';

export function YearPicker({ value, onChange }: { value: number | null; onChange: (year: number) => void }) {
  return (
    <View className="mb-4">
      <Text className="mb-1.5 text-sm font-brand-medium text-sage-950">Year of study</Text>
      <View className="flex-row flex-wrap">
        {STUDY_YEARS.map((y) => (
          <Chip
            key={y}
            label={y === 6 ? '6th+' : `${y}${['st', 'nd', 'rd'][y - 1] ?? 'th'}`}
            selected={value === y}
            onPress={() => onChange(y)}
          />
        ))}
      </View>
    </View>
  );
}

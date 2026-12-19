import { Text, View } from 'react-native';

import { SEVERITIES } from '@/lib/bhs';

// Four-band scale with the student's band filled in. Monochrome on purpose.
export function SeverityScale({ severity }: { severity: string }) {
  return (
    <View className="flex-row">
      {SEVERITIES.map((s, i) => {
        const active = s.severity === severity;
        return (
          <View key={s.severity} className={i < SEVERITIES.length - 1 ? 'mr-1 flex-1' : 'flex-1'}>
            <View className={active ? 'h-2 rounded-full bg-sage-700' : 'h-2 rounded-full bg-sage-100'} />
            <Text
              className={
                active
                  ? 'mt-2 text-xs font-semibold text-sage-950'
                  : 'mt-2 text-xs text-neutral-400'
              }
            >
              {s.label}
            </Text>
            <Text className="text-xs text-neutral-400">{s.range}</Text>
          </View>
        );
      })}
    </View>
  );
}

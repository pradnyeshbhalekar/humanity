import { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Text } from '@/components/text';
import { api, type Helpline } from '@/lib/api';
import { FALLBACK_HELPLINES } from '@/lib/helplines';

export function call(tel: string) {
  Linking.openURL(`tel:${tel}`).catch(() => {});
}

export function useHelplines() {
  const [helplines, setHelplines] = useState<Helpline[]>(FALLBACK_HELPLINES);
  useEffect(() => {
    api
      .helplines()
      .then((r) => r.helplines.length && setHelplines(r.helplines))
      .catch(() => {});
  }, []);
  return helplines;
}

export function HelplineList({ limit }: { limit?: number }) {
  const helplines = useHelplines();
  return (
    <View className="overflow-hidden rounded-2xl border border-sage-400 bg-sage-50">
      {helplines.slice(0, limit).map((h, i) => (
        <View key={h.name} className={i > 0 ? 'border-t border-sage-400 p-4' : 'p-4'}>
          <Text className="text-base font-brand-semibold text-sage-950">{h.name}</Text>
          {h.hours || h.description ? (
            <Text className="mt-0.5 text-sm text-sage-800">
              {[h.description, h.hours].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
          <View className="mt-3 flex-row flex-wrap">
            {h.numbers.map((n) => (
              <Pressable
                key={n.tel}
                onPress={() => call(n.tel)}
                accessibilityRole="link"
                accessibilityLabel={`Call ${h.name} on ${n.display}`}
                className="mb-1 mr-2 rounded-xl border border-sage-600 px-3.5 py-2 active:bg-sage-200"
              >
                <Text className="text-sm font-brand-medium text-sage-950">Call {n.display}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

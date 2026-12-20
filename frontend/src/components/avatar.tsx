import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/text';

/** Google photo URLs end in "=s96-c" (96px, cropped): ask for one sharp enough for the screen. */
function sized(url: string, px: number) {
  return url.replace(/=s\d+-c$/, `=s${px}-c`);
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = (parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1][0] ?? '') : '');
  return letters.toUpperCase() || '?';
}

/** The user's Google photo, or their initials until there is one (or if it fails to load). */
export function Avatar({ name, url, size = 40 }: { name: string; url?: string | null; size?: number }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const circle = { width: size, height: size, borderRadius: size / 2 };

  if (url && url !== failedUrl) {
    return (
      <Image
        source={sized(url, Math.round(size * 3))}
        style={circle}
        contentFit="cover"
        transition={150}
        accessibilityLabel={`${name}'s profile photo`}
        onError={() => setFailedUrl(url)}
      />
    );
  }
  return (
    <View style={circle} className="items-center justify-center bg-sage-950" accessibilityLabel={name}>
      <Text className="font-brand-semibold text-sage-50" style={{ fontSize: Math.round(size * 0.38) }}>
        {initials(name)}
      </Text>
    </View>
  );
}

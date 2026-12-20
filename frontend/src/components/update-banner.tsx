import * as Updates from 'expo-updates';
import { useEffect, useState } from 'react';
import { AppState, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/text';

// Over-the-air updates (EAS Update, see README). The app checks on launch (expo-updates' default) and
// again whenever it returns to the foreground, downloads in the background, then offers a restart.
// It never reloads by itself, so nobody loses a half-finished check-in or booking.
function Banner() {
  const { isUpdatePending } = Updates.useUpdates();
  const insets = useSafeAreaInsets();
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const sub = AppState.addEventListener('change', async (state) => {
      if (state !== 'active') return;
      try {
        const result = await Updates.checkForUpdateAsync();
        if (result.isAvailable) await Updates.fetchUpdateAsync();
      } catch {
        // Offline or the update server is unreachable: try again next time.
      }
    });
    return () => sub.remove();
  }, []);

  if (!isUpdatePending || dismissed) return null;

  return (
    <View
      pointerEvents="box-none"
      className="absolute left-0 right-0 items-center px-4"
      style={{ top: insets.top + 8 }}
    >
      <View className="w-full max-w-xl flex-row items-center rounded-2xl bg-sage-950 py-2.5 pl-4 pr-2 shadow-lg">
        <Text className="flex-1 pr-2 font-brand text-sm leading-5 text-white">
          A new version of Positive Campus is ready.
        </Text>
        <Pressable
          onPress={() => setDismissed(true)}
          accessibilityRole="button"
          className="rounded-xl px-3 py-2 active:bg-sage-800"
        >
          <Text className="font-brand text-sm text-sage-300">Later</Text>
        </Pressable>
        <Pressable
          onPress={() => Updates.reloadAsync().catch(() => {})}
          accessibilityRole="button"
          className="rounded-xl bg-sage px-4 py-2 active:bg-sage-200"
        >
          <Text className="font-brand-medium text-sm text-sage-950">Restart</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function UpdateBanner() {
  // Off on the web (Vercel serves the latest build) and in development (Metro serves the latest code).
  if (Platform.OS === 'web' || !Updates.isEnabled) return null;
  return <Banner />;
}

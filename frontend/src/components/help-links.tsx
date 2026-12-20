import { Linking, Pressable, View } from 'react-native';

import { Text } from '@/components/text';
import { CONTACT_EMAIL, WEBSITE_URL } from '@/lib/contact';

const LINKS = [
  { label: 'Contact us', detail: CONTACT_EMAIL, url: `mailto:${CONTACT_EMAIL}` },
  { label: 'Privacy policy', url: `${WEBSITE_URL}/privacy` },
  { label: 'Terms of service', url: `${WEBSITE_URL}/terms` },
  {
    label: 'Delete my account',
    detail: 'Email us and we’ll delete your account and data.',
    url: `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Delete my Positive Campus account')}`,
  },
];

/** Contact, privacy, terms and account deletion: shown on both profile screens. */
export function HelpLinks() {
  return (
    <View>
      <Text className="mb-2 text-xs font-brand-semibold uppercase tracking-wider text-sage-800">Help</Text>
      <View className="overflow-hidden rounded-2xl border border-sage-400 bg-sage-50">
        {LINKS.map((link, i) => (
          <Pressable
            key={link.label}
            accessibilityRole="link"
            onPress={() => Linking.openURL(link.url)}
            className={`flex-row items-center px-4 py-3.5 active:bg-sage-100 ${i > 0 ? 'border-t border-sage-300' : ''}`}
          >
            <View className="flex-1 pr-3">
              <Text className="text-base text-sage-950">{link.label}</Text>
              {link.detail ? <Text className="mt-0.5 text-sm text-sage-800">{link.detail}</Text> : null}
            </View>
            <Text className="text-base text-sage-700">→</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

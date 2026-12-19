import Svg, { G, Line, Path } from 'react-native-svg';
import { Text, View } from 'react-native';

import { INK } from '@/lib/theme';

// Loaded with useFonts in src/app/_layout.tsx.
export const BRAND_FONT = 'DMSans_700Bold';

// The Positive Campus mark: a sun rising over the horizon. Drawn on an 88 × 56 grid.
const RAYS: [number, number, number, number][] = [
  [44, 26, 44, 17],
  [56, 29.2, 60.5, 21.4],
  [32, 29.2, 27.5, 21.4],
  [64.8, 38, 72.6, 33.5],
  [23.2, 38, 15.4, 33.5],
];

export function SunMark({ width = 88, color = INK }: { width?: number; color?: string }) {
  // Thicker strokes at small sizes so the rays don't disappear.
  const stroke = width < 48 ? 5 : 4;
  return (
    <Svg width={width} height={(width * 56) / 88} viewBox="0 0 88 56">
      <Path d="M26 50 A18 18 0 0 1 62 50 Z" fill={color} />
      <G stroke={color} strokeWidth={stroke} strokeLinecap="round">
        <Line x1={6} y1={50} x2={82} y2={50} />
        {RAYS.map(([x1, y1, x2, y2]) => (
          <Line key={`${x1}-${y1}`} x1={x1} y1={y1} x2={x2} y2={y2} />
        ))}
      </G>
    </Svg>
  );
}

// Stacked lockup: mark over "positive / campus". Used on the landing page.
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Positive Campus" className="items-center">
      <SunMark width={size * 2.2} />
      <Text
        style={{
          fontFamily: BRAND_FONT,
          fontSize: size,
          lineHeight: size * 1.02,
          letterSpacing: -size * 0.025,
          color: INK,
          textAlign: 'center',
          marginTop: size * 0.45,
        }}
      >
        {'positive\ncampus'}
      </Text>
    </View>
  );
}

// One-line lockup for the top bar.
export function Wordmark() {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Positive Campus" className="flex-row items-center">
      <SunMark width={30} />
      <Text style={{ fontFamily: BRAND_FONT, fontSize: 17, letterSpacing: -0.4, color: INK, marginLeft: 8 }}>
        positive campus
      </Text>
    </View>
  );
}

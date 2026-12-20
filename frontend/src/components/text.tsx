import { createContext, useContext } from 'react';
import {
  Text as RNText,
  TextInput as RNTextInput,
  type TextInputProps,
  type TextProps,
} from 'react-native';

// DM Sans everywhere, like the website. React Native has no app-wide default font, so all text goes
// through these: anything without a `font-brand*` class gets `font-brand` (DM Sans Regular).
// Weights are separate font files, so use font-brand-medium / -semibold / -bold, not font-medium etc.

const InsideText = createContext(false);

function withBrandFont(className: string | undefined) {
  return className?.includes('font-brand') ? className : `font-brand ${className ?? ''}`.trim();
}

export function Text({ className, ...props }: TextProps & { className?: string }) {
  // Nested text inherits its parent's font, so only the outermost Text sets the default.
  const nested = useContext(InsideText);
  return (
    <InsideText.Provider value>
      <RNText className={nested ? className : withBrandFont(className)} {...props} />
    </InsideText.Provider>
  );
}

export function TextInput({ className, ...props }: TextInputProps & { className?: string }) {
  return <RNTextInput className={withBrandFont(className)} {...props} />;
}

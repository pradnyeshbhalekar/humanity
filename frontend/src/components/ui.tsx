import { router } from 'expo-router';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text, TextInput } from '@/components/text';
import { Wordmark } from '@/components/logo';
import { INK, PLACEHOLDER } from '@/lib/theme';

function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}

// ---------- Layout ----------

export function Screen({
  children,
  scroll = true,
  footer,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  footer?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const inner = <View className="w-full max-w-xl self-center px-5 pb-10 pt-4">{children}</View>;
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-sage"
      style={{ paddingTop: insets.top }}
    >
      {scroll ? (
        <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
          {inner}
        </ScrollView>
      ) : (
        <View className="flex-1">{inner}</View>
      )}
      {footer ? (
        <View
          className="border-t border-sage-400 bg-sage"
          style={{ paddingBottom: Math.max(insets.bottom, 12) }}
        >
          <View className="w-full max-w-xl self-center px-5 pt-3">{footer}</View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

export function TopBar({
  back = true,
  backTo,
  right,
  brand = true,
}: {
  back?: boolean;
  backTo?: string;
  right?: React.ReactNode;
  /** Show the logo when there's no back link. Off on the landing page, which shows the big one. */
  brand?: boolean;
}) {
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace((backTo ?? '/') as never);
  };
  return (
    <View className="mb-6 h-10 flex-row items-center justify-between">
      {back ? (
        <Pressable onPress={goBack} hitSlop={12} className="-ml-1 px-1 py-1 active:opacity-50">
          <Text className="text-base text-sage-950">← Back</Text>
        </Pressable>
      ) : brand ? (
        <Wordmark />
      ) : (
        <View />
      )}
      {right}
    </View>
  );
}

export function Title({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <View className="mb-6">
      <Text className="text-2xl font-brand-semibold tracking-tight text-sage-950">{children}</Text>
      {sub ? <Text className="mt-2 text-base leading-6 text-sage-800">{sub}</Text> : null}
    </View>
  );
}

export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View className="mb-8">
      <View className="mb-3 flex-row items-center justify-between">
        <Text className="text-xs font-brand-medium uppercase tracking-widest text-sage-800">{title}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}

export function Divider() {
  return <View className="my-4 h-px bg-sage-400" />;
}

// ---------- Text ----------

export function Body({ children, muted }: { children: React.ReactNode; muted?: boolean }) {
  return (
    <Text className={cx('text-base leading-6', muted ? 'text-sage-800' : 'text-sage-950')}>
      {children}
    </Text>
  );
}

export function Small({ children, className }: { children: React.ReactNode; className?: string }) {
  return <Text className={cx('text-sm leading-5 text-sage-800', className)}>{children}</Text>;
}

export function TextLink({
  children,
  onPress,
  className,
}: {
  children: React.ReactNode;
  onPress: () => void;
  className?: string;
}) {
  return (
    <Text onPress={onPress} className={cx('text-base text-sage-950 underline', className)}>
      {children}
    </Text>
  );
}

// ---------- Controls ----------

type ButtonProps = {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  className?: string;
  /** Font for the label, e.g. 'font-brand-medium'. Replaces the default font-brand-medium. */
  textClassName?: string;
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading,
  disabled,
  className,
  textClassName,
}: ButtonProps) {
  const off = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      className={cx(
        'h-12 flex-row items-center justify-center rounded-xl px-5',
        variant === 'primary' && 'bg-sage-950 active:bg-sage-800',
        variant === 'secondary' && 'border border-sage-400 bg-sage-50 active:bg-sage-100',
        variant === 'ghost' && 'active:bg-sage-200',
        off && 'opacity-40',
        className,
      )}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? '#ffffff' : INK} />
      ) : (
        <Text
          className={cx(
            'text-base',
            textClassName ?? 'font-brand-medium',
            variant === 'primary' ? 'text-white' : 'text-sage-950',
          )}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}

export function Field({
  label,
  hint,
  className,
  multiline,
  ...props
}: TextInputProps & { label: string; hint?: string; className?: string }) {
  return (
    <View className={cx('mb-4', className)}>
      <Text className="mb-1.5 text-sm font-brand-medium text-sage-950">{label}</Text>
      <TextInput
        placeholderTextColor={PLACEHOLDER}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : undefined}
        className={cx(
          'rounded-xl border border-sage-400 bg-sage-50 px-4 text-base text-sage-950 focus:border-sage-900',
          multiline ? 'min-h-[96px] py-3' : 'h-12',
        )}
        {...props}
      />
      {hint ? <Text className="mt-1.5 text-sm text-sage-800">{hint}</Text> : null}
    </View>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <View className="flex-row rounded-xl bg-sage-400 p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            className={cx(
              'h-10 flex-1 items-center justify-center rounded-lg',
              active && 'bg-sage-50 shadow-sm',
            )}
          >
            <Text
              className={cx('text-sm font-brand-medium', active ? 'text-sage-950' : 'text-sage-900')}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({
  label,
  sub,
  selected,
  disabled,
  onPress,
}: {
  label: string;
  sub?: string;
  selected?: boolean;
  disabled?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      className={cx(
        'mb-2 mr-2 items-center justify-center rounded-xl border px-4 py-2.5',
        selected ? 'border-sage-950 bg-sage-950' : 'border-sage-400 bg-sage-50',
        disabled && 'opacity-30',
      )}
    >
      <Text
        className={cx(
          'text-sm font-brand-medium',
          selected ? 'text-white' : 'text-sage-950',
          disabled && 'line-through',
        )}
      >
        {label}
      </Text>
      {sub ? (
        <Text className={cx('text-xs', selected ? 'text-sage-200' : 'text-sage-800')}>{sub}</Text>
      ) : null}
    </Pressable>
  );
}

export function Toggle({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value }}
      className="mb-2 flex-row items-center rounded-xl border border-sage-400 bg-sage-50 px-4 py-3"
    >
      <View
        className={cx(
          'mr-3 h-5 w-5 items-center justify-center rounded border',
          value ? 'border-sage-950 bg-sage-950' : 'border-sage-600',
        )}
      >
        {value ? <Text className="text-xs font-brand-bold text-white">✓</Text> : null}
      </View>
      <View className="flex-1">
        <Text className="text-base text-sage-950">{label}</Text>
        {description ? <Text className="text-sm text-sage-800">{description}</Text> : null}
      </View>
    </Pressable>
  );
}

// ---------- Display ----------

export function Card({
  children,
  onPress,
  className,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  className?: string;
}) {
  const classes = cx('mb-3 rounded-2xl border border-sage-400 bg-sage-50 p-4', className);
  if (onPress) {
    return (
      <Pressable onPress={onPress} className={cx(classes, 'active:bg-sage-100')}>
        {children}
      </Pressable>
    );
  }
  return <View className={classes}>{children}</View>;
}

export function Badge({ label, solid }: { label: string; solid?: boolean }) {
  return (
    <View
      className={cx(
        'mb-1 mr-1.5 self-start rounded-full border px-2.5 py-0.5',
        solid ? 'border-sage-950 bg-sage-950' : 'border-sage-600',
      )}
    >
      <Text className={cx('text-xs font-brand-medium', solid ? 'text-white' : 'text-sage-900')}>
        {label}
      </Text>
    </View>
  );
}

export function Row({ label, value }: { label: string; value?: React.ReactNode }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <View className="flex-row border-b border-sage-400 py-2.5">
      <Text className="w-32 text-sm text-sage-800">{label}</Text>
      <View className="flex-1">
        {typeof value === 'string' || typeof value === 'number' ? (
          <Text className="text-sm text-sage-950">{value}</Text>
        ) : (
          value
        )}
      </View>
    </View>
  );
}

export function ErrorText({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <View className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
      <Text className="text-sm text-red-700">{message}</Text>
    </View>
  );
}

export function Notice({ children }: { children: React.ReactNode }) {
  return (
    <View className="mb-4 rounded-xl bg-sage-50 px-4 py-3">
      <Text className="text-sm leading-5 text-sage-900">{children}</Text>
    </View>
  );
}

export function Loading() {
  return (
    <View className="items-center py-16">
      <ActivityIndicator color={INK} />
    </View>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <View className="items-center rounded-2xl border border-dashed border-sage-600 px-6 py-10">
      <Text className="text-base font-brand-medium text-sage-950">{title}</Text>
      {children ? <Text className="mt-1 text-center text-sm text-sage-800">{children}</Text> : null}
    </View>
  );
}

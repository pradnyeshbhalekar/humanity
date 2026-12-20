import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Text } from '@/components/text';
import { formatTime, slotPeriods, type UpcomingDate } from '@/lib/format';
import { INK } from '@/lib/theme';

function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}

function Chevron({ direction, color = INK }: { direction: 'left' | 'right'; color?: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d={direction === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ArrowButton({
  direction,
  disabled,
  onPress,
}: {
  direction: 'left' | 'right';
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={direction === 'left' ? 'Previous week' : 'Next week'}
      accessibilityState={{ disabled }}
      className={cx(
        'h-9 w-9 items-center justify-center rounded-full border border-sage-300 active:bg-sage-200',
        disabled && 'opacity-30',
      )}
    >
      <Chevron direction={direction} />
    </Pressable>
  );
}

// Three equal columns; the last row is padded with spacers so its buttons keep the same width.
function rowsOf3(slots: string[]) {
  const rows: (string | null)[][] = [];
  for (let i = 0; i < slots.length; i += 3) {
    const row: (string | null)[] = slots.slice(i, i + 3);
    while (row.length < 3) row.push(null);
    rows.push(row);
  }
  return rows;
}

// "December 2026", or "Dec – Jan 2027" when the week crosses a month.
function monthTitle(week: UpcomingDate[]) {
  const first = week[0];
  const last = week[week.length - 1];
  if (first.month === last.month) return `${first.monthLong} ${first.year}`;
  return first.year === last.year
    ? `${first.month} – ${last.month} ${last.year}`
    : `${first.month} ${first.year} – ${last.month} ${last.year}`;
}

/**
 * Pick a day from `dates` (shown a week at a time) and a time from `slots`. One card, like a calendar
 * app: month and week arrows on top, a strip of days, then the day's times by part of the day.
 */
export function BookingCalendar({
  dates,
  date,
  onDateChange,
  slots,
  time,
  onTimeChange,
  isTaken,
}: {
  dates: UpcomingDate[];
  date: string;
  onDateChange: (iso: string) => void;
  slots: string[];
  time: string | null;
  onTimeChange: (slot: string) => void;
  isTaken: (slot: string) => boolean;
}) {
  const weeks: UpcomingDate[][] = [];
  for (let i = 0; i < dates.length; i += 7) weeks.push(dates.slice(i, i + 7));

  const selectedIndex = Math.max(0, dates.findIndex((d) => d.iso === date));
  const [page, setPage] = useState(Math.floor(selectedIndex / 7));
  const week = weeks[page] ?? weeks[0];

  const goTo = (next: number) => {
    setPage(next);
    // Keep the selection on screen: jump to the first day of the week we moved to.
    onDateChange(weeks[next][0].iso);
  };

  const periods = slotPeriods(slots);
  const open = slots.filter((s) => !isTaken(s)).length;
  const selected = dates[selectedIndex];

  return (
    <View className="rounded-3xl border border-sage-400 bg-sage-50 p-4">
      {/* Month + week arrows */}
      <View className="mb-4 flex-row items-center justify-between">
        <Text className="font-brand-bold text-lg tracking-tight text-sage-950" accessibilityRole="header">
          {monthTitle(week)}
        </Text>
        <View className="flex-row gap-2">
          <ArrowButton direction="left" disabled={page === 0} onPress={() => goTo(page - 1)} />
          <ArrowButton direction="right" disabled={page >= weeks.length - 1} onPress={() => goTo(page + 1)} />
        </View>
      </View>

      {/* Days */}
      <View className="flex-row">
        {week.map((d, i) => {
          const active = d.iso === date;
          const isToday = page === 0 && i === 0;
          return (
            <Pressable
              key={d.iso}
              onPress={() => onDateChange(d.iso)}
              accessibilityRole="button"
              accessibilityLabel={`${d.label}, ${d.day}`}
              accessibilityState={{ selected: active }}
              className="flex-1 items-center"
            >
              <Text
                className={cx(
                  'mb-2 font-brand-medium text-xs uppercase tracking-wider',
                  active ? 'text-sage-950' : 'text-sage-700',
                )}
              >
                {d.weekday.slice(0, 3)}
              </Text>
              <View
                className={cx(
                  'h-10 w-10 items-center justify-center rounded-full',
                  active ? 'bg-sage-950' : 'active:bg-sage-200',
                )}
              >
                <Text
                  className={cx(
                    'text-base tabular-nums',
                    active ? 'font-brand-bold text-white' : 'font-brand-medium text-sage-950',
                  )}
                >
                  {d.dayOfMonth}
                </Text>
              </View>
              <View className={cx('mt-1.5 h-1 w-1 rounded-full', isToday ? 'bg-sage-950' : 'bg-transparent')} />
            </Pressable>
          );
        })}
      </View>

      <View className="my-4 h-px bg-sage-200" />

      {/* Times */}
      <View className="mb-3 flex-row items-baseline justify-between">
        <Text className="font-brand-medium text-sm text-sage-950">
          {selected ? `${selected.label}, ${selected.day}` : ''}
        </Text>
        <Text className="font-brand text-xs text-sage-700">
          {open ? `${open} open · IST` : 'Fully booked'}
        </Text>
      </View>

      {open ? (
        periods.map((p) => (
          <View key={p.title} className="mb-1">
            <Text className="mb-2 font-brand text-xs text-sage-700">{p.title}</Text>
            {rowsOf3(p.slots).map((row) => (
              <View key={row.join()} className="mb-2 flex-row gap-2">
                {row.map((slot, i) => {
                  if (!slot) return <View key={`spacer-${i}`} className="flex-1" />;
                  const taken = isTaken(slot);
                  const active = slot === time;
                  return (
                    <Pressable
                      key={slot}
                      onPress={() => onTimeChange(slot)}
                      disabled={taken}
                      accessibilityRole="button"
                      accessibilityLabel={`${formatTime(slot)}${taken ? ', unavailable' : ''}`}
                      accessibilityState={{ selected: active, disabled: taken }}
                      className={cx(
                        'h-11 flex-1 items-center justify-center rounded-xl border',
                        active
                          ? 'border-sage-950 bg-sage-950'
                          : taken
                            ? 'border-transparent bg-sage-100'
                            : 'border-sage-300 bg-white active:bg-sage-100',
                      )}
                    >
                      <Text
                        className={cx(
                          'text-sm tabular-nums',
                          active
                            ? 'font-brand-bold text-white'
                            : taken
                              ? 'font-brand text-sage-500 line-through'
                              : 'font-brand-medium text-sage-950',
                        )}
                      >
                        {formatTime(slot)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        ))
      ) : (
        <View className="items-center rounded-2xl bg-sage-100 px-4 py-6">
          <Text className="font-brand-medium text-sm text-sage-950">No times left on this day</Text>
          <Text className="mt-1 text-center font-brand text-xs text-sage-700">Try another day.</Text>
        </View>
      )}
    </View>
  );
}

const IST = 'Asia/Kolkata';

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', {
    timeZone: IST,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: IST,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatTime(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${suffix}`;
}

// The parts of a date a calendar cell shows, in IST: "Tue", "22", "Dec", "December", "2026".
export function dateParts(date: Date | string) {
  const d = typeof date === 'string' ? new Date(date) : date;
  const part = (options: Intl.DateTimeFormatOptions) =>
    d.toLocaleDateString('en-IN', { timeZone: IST, ...options });
  return {
    weekday: part({ weekday: 'short' }),
    day: part({ day: 'numeric' }),
    month: part({ month: 'short' }),
    monthLong: part({ month: 'long' }),
    year: part({ year: 'numeric' }),
  };
}

export type UpcomingDate = ReturnType<typeof upcomingDates>[number];

// Today's date in IST as YYYY-MM-DD, plus the next `count - 1` days.
export function upcomingDates(count: number) {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: IST }); // en-CA → YYYY-MM-DD
  const start = new Date();
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(start.getTime() + i * 86_400_000);
    const iso = fmt.format(d);
    const { day: dayOfMonth, ...parts } = dateParts(d);
    return {
      iso,
      label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : parts.weekday,
      day: `${dayOfMonth} ${parts.month}`, // "22 Dec"
      dayOfMonth, // "22"
      ...parts,
    };
  });
}

// "Morning" / "Afternoon" groups for the time slots below.
export function slotPeriods(slots: string[]) {
  return [
    { title: 'Morning', slots: slots.filter((s) => s < '12:00') },
    { title: 'Afternoon', slots: slots.filter((s) => s >= '12:00') },
  ].filter((p) => p.slots.length);
}

// Current IST time as HH:MM.
export function nowIstTime() {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: IST,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}

// "Dr. Meera Iyer" → "Meera"
export function firstName(name: string | undefined) {
  const parts = (name ?? '').trim().split(/\s+/);
  const title = /^(dr|mr|mrs|ms|miss|prof|professor)\.?$/i;
  return (parts.length > 1 && title.test(parts[0]) ? parts[1] : parts[0]) ?? '';
}

export const STUDY_YEARS = [1, 2, 3, 4, 5, 6];

export function yearLabel(year: number | null | undefined) {
  if (!year) return null;
  if (year >= 6) return '6th year or later';
  return `${year}${['st', 'nd', 'rd'][year - 1] ?? 'th'} year`;
}

export function courseLabel(s: { degree: string | null; year: number | null }) {
  return [s.degree, yearLabel(s.year)].filter(Boolean).join(' · ') || null;
}

export const SLOTS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'];

export const STATUS_LABEL: Record<string, string> = {
  pending: 'Awaiting response',
  accepted: 'Confirmed',
  declined: 'Declined',
  cancelled: 'Cancelled',
  completed: 'Completed',
};

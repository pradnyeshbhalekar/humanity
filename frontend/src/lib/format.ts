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

// Today's date in IST as YYYY-MM-DD, plus the next `count - 1` days.
export function upcomingDates(count: number) {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: IST }); // en-CA → YYYY-MM-DD
  const start = new Date();
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(start.getTime() + i * 86_400_000);
    const iso = fmt.format(d);
    const label = d.toLocaleDateString('en-IN', { timeZone: IST, weekday: 'short' });
    const day = d.toLocaleDateString('en-IN', { timeZone: IST, day: 'numeric', month: 'short' });
    return { iso, label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : label, day };
  });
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

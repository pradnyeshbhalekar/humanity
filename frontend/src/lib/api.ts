import Constants from 'expo-constants';
import { Platform } from 'react-native';

import type { Answers } from './bhs';

// ---------- Types (mirror /API.md) ----------

export type Role = 'student' | 'counselor';
export type CounselorType = 'campus' | 'external';
export type Mode = 'online' | 'offline';
export type Severity = 'minimal' | 'mild' | 'moderate' | 'severe';
export type AppointmentStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'completed';

export type Counselor = {
  id: number;
  name: string;
  email: string; // their Google account email
  type: CounselorType;
  institution: string | null;
  bio: string;
  qualifications: string | null;
  experience_years: number | null;
  languages: string | null;
  city: string;
  address: string | null;
  offers_online: boolean;
  offers_offline: boolean;
};

export type User = {
  id: number;
  role: Role;
  name: string;
  email: string;
  // Google profile photo, refreshed at each sign-in. Missing from older API versions.
  avatar_url?: string | null;
  phone: string | null;
  institution: string | null;
  degree: string | null; // students only
  year: number | null; // students only: year of study 1..6 (6 = sixth year or later)
  created_at: string;
  // False right after a first Google sign-in, until onboarding saves the required fields.
  profile_complete: boolean;
  // Counselors: Google Calendar access granted, so bookings land in their calendar. False for students.
  calendar_connected: boolean;
  counselor: Counselor | null; // null until a counselor finishes their profile
};

export type Assessment = {
  id: number | null;
  score: number;
  severity: Severity;
  label: string;
  can_book: boolean;
  answers: boolean[];
  created_at: string;
};

export type StudentSummary = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  institution: string | null;
  degree: string | null;
  year: number | null;
};

export type Appointment = {
  id: number;
  status: AppointmentStatus;
  mode: Mode;
  date: string;
  time: string;
  scheduled_at: string;
  note: string | null;
  counselor_message: string | null;
  meeting_link: string | null;
  location: string | null;
  in_calendar: boolean; // an event exists in the counselor's Google Calendar (student invited)
  created_at: string;
  updated_at: string;
  counselor: Counselor;
  student: StudentSummary;
  assessment: Assessment | null;
};

export type Helpline = {
  name: string;
  numbers: { display: string; tel: string }[];
  hours: string | null;
  description: string | null;
};

export type CounselorFields = Pick<
  Counselor,
  'type' | 'bio' | 'city' | 'offers_online' | 'offers_offline'
> &
  Partial<Pick<Counselor, 'qualifications' | 'experience_years' | 'languages' | 'address'>> & {
    institution?: string | null;
  };

// ---------- Base URL ----------

function resolveBaseUrl() {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');

  // Dev convenience: talk to the Flask server on the same machine that serves the JS bundle,
  // so a phone on the same Wi-Fi works without extra config.
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.protocol}//${window.location.hostname}:8000`;
  }
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${host ?? 'localhost'}:8000`;
}

export const API_URL = resolveBaseUrl();

// ---------- Request helper ----------

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && authToken) onUnauthorized?.();
    throw new ApiError(data?.error ?? `Request failed (${res.status})`, res.status);
  }
  return data as T;
}

// ---------- Endpoints ----------

export const api = {
  // Google sign-in: the browser goes to this URL, and the API sends it back to `redirect`
  // with #ticket=… (or #error=…). See API.md "Auth (Google sign-in)".
  googleStartUrl: (role: Role, redirect: string) =>
    `${API_URL}/api/auth/google/start?${new URLSearchParams({ role, redirect }).toString()}`,
  exchangeTicket: (ticket: string) =>
    request<{ token: string; user: User }>('POST', '/auth/google/exchange', { ticket }),
  me: () => request<{ user: User }>('GET', '/auth/me'),
  updateMe: (fields: Partial<User> & Partial<CounselorFields>) =>
    request<{ user: User }>('PUT', '/auth/me', fields),

  submitAssessment: (answers: Answers) =>
    request<{ assessment: Assessment }>('POST', '/assessments', { answers }),
  myAssessments: () => request<{ assessments: Assessment[] }>('GET', '/assessments/mine'),

  counselors: (params: { type?: CounselorType; mode?: Mode; q?: string }) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => !!v) as [string, string][],
    ).toString();
    return request<{ counselors: Counselor[] }>('GET', `/counselors${qs ? `?${qs}` : ''}`);
  },
  counselor: (id: number | string) => request<{ counselor: Counselor }>('GET', `/counselors/${id}`),
  bookedSlots: (id: number | string, date: string) =>
    request<{ date: string; booked: string[] }>('GET', `/counselors/${id}/booked?date=${date}`),

  createAppointment: (input: {
    counselor_id: number;
    mode: Mode;
    date: string;
    time: string;
    note?: string;
  }) => request<{ appointment: Appointment }>('POST', '/appointments', input),
  appointments: () => request<{ appointments: Appointment[] }>('GET', '/appointments'),
  appointment: (id: number | string) =>
    request<{ appointment: Appointment }>('GET', `/appointments/${id}`),
  updateAppointment: (
    id: number | string,
    input: {
      action: 'accept' | 'decline' | 'update' | 'complete' | 'cancel';
      meeting_link?: string;
      location?: string;
      message?: string;
    },
  ) => request<{ appointment: Appointment }>('PATCH', `/appointments/${id}`, input),

  helplines: () => request<{ helplines: Helpline[] }>('GET', '/helplines'),
};

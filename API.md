# Positive Campus API contract

The Flask backend (`backend/`) and the Expo app (`frontend/`) are both built against this file.
Change it here first if the contract changes.

- Base URL: `http://localhost:8000` in development (port 5000 clashes with macOS AirPlay).
- All routes are under `/api`, JSON in and out.
- Auth: `Authorization: Bearer <jwt>` (HS256, 7-day expiry, `sub` = user id as string, `role` claim).
- Errors: `{ "error": "Human readable message" }` with 400 (validation), 401 (missing/invalid token or
  sign-in ticket), 403 (wrong role / not allowed), 404, 409 (conflict), 503 (Google sign-in not configured).
- Sign-in is Google only. There are no passwords.
- Times: the app is India-only. Dates are `YYYY-MM-DD`, times are `HH:MM` in IST (Asia/Kolkata).
  `scheduled_at` and `created_at` are ISO 8601 strings with offset.

## Shapes

### User
```json
{
  "id": 1,
  "role": "student",               // "student" | "counselor"
  "name": "Asha Rao",
  "email": "asha@example.com",
  "avatar_url": "https://lh3.googleusercontent.com/a/...=s96-c",  // Google profile photo, refreshed at each sign-in; null if none
  "phone": "+91 98xxxxxx" ,        // nullable
  "institution": "IIT Bombay",     // student: their college (required). counselor: campus name (campus type only), else null
  "degree": "B.Tech Computer Science",  // student only (required at sign-up), null for counselors
  "year": 3,                       // student only: year of study 1..6 (6 = sixth year or later), null for counselors
  "created_at": "2026-12-19T10:00:00+05:30",
  "profile_complete": true,        // false right after a first Google sign-in, until PUT /api/auth/me fills
                                   // the required fields (student: institution, degree, year; counselor: Counselor fields)
  "calendar_connected": false,     // counselors: Google Calendar access granted. Always false for students.
  "counselor": null                // Counselor object when role == "counselor" and the profile is complete, else null
}
```
`name` and `email` come from the Google account. `email` cannot be changed through the API.

### Counselor
`id` is the counselor's user id.
```json
{
  "id": 7,
  "name": "Dr. Meera Iyer",
  "email": "meera.iyer@gmail.com", // the counselor's Google account email
  "type": "campus",                // "campus" (works at a college) | "external" (independent, outside campus)
  "institution": "IIT Bombay",     // required when type == "campus", null otherwise
  "bio": "Short about-me text",
  "qualifications": "M.Phil Clinical Psychology",   // nullable
  "experience_years": 6,           // nullable int
  "languages": "English, Hindi, Marathi",           // nullable free text
  "city": "Mumbai, Maharashtra",   // where the counselor is based (required)
  "address": "Student Wellness Centre, Hostel 4",   // nullable; used for offline sessions
  "offers_online": true,
  "offers_offline": true           // at least one of the two must be true
}
```

### Assessment (Beck Hopelessness Scale)
```json
{
  "id": 12,                         // null when submitted without login (not stored)
  "score": 11,                      // 0..20
  "severity": "moderate",           // "minimal" | "mild" | "moderate" | "severe"
  "label": "Moderate",              // "None or minimal" | "Mild" | "Moderate" | "Severe"
  "can_book": true,                 // severity in (moderate, severe)
  "answers": [true, false, ...],    // 20 booleans, true = the student answered TRUE
  "created_at": "2026-12-19T10:00:00+05:30"
}
```

Scoring (from `beck-hopelessness-scale.pdf`):
- Items 1, 3, 5, 6, 8, 10, 13, 15, 19: FALSE = 1 point, TRUE = 0.
- Items 2, 4, 7, 9, 11, 12, 14, 16, 17, 18, 20: TRUE = 1 point, FALSE = 0.
- 0–3 None or minimal, 4–8 Mild, 9–14 Moderate, 15–20 Severe.

### Appointment
```json
{
  "id": 3,
  "status": "pending",              // "pending" | "accepted" | "declined" | "cancelled" | "completed"
  "mode": "online",                 // "online" | "offline"
  "date": "2026-12-22",
  "time": "10:00",
  "scheduled_at": "2026-12-22T10:00:00+05:30",
  "note": "Student's message to the counselor",       // nullable
  "counselor_message": "Counselor's reply",          // nullable
  "meeting_link": "https://meet.google.com/...",     // nullable; online: the Google Meet link made at booking
                                                     // (see Google Calendar sync), or one the counselor adds
  "location": "Wellness Centre, Room 2",             // nullable; offline: the counselor's address, or set on accept
  "in_calendar": true,                               // an event for it exists in the counselor's Google Calendar
  "created_at": "...",
  "updated_at": "...",
  "counselor": { /* Counselor */ },
  "student": { "id": 1, "name": "...", "email": "...", "phone": "...", "institution": "...",
               "degree": "...", "year": 3 },
  "assessment": { /* Assessment, the one attached at booking time */ }
}
```

Booking slots: hourly from 09:00 to 17:00 IST: `09:00, 10:00, … 17:00` (9 slots).

## Endpoints

### Health
- `GET /api/health` → `{ "ok": true }`

### Auth (Google sign-in)
Sign-in is a browser redirect flow run by the API, so the Google client secret never leaves the server.
The same flow signs people up and logs them in.

1. The app opens `GET /api/auth/google/start?role=student|counselor&redirect=<app URL>` in a browser
   (web: the same tab; native: an `expo-web-browser` auth session).
   - `redirect` must start with one of the `APP_REDIRECT_PREFIXES` (env), else 400 JSON.
   - `role` (default `student`) is used only when this Google account has no account yet.
   - `role=counselor` also asks for Google Calendar access (`calendar.events`, offline, consent prompt).
     Students are asked only for `openid email profile`.
   - 503 JSON if `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` are not set.
   → 302 to Google. `state` is a signed JWT (10 minutes) holding `role` and `redirect`.
2. Google sends the browser to `GET /api/auth/google/callback?code=…&state=…` (`GOOGLE_REDIRECT_URI`).
   The API exchanges the code, verifies the ID token (the email must be verified by Google), then finds
   the user by Google account id, else by email (and links it), else creates one with the requested role
   and `profile_complete: false`. If calendar access was granted it stores the refresh token, encrypted,
   on the user (a sign-in that returns no refresh token keeps the stored one).
   → 302 to `<redirect>#ticket=<ticket>`; the ticket is a signed JWT valid for 2 minutes.
   On failure (cancelled at Google, unverified email, …) → 302 to `<redirect>#error=<url-encoded message>`.
   If `state` is missing, invalid or expired → 400 JSON (there is no trusted redirect to go back to).
3. `POST /api/auth/google/exchange` `{ ticket }` → `{ token, user }`; 401 if the ticket is invalid or expired.

- Existing users keep their role whatever `role` says. Running the flow again with `role=counselor` is how a
  counselor connects or reconnects Google Calendar.
- `GET /api/auth/me` → `{ user }`
- `PUT /api/auth/me` → `{ user }`. Partial update. Anyone: `name`, `phone?`.
  - Student: `institution`, `degree` (text, max 120), `year` (integer 1–6). All three are needed (in this
    request or already saved) before `profile_complete` turns true.
  - Counselor: Counselor fields: `type` ("campus" | "external"), `institution` (required if campus), `bio`,
    `city`, `offers_online`, `offers_offline` (at least one true), `qualifications?`, `experience_years?`,
    `languages?`, `address?`. The first time (no profile yet) all required fields must be sent; after that
    it is a partial update.
- A student with `profile_complete: false` gets 403 from `POST /api/appointments`. Counselors without a
  profile are not listed and cannot be booked.

### Assessments
- `GET /api/assessments/questions` → `{ instructions, questions: [{ number, text }] }` (20 items, in order)
- `POST /api/assessments` `{ answers: bool[20] }` → 201 `{ assessment }`
  - Auth optional. With a student token the assessment is stored and linked to the student.
    Without a token it is scored and returned with `id: null`, nothing stored.
  - Counselor tokens get 403. 400 unless `answers` is exactly 20 booleans.
- `GET /api/assessments/mine` (student) → `{ assessments: [...] }` newest first.

### Counselors (any logged-in user)
- `GET /api/counselors?type=campus|external&mode=online|offline&q=text` → `{ counselors: [...] }`
  - `type=campus` for a student returns only campus counselors whose `institution` matches the student's
    institution (case-insensitive, whitespace-trimmed).
  - `mode` filters on `offers_online` / `offers_offline`. `q` matches name, city, languages, bio.
- `GET /api/counselors/:id` → `{ counselor }`
- `GET /api/counselors/:id/booked?date=YYYY-MM-DD` → `{ date, booked: ["10:00", ...] }`
  times already taken by a pending or accepted appointment.

### Appointments
- `POST /api/appointments` (student) `{ counselor_id, mode, date, time, note? }` → 201 `{ appointment }`
  - 403 unless the student's latest assessment is moderate or severe.
  - 400 if the counselor does not offer `mode`, the time is not a valid slot, or the slot is in the past.
  - 409 if that counselor already has a pending/accepted appointment at that slot.
  - The student's latest assessment is attached.
- `GET /api/appointments` → `{ appointments: [...] }` for the current user (student or counselor),
  ordered by `scheduled_at` ascending.
- `GET /api/appointments/:id` → `{ appointment }`. Only its student or counselor; else 404.
- `PATCH /api/appointments/:id` `{ action, meeting_link?, location?, message? }` → `{ appointment }`
  - Counselor actions:
    - `accept`: pending → accepted. Online needs a `meeting_link`: the one sent, else the Meet link made at
      booking; 400 if neither. Offline uses `location`, defaulting to the counselor's `address`; 400 if both
      are empty.
    - `decline`: pending → declined (`message` optional, saved as `counselor_message`).
    - `update`: on an accepted appointment, change `meeting_link` / `location` / `message`.
    - `complete`: accepted → completed.
  - Student actions: `cancel`: pending or accepted → cancelled.
  - 400 for an invalid transition, 403 for an action the caller's role cannot take.

### Google Calendar sync
Runs when the appointment's counselor has `calendar_connected: true`. It uses the counselor's primary
calendar, 1-hour events in Asia/Kolkata, and `sendUpdates=all` so the student is emailed by Google.
- Booking (`POST /api/appointments`): the slot is saved first (the database stops double booking), then an
  event is created in the counselor's calendar with the student invited as a guest, so it also shows in
  the student's Google Calendar. Title "Positive Campus session (requested)", status tentative.
  - Online: the event gets a Google Meet, and its link becomes the appointment's `meeting_link`.
  - Offline: no Meet; the event location is the counselor's address.
- `accept`: event confirmed, title "Positive Campus session", location / link / message updated.
- `update`: event location / link / message updated.
- `decline`, `cancel`: event deleted; guests are told.
- `complete`: no change.
- Google errors never fail the request: the appointment is saved and `in_calendar` stays false.
- If an appointment has no event yet (Google failed at booking, or the counselor connected Calendar later),
  `accept` / `update` create it (no new Meet if the appointment already has a `meeting_link`).
- If Google says the counselor's access was revoked, the stored token is dropped and `calendar_connected`
  turns false until they sign in again with `role=counselor`.
- Events are created with `visibility: private`, so people the counselor shares their calendar with see
  only "busy".

### Helplines
- `GET /api/helplines` → `{ helplines: [Helpline] }`, in the order below.

```json
{
  "name": "AASRA",
  "numbers": [ { "display": "+91 98204 66726", "tel": "+919820466726" },
               { "display": "022 2754 6669",   "tel": "+912227546669" } ],
  "hours": "24x7",                 // nullable
  "description": null              // nullable, short note, e.g. "Free" or "For children below 18"
}
```

| name | numbers (display → tel) | hours | description |
|---|---|---|---|
| Tele-MANAS (Govt. of India) | `14416` → `14416`; `1-800-891-4416` → `18008914416` | 24x7 | Free |
| Vandrevala Foundation | `+91 9999 666 555` → `+919999666555` | 24x7 | Free |
| AASRA | `+91 98204 66726` → `+919820466726`; `022 2754 6669` → `+912227546669` | 24x7 | null |
| iCALL (TISS, Mumbai) | `9152987821` → `+919152987821` | Mon to Sat, 8am to 9pm | Free |
| SNEHA (Chennai) | `+91 44 2464 0050` → `+914424640050` | null | null |
| Sumaitri (Delhi) | `011 2338 9090` → `+911123389090` | null | null |
| Childline | `1098` → `1098` | null | For children below 18 |
| Emergency | `112` → `112` | 24x7 | For immediate danger |

# Humanity API contract

The Flask backend (`backend/`) and the Expo app (`frontend/`) are both built against this file.
Change it here first if the contract changes.

- Base URL: `http://localhost:8000` in development (port 5000 clashes with macOS AirPlay).
- All routes are under `/api`, JSON in and out.
- Auth: `Authorization: Bearer <jwt>` (HS256, 7-day expiry, `sub` = user id as string, `role` claim).
- Errors: `{ "error": "Human readable message" }` with 400 (validation), 401 (missing/invalid token or bad
  credentials), 403 (wrong role / not allowed), 404, 409 (conflict).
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
  "phone": "+91 98xxxxxx" ,        // nullable
  "institution": "IIT Bombay",     // student: their college (required). counselor: campus name (campus type only), else null
  "degree": "B.Tech Computer Science",  // student only (required at sign-up), null for counselors
  "year": 3,                       // student only: year of study 1..6 (6 = sixth year or later), null for counselors
  "created_at": "2026-12-19T10:00:00+05:30",
  "counselor": null                // Counselor object when role == "counselor"
}
```

### Counselor
`id` is the counselor's user id.
```json
{
  "id": 7,
  "name": "Dr. Meera Iyer",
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
  "meeting_link": "https://meet.google.com/...",     // nullable; set by counselor for online sessions
  "location": "Wellness Centre, Room 2",             // nullable; set by counselor for offline sessions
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

### Auth
- `POST /api/auth/register` → 201 `{ token, user }`
  - Common: `role`, `name`, `email`, `password` (min 8 chars), `phone?`
  - Student: `institution`, `degree` (text, max 120), `year` (integer 1–6), all required
  - Counselor: `type` ("campus" | "external"), `institution` (required if campus), `bio` (required),
    `city` (required), `offers_online`, `offers_offline` (at least one true), `qualifications?`,
    `experience_years?`, `languages?`, `address?`
  - 409 if the email is already registered. Emails are stored lower-cased and trimmed.
- `POST /api/auth/login` `{ email, password }` → `{ token, user }`; 401 on bad credentials.
- `GET /api/auth/me` → `{ user }`
- `PUT /api/auth/me` → `{ user }`. Partial update. Anyone: `name`, `phone`. Student: `institution`, `degree`, `year`.
  Counselor: any Counselor field (same validation as register).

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
    - `accept`: pending → accepted. Online needs `meeting_link`. Offline uses `location`, defaulting to
      the counselor's `address`; 400 if both are empty.
    - `decline`: pending → declined (`message` optional, saved as `counselor_message`).
    - `update`: on an accepted appointment, change `meeting_link` / `location` / `message`.
    - `complete`: accepted → completed.
  - Student actions: `cancel`: pending or accepted → cancelled.
  - 400 for an invalid transition, 403 for an action the caller's role cannot take.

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

# Positive Campus

A student mental-health check-in. Students take the Beck Hopelessness Scale (20 true/false
statements). If the result is moderate or severe, they can book a session with a counselor on their
campus or an independent one outside it, online or in person. Indian mental-health helplines are
always one tap away.

| Folder | What |
|---|---|
| `frontend/` | Expo (React Native + web) app, Expo Router, NativeWind (Tailwind). One codebase for iOS, Android and the web. |
| `backend/` | Flask API, SQLAlchemy + Alembic, Postgres on Neon. See `backend/README.md`. |
| `website/` | The public site (Vite, React, Tailwind) that explains the app and links into it. See `website/README.md`. |
| `API.md` | The API contract both sides are built against. |

## Run it locally

Backend (needs `backend/.env` with your Neon `DATABASE_URL` and Google OAuth client, see
`backend/.env.example` and "Sign-in and Google Calendar" below):

```bash
cd backend
source .venv/bin/activate        # first time: python3 -m venv .venv && pip install -r requirements.txt
flask db upgrade && flask seed   # tables + demo counselors to browse
flask run --host 0.0.0.0         # http://localhost:8000
```

Frontend (Node 22+):

```bash
cd frontend
npm install
npx expo start                   # press w for web, or scan the QR code with Expo Go
```

In development the app talks to port 8000 on the machine serving the bundle, so a phone on the same
Wi-Fi works without config. For a deployed build set `EXPO_PUBLIC_API_URL`.

## The shareable form

The assessment lives at `/assessment` on the web build. It works without an account. A visitor's
answers stay on their device, and are saved to their account when they sign in with Google from the
result screen (which is where moderate/severe results are sent to book a counselor).

## Sign-in and Google Calendar

Everyone signs in with Google; there are no passwords. The first sign-in creates the account, then a
short onboarding screen asks for what Google doesn't give us (college, degree and year for students;
the practice profile for counselors). Counselors also grant Google Calendar access. When a student books
a slot, the API creates an event in the counselor's calendar and invites the student, so it shows in
both calendars. Online sessions get a Google Meet link; in-person ones just block the time. Declines and
cancellations remove the event. See `API.md` for the flow and `backend/README.md` for the Google Cloud
setup.

One Google Cloud project needs:
1. An OAuth client of type **Web application** with the redirect URI
   `http://localhost:8000/api/auth/google/callback` (add your deployed API's URL later).
2. The **Google Calendar API** enabled.
3. Scopes `openid`, `userinfo.email`, `userinfo.profile`, `calendar.events` (Data access).
4. While in Testing: your test Gmail accounts listed under Audience > Test users.
5. `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `backend/.env`.

On a phone, Google sign-in needs the API on a public https address (Google only allows `localhost`
for plain-http redirect URIs), e.g. a tunnel or a deployed server, set as `GOOGLE_REDIRECT_URI` and
`EXPO_PUBLIC_API_URL`.

Web build: `cd frontend && npx expo export --platform web` produces a single-page app in `dist/`.
Host it anywhere static and rewrite every path to `index.html` so links like `/assessment` work.

## Deployed

| What | Where |
|---|---|
| API | Render: https://humanity-backend-1djs.onrender.com |
| App (web build) | Vercel project `positive-campus-app`: https://positive-campus-app.vercel.app |
| Website | Vercel project `positive-campus`: https://positivecampus.vercel.app (also positive-campus-theta.vercel.app) |
| Android app | EAS project `@pradnyeshhh/positive-campus`, APK served from the website |

Both Vercel projects deploy from their folder with `npx vercel deploy --prod`. `frontend/vercel.json`
builds the app against the Render API (`EXPO_PUBLIC_API_URL`) and sends every path to `index.html`.
On Render, `APP_REDIRECT_PREFIXES` must include `https://positive-campus-app.vercel.app`, or Google
sign-in from the deployed app is refused.

## Design

Minimal, one colour family. Every screen sits on **Sage Hint `#BFCFBB`** (`sage` in
`frontend/tailwind.config.js`). Text, primary buttons and selected states are a deep green-black
(`sage-950`); inputs, cards and secondary buttons are a near-white sage (`sage-50`). Colours needed
outside Tailwind classes live in `frontend/src/lib/theme.ts`.

Logo: a sun rising over the horizon above "positive campus" set in DM Sans Bold
(`frontend/src/components/logo.tsx`). The app icon, favicon and splash in `frontend/assets/images`
are drawn from the same mark.

## Android APK and over-the-air updates

The Android app is built with EAS (`frontend/eas.json`). The `apk` profile makes an installable APK;
both profiles read `EXPO_PUBLIC_API_URL` from the EAS `production` environment and use the `production`
update channel.

```bash
cd frontend
npx eas-cli build -p android --profile apk      # new APK (needed when native code changes)
npx eas-cli update --channel production --environment production --message "what changed"
```

`eas update` ships JavaScript changes (screens, text, styles, logic) to installed apps without a new APK.
The app checks on launch and when it returns to the foreground, then offers a restart
(`frontend/src/components/update-banner.tsx`). The runtime version follows `expo.version` in `app.json`:
bump it and build a new APK whenever native code changes, or old installs would get an update they
can't run. To publish a new APK on the website, see `website/README.md`.


# Positive Campus API (Flask)

Backend for the Positive Campus app. The API contract is `../API.md`.

Stack: Flask 3.1, Flask-SQLAlchemy 3.1, Flask-Migrate (Alembic), psycopg 3, Postgres on Neon, PyJWT,
google-auth (Google sign-in and Calendar), cryptography (Fernet).

## Setup

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # then paste your Neon DATABASE_URL and set SECRET_KEY
```

`.env` keys: `DATABASE_URL` (Neon connection string; `postgres://` and `postgresql://` both work),
`SECRET_KEY` (signs login tokens), `CORS_ORIGINS` (comma separated, default `*`), `PORT` (default 8000),
and the Google keys below.

## Google sign-in and Calendar setup

Sign-in is Google only (no passwords). Counselors also grant Calendar access, so bookings appear in their
Google Calendar (with a Google Meet for online sessions) and the student is invited.

1. Google Cloud console: pick or create a project, then **APIs & Services > Library > Google Calendar API >
   Enable**.
2. **Google Auth Platform > Branding / Audience**: fill in the app name and support email. While the app is
   in *Testing*, add every Google account that will sign in under **Test users**.
3. **Data access > Add scopes**: `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`,
   `.../auth/calendar.events`.
4. **Clients > Create client**, application type **Web application** (not Android/iOS: the API runs the
   flow, so the secret stays on the server). Authorized redirect URI:
   `http://localhost:8000/api/auth/google/callback`.
5. Put the values in `.env`:

| Key | Value |
|---|---|
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | from the Web client |
| `GOOGLE_REDIRECT_URI` | the redirect URI above (default) |
| `APP_REDIRECT_PREFIXES` | where the API may send people back: `http://localhost:8081,positivecampus://,exp://` |
| `TOKEN_ENCRYPTION_KEY` | `python3 -c "import base64,secrets;print(base64.urlsafe_b64encode(secrets.token_bytes(32)).decode())"` |

Without the Google client keys, `/api/auth/google/start` returns 503. Without `TOKEN_ENCRYPTION_KEY`,
sign-in works but Calendar sync is off. Changing the key disconnects every counselor's calendar
until they sign in again as a counselor.

## Database

```bash
flask db upgrade     # create / update tables
flask seed           # demo users (safe to run again; existing emails are skipped)
```

After changing `app/models.py`: `flask db migrate -m "what changed"`, review the file in
`migrations/versions/`, then `flask db upgrade`.

Demo users (they fill the counselor directory; nobody can sign in as them, since sign-in is Google only):

| Email | Role |
|---|---|
| student@demo.in | Student, IIT Bombay |
| counselor@demo.in | Campus counselor, IIT Bombay (online + offline) |
| rohan.kapoor@demo.in | Campus counselor, Delhi University (offline) |
| ananya.kulkarni@demo.in | External, Pune (online + offline) |
| karthik.rao@demo.in | External, Bengaluru (online) |
| farah.siddiqui@demo.in | External, New Delhi (offline) |

## Run

```bash
flask run                          # http://localhost:8000 (port set in .flaskenv)
flask run --host 0.0.0.0           # reachable from a phone on the same Wi-Fi (Expo Go)
gunicorn -w 2 -b 0.0.0.0:${PORT:-8000} wsgi:app   # production
```

## Tests

Tests need a real, empty Postgres database (not Neon: the suite wipes it). With Homebrew Postgres:

```bash
initdb -D /tmp/humanity-pg -U postgres --auth=trust
pg_ctl -D /tmp/humanity-pg -o "-p 54329" -l /tmp/humanity-pg.log start
psql -h localhost -p 54329 -U postgres -c "CREATE DATABASE humanity_test"

TEST_DATABASE_URL=postgresql://postgres@localhost:54329/humanity_test pytest

pg_ctl -D /tmp/humanity-pg stop
```

## Layout

```
app/__init__.py      create_app(): config, CORS, JSON error handlers, blueprints
app/config.py        settings from .env
app/models.py        User, CounselorProfile, Assessment, Appointment (+ JSON shapes)
app/bhs.py           Beck Hopelessness Scale questions and scoring
app/auth.py          JWTs (session tokens, OAuth state, sign-in tickets) and @login_required etc.
app/google_api.py    every Google network call (OAuth code exchange, ID token check, Calendar events)
app/calendar_sync.py mirrors appointments into the counselor's Google Calendar
app/crypto.py        Fernet encryption of Google refresh tokens
app/helplines.py     helpline list (add more there)
app/routes/          auth, assessments, counselors, appointments, meta (health, helplines)
app/cli.py           flask seed
migrations/          Alembic migrations
tests/               pytest
```

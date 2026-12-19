# Positive Campus API (Flask)

Backend for the Positive Campus app. The API contract is `../API.md`.

Stack: Flask 3.1, Flask-SQLAlchemy 3.1, Flask-Migrate (Alembic), psycopg 3, Postgres on Neon, PyJWT.

## Setup

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # then paste your Neon DATABASE_URL and set SECRET_KEY
```

`.env` keys: `DATABASE_URL` (Neon connection string; `postgres://` and `postgresql://` both work),
`SECRET_KEY` (signs login tokens), `CORS_ORIGINS` (comma separated, default `*`), `PORT` (default 8000).

## Database

```bash
flask db upgrade     # create / update tables
flask seed           # demo users (safe to run again; existing emails are skipped)
```

After changing `app/models.py`: `flask db migrate -m "what changed"`, review the file in
`migrations/versions/`, then `flask db upgrade`.

Demo accounts (password `password123`):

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
app/auth.py          JWT and @login_required / @role_required / @auth_optional
app/helplines.py     helpline list (add more there)
app/routes/          auth, assessments, counselors, appointments, meta (health, helplines)
app/cli.py           flask seed
migrations/          Alembic migrations
tests/               pytest
```

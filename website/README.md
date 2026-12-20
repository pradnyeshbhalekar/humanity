# Positive Campus website

The public site for Positive Campus: a home page that offers the Android APK and the web app, and
explains the check-in, privacy, the counselor side and the helplines. Vite + React + Tailwind CSS 4,
with DM Sans self-hosted through Fontsource (no requests to Google Fonts).

Live: https://positive-campus-theta.vercel.app

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/
npm run lint
```

Node 22 (`.nvmrc`).

## Links and app details: `src/site.ts`

Everything you'd want to change without touching the layout is in `src/site.ts`:

- `apk`: where **Download APK** points (a file in `public/` or any https link), plus the version, size,
  minimum Android version and date shown next to the button. The QR code follows `apk.url`.
- `web`: links into the app's web build. The base comes from `VITE_APP_URL` (set in `vercel.json` to
  https://positive-campus-app.vercel.app; locally the Expo dev server on `http://localhost:8081`).
- `playStore`, `appStore`: add the listing links when the app is published and the buttons appear.
- `contactEmail`, `instagram`, `linkedin`: shown in the footer when filled in.

## Updating the APK

Build it from `frontend/` with EAS, then put it at `public/positive-campus.apk` and update
`site.apk` (version, size, date):

```bash
cd ../frontend
npx eas-cli build -p android --profile apk     # prints the .apk link when done
curl -L -o ../website/public/positive-campus.apk "<that link>"
```

Vercel's Hobby plan caps a CLI upload at 100 MB in total, so the APK has to stay under that.

## Content

Copy lives in `src/content.ts`. The helplines and score bands mirror the app: keep them in step with
`frontend/src/lib/helplines.ts` and `frontend/src/lib/bhs.ts`. The palette in `src/index.css` is the
app's Sage scale from `frontend/tailwind.config.js`.

## Deploy

Vercel project `positive-campus`, deployed with the CLI from this folder:

```bash
npx vercel deploy --prod
```

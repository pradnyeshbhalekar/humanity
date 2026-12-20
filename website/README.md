# Positive Campus website

The public site for Positive Campus: a home page that offers the Android APK and the web app, and
explains the check-in, privacy, the counselor side and the helplines. Vite + React + Tailwind CSS 4,
with DM Sans self-hosted through Fontsource (no requests to Google Fonts).

Live: https://positivecampus.vercel.app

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

The APK (108 MB) is too big for Vercel's 100 MB upload limit, so it lives on GitHub Releases. The
download button points at `releases/latest/download/positive-campus.apk`, which always serves the APK
on the newest release, so a new release updates the site without a redeploy:

```bash
cd ../frontend
npx eas-cli build -p android --profile apk           # prints the .apk link when done
curl -L -o positive-campus.apk "<that link>"
gh release create v1.0.1 positive-campus.apk --repo pradnyeshbhalekar/humanity --title "Positive Campus 1.0.1 for Android" --latest
```

Then update `site.apk` (version, size, date) and deploy. Only native changes need a new APK; screens,
text and logic ship as over-the-air updates (see the root README).

## Content

Copy lives in `src/content.ts`. The helplines and score bands mirror the app: keep them in step with
`frontend/src/lib/helplines.ts` and `frontend/src/lib/bhs.ts`. The palette in `src/index.css` is the
app's Sage scale from `frontend/tailwind.config.js`.

## Deploy

Vercel project `positive-campus`, deployed with the CLI from this folder:

```bash
npx vercel deploy --prod
```

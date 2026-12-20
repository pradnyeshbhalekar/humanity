// ─────────────────────────────────────────────────────────────────────────────
// Links and app details for the website. Edit this file to change where the
// download buttons go, the version shown next to them, or to add store links.
// ─────────────────────────────────────────────────────────────────────────────

// The web version of the app (the Expo web build in ../frontend). The Vercel build sets VITE_APP_URL in
// vercel.json; locally it is the Expo dev server (`npx expo start`, then press w).
const WEB_APP_URL = (import.meta.env.VITE_APP_URL || 'http://localhost:8081').replace(/\/+$/, '')

export const site = {
  name: 'Positive Campus',

  /** The Android app. `url` can be a file in public/ ("/positive-campus.apk") or a full https:// link. */
  apk: {
    // Always the APK on the latest GitHub release (see README, "Updating the APK").
    url: 'https://github.com/pradnyeshbhalekar/humanity/releases/latest/download/positive-campus.apk',
    version: '1.0.0',
    size: '108 MB', // Leave empty to hide it.
    minAndroid: '7.0',
    updated: 'Dec 2026',
  },

  /** Links into the web app. */
  web: {
    home: WEB_APP_URL,
    assessment: `${WEB_APP_URL}/assessment`,
    counselorSignUp: `${WEB_APP_URL}/login?role=counselor`,
  },

  /** Add these when the app is listed. Empty links are hidden. */
  playStore: '',
  appStore: '',

  /** Optional contact and social links for the footer. Empty links are hidden. */
  contactEmail: 'gauriparte06@gmail.com',
  instagram: '',
  linkedin: '',
}

/** The APK's address as a full URL, for the QR code. */
export function absoluteApkUrl() {
  return new URL(site.apk.url, window.location.origin).toString()
}

/** "v1.0.0 · 48 MB · Android 7.0+ · Updated Dec 2026", skipping anything left empty. */
export function apkMeta({ updated = false } = {}) {
  const { version, size, minAndroid } = site.apk
  return [
    version && `v${version}`,
    updated && size,
    minAndroid && `Android ${minAndroid}+`,
    updated ? site.apk.updated && `Updated ${site.apk.updated}` : 'Free',
  ]
    .filter(Boolean)
    .join(' · ')
}

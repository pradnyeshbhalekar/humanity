import { useEffect, useState } from 'react'

import { Logo } from './logo'

const SEEN = 'pc-splash-seen'
const HOLD_MS = 1700

// Once per visit: the sun rises over the horizon, "positive campus" comes up under it, then the
// page fades in. Skipped for people who ask for reduced motion.
function shouldShow() {
  try {
    return !sessionStorage.getItem(SEEN) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

export function Splash() {
  const [phase, setPhase] = useState<'show' | 'leaving' | 'gone'>(() => (shouldShow() ? 'show' : 'gone'))

  useEffect(() => {
    if (phase !== 'show') return
    try {
      sessionStorage.setItem(SEEN, '1')
    } catch {
      // Private mode without storage: show it again next time, no harm done.
    }
    let cancelled = false
    const hold = new Promise((resolve) => setTimeout(resolve, HOLD_MS))
    // Wait for DM Sans too, so the wordmark never flashes in a fallback font.
    Promise.all([document.fonts.ready, hold]).then(() => {
      if (!cancelled) setPhase('leaving')
    })
    return () => {
      cancelled = true
    }
  }, [phase])

  useEffect(() => {
    if (phase !== 'leaving') return
    const timer = setTimeout(() => setPhase('gone'), 600)
    return () => clearTimeout(timer)
  }, [phase])

  if (phase === 'gone') return null

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-50 flex items-center justify-center bg-sage text-sage-950 transition-opacity duration-500 ${
        phase === 'leaving' ? 'pointer-events-none opacity-0' : ''
      }`}
    >
      <Logo size={56} animate />
    </div>
  )
}

import { useId } from 'react'

// The Positive Campus logo, drawn exactly as the app's frontend/src/components/logo.tsx: a sun rising
// over the horizon on an 88 × 56 grid, above "positive / campus" in DM Sans Bold.
const RAYS: [number, number, number, number][] = [
  [44, 26, 44, 17],
  [56, 29.2, 60.5, 21.4],
  [32, 29.2, 27.5, 21.4],
  [64.8, 38, 72.6, 33.5],
  [23.2, 38, 15.4, 33.5],
]

export function SunMark({ width = 88, animate = false }: { width?: number; animate?: boolean }) {
  // Thicker strokes at small sizes so the rays don't disappear (same rule as the app).
  const stroke = width < 48 ? 5 : 4
  const clip = useId()
  return (
    <svg
      viewBox="0 0 88 56"
      width={width}
      height={(width * 56) / 88}
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      aria-hidden="true"
      className="overflow-visible"
    >
      <defs>
        <clipPath id={clip}>
          <rect x={0} y={-10} width={88} height={60} />
        </clipPath>
      </defs>
      {/* The sun sits behind the horizon, so it can rise from below it. */}
      <g clipPath={`url(#${clip})`}>
        <g className={animate ? 'motion-safe:animate-rise' : undefined}>
          <path d="M26 50 A18 18 0 0 1 62 50 Z" fill="currentColor" stroke="none" />
          {RAYS.map(([x1, y1, x2, y2]) => (
            <line key={`${x1}-${y1}`} x1={x1} y1={y1} x2={x2} y2={y2} />
          ))}
        </g>
      </g>
      <line x1={6} y1={50} x2={82} y2={50} />
    </svg>
  )
}

// The stacked lockup: mark over "positive" and, on the next line, "campus".
// Proportions follow the app: mark 2.2 × the type size, 0.45 × gap, line height 1.02.
export function Logo({ size = 40, animate = false }: { size?: number; animate?: boolean }) {
  return (
    <span role="img" aria-label="Positive Campus" className="inline-flex flex-col items-center">
      <SunMark width={size * 2.2} animate={animate} />
      <span
        aria-hidden="true"
        className={`block text-center font-bold lowercase ${animate ? 'motion-safe:animate-logo-text' : ''}`}
        style={{
          fontSize: size,
          lineHeight: 1.02,
          letterSpacing: -size * 0.025,
          marginTop: size * 0.45,
        }}
      >
        positive
        <br />
        campus
      </span>
    </span>
  )
}

import type { IconName } from '../content'

// 24 × 24 line icons, drawn to match the sunrise mark's round caps.
const PATHS: Record<IconName | 'download' | 'arrow' | 'plus', string> = {
  clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  gauge: 'M4 16a8 8 0 1 1 16 0M12 16l3.5-4.5M4 20h16',
  campus: 'M3 10 12 4l9 6M5 10v9M19 10v9M9.5 19v-5h5v5M3 20h18',
  video: 'M4 7.5A1.5 1.5 0 0 1 5.5 6h8A1.5 1.5 0 0 1 15 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 4 16.5v-9ZM15 10.5l5-3v9l-5-3',
  calendar: 'M4 8.5A2.5 2.5 0 0 1 6.5 6h11A2.5 2.5 0 0 1 20 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-9ZM4 11h16M8.5 3.5v4M15.5 3.5v4M9 15h2',
  phone:
    'M6.5 4h2.6l1.4 3.6-1.9 1.3a10 10 0 0 0 4.5 4.5l1.3-1.9L18 13v2.6a2 2 0 0 1-2.2 2A13.5 13.5 0 0 1 4.4 6.2 2 2 0 0 1 6.5 4Z',
  download: 'M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  plus: 'M12 5v14M5 12h14',
}

export function Icon({
  name,
  className = 'size-5',
  strokeWidth = 1.8,
}: {
  name: keyof typeof PATHS
  className?: string
  strokeWidth?: number
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}

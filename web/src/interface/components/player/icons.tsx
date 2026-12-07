const PATHS = {
  play: 'M8 5v14l11-7z',
  pause: 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z',
  back10: 'M12 5a8 8 0 1 1-7.5 5.2M12 2 8 5l4 3M9.2 11.2v4.6M12.2 11.2h2.6v4.6h-2.6z',
  forward10: 'M12 5a8 8 0 1 0 7.5 5.2M12 2l4 3-4 3M9.2 11.2v4.6M12.2 11.2h2.6v4.6h-2.6z',
  previous: 'M6 5v14M19 5v14L8 12z',
  next: 'M18 5v14M5 5v14l11-7z',
  volumeHigh: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11',
  volumeLow: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.5 4.5 0 0 1 0 6',
  volumeMute: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
  fullscreen: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  fullscreenExit: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  pip: 'M3 5h18v14H3zM12 12h7v5h-7z',
  theatre: 'M2 7h20v10H2z',
  theatreExit: 'M6 8h12v8H6z',
  settings:
    'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM19.4 13.5a7.7 7.7 0 0 0 0-3l2-1.5-2-3.4-2.3.9a7.6 7.6 0 0 0-2.6-1.5L14 2.5h-4l-.5 2.5a7.6 7.6 0 0 0-2.6 1.5l-2.3-.9-2 3.4 2 1.5a7.7 7.7 0 0 0 0 3l-2 1.5 2 3.4 2.3-.9a7.6 7.6 0 0 0 2.6 1.5l.5 2.5h4l.5-2.5a7.6 7.6 0 0 0 2.6-1.5l2.3.9 2-3.4z',
  skip: 'M5 5l8 7-8 7zM14 5l8 7-8 7z',
  check: 'M5 12.5l4.5 4.5L19 7',
  chevron: 'M9 5l7 7-7 7',
  chevronBack: 'M15 5l-7 7 7 7',
  keyboard: 'M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M7 14h10',
  replay: 'M4 12a8 8 0 1 0 2.5-5.8M4 4v5h5',
} as const

export type PlayerIconName = keyof typeof PATHS

const FILLED: ReadonlySet<PlayerIconName> = new Set(['play', 'pause', 'next', 'previous', 'skip'])

export function PlayerIcon({ name }: { name: PlayerIconName }) {
  const filled = FILLED.has(name)
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}

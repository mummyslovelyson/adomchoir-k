import { useId } from 'react'

export default function Logo({ size = 'md', light = false }) {
  const uid = useId().replaceAll(':', '')
  const goldId = `adomGold-${uid}`
  const redId = `adomRed-${uid}`
  const iconWidth = size === 'lg' ? 'h-12 w-14' : size === 'sm' ? 'h-9 w-11' : 'h-10 w-12'
  const textSize = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-lg'
  const haloColor = light ? '#111110' : '#ffffff'

  return (
    <div className="flex shrink-0 items-center gap-2.5 select-none">
      <div className={`flex ${iconWidth} shrink-0 items-center justify-center`}>
        <svg viewBox="0 0 120 88" fill="none" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id={goldId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#DEB962" />
              <stop offset="55%" stopColor="#C89B3C" />
              <stop offset="100%" stopColor="#AA7A24" />
            </linearGradient>
            <linearGradient id={redId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E2363E" />
              <stop offset="55%" stopColor="#C8161D" />
              <stop offset="100%" stopColor="#9E1116" />
            </linearGradient>
          </defs>

          {/* Bold Gold "A" */}
          <path
            d="M8 74 L30 14 H44 L64 74 H50 L46 61 H26 L22 74 H8 Z M29 49 H43 L36 27 L29 49 Z"
            fill={`url(#${goldId})`}
          />

          {/* Bold Crimson Red "C" */}
          <path
            d="M108 26 C103 18 95 14 85 14 C68 14 56 26 56 44 C56 62 68 74 85 74 C96 74 104 69 109 61 L96 54 C93 59 89 61 84 61 C75 61 70 54 70 44 C70 34 75 27 84 27 C89 27 93 29 96 34 L108 26 Z"
            fill={`url(#${redId})`}
          />

          {/* Intertwined Gold Treble Clef with Halo */}
          <path
            d="M59 8 C64 8 67 13 65 20 C63 27 52 33 49 41 C46 49 51 58 60 58 C67 58 72 53 72 47 C72 41 67 37 61 38 C57 39 55 42 56 46 C57 49 60 50 62 49 C60 53 54 51 53 45 C52 38 61 32 66 25 C71 18 69 7 59 5 C53 4 50 11 52 19 L62 72 C63 77 59 81 55 81 C51 81 49 78 50 75 C51 73 53 73 54 74"
            stroke={haloColor}
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M59 8 C64 8 67 13 65 20 C63 27 52 33 49 41 C46 49 51 58 60 58 C67 58 72 53 72 47 C72 41 67 37 61 38 C57 39 55 42 56 46 C57 49 60 50 62 49 C60 53 54 51 53 45 C52 38 61 32 66 25 C71 18 69 7 59 5 C53 4 50 11 52 19 L62 72 C63 77 59 81 55 81 C51 81 49 78 50 75 C51 73 53 73 54 74"
            stroke={`url(#${goldId})`}
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <div className="min-w-0 leading-tight">
        <span className={`block truncate font-display ${textSize} font-bold tracking-tight ${light ? 'text-white' : 'text-brand-600'}`}>
          ADOM CHOIR
        </span>
        <span className={`block truncate text-[9px] font-semibold uppercase tracking-[0.2em] ${light ? 'text-accent-300' : 'text-accent-700'}`}>
          Kumasi &middot; Grace
        </span>
      </div>
    </div>
  )
}

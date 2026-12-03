import type { ReactElement } from 'react'
import type { StudioBackground } from '@renderer/stores/editor-store'

export function StudioScene({ background }: { background: StudioBackground }): ReactElement {
  const backdrop = background === 'plain' ? '#14141c' : background === 'night' ? '#070814' : '#1a1030'
  const glow = background === 'plain' ? 0.05 : 0.55

  return (
    <svg viewBox="0 0 390 844" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="studio-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={backdrop} />
          <stop offset="100%" stopColor="#09070f" />
        </linearGradient>
        <radialGradient id="studio-glow" cx="50%" cy="18%" r="55%">
          <stop offset="0%" stopColor="#7c4dff" stopOpacity={glow} />
          <stop offset="100%" stopColor="#7c4dff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hair-a" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3a2418" />
          <stop offset="100%" stopColor="#1b100c" />
        </linearGradient>
      </defs>
      <rect width="390" height="844" fill="url(#studio-bg)" />
      <rect width="390" height="844" fill="url(#studio-glow)" />
      <rect x="0" y="0" width="18" height="844" fill="#6d46e8" opacity="0.85" />
      <rect x="372" y="0" width="18" height="844" fill="#6d46e8" opacity="0.85" />
      <ellipse cx="70" cy="620" rx="36" ry="90" fill="#245c3a" opacity="0.85" />
      <ellipse cx="330" cy="250" rx="28" ry="70" fill="#245c3a" opacity="0.7" />

      <g transform="translate(78 86)">
        <path d="M40 78c-36-8-58 28-54 70 8 18 22 28 40 30 4-28 8-70 14-100z" fill="url(#hair-a)" />
        <path d="M150 92c28-18 70-8 78 28 6 24-2 48-16 62-6-30-18-62-62-90z" fill="url(#hair-a)" />
        <path d="M28 70c18-46 120-62 168-8 10 12 8 20-8 18-46-28-110-22-148 6-10 6-18-4-12-16z" fill="#2a1a12" />
        <ellipse cx="118" cy="128" rx="58" ry="68" fill="#c9896a" />
        <path d="M62 118c-8 8-14 24-8 32 8-6 16-20 22-30z" fill="#c9896a" />
        <path d="M176 122c8 8 12 22 6 30-8-8-16-20-20-32z" fill="#c9896a" />
        <path d="M48 126c-22 10-30 42-16 58" fill="none" stroke="#1a1a1a" strokeWidth="8" strokeLinecap="round" />
        <path d="M188 128c22 8 30 40 14 56" fill="none" stroke="#1a1a1a" strokeWidth="8" strokeLinecap="round" />
        <rect x="28" y="146" width="22" height="30" rx="8" fill="#111" />
        <rect x="184" y="148" width="22" height="30" rx="8" fill="#111" />
        <path d="M70 168c14 16 62 18 90 2" fill="none" stroke="#8d4d45" strokeWidth="3" strokeLinecap="round" />
        <rect x="46" y="210" width="146" height="150" rx="46" fill="#f4efe6" />
        <path d="M70 214h94l18 78H52z" fill="#6b4a32" />
      </g>

      <g transform="translate(86 430)">
        <ellipse cx="118" cy="92" rx="70" ry="46" fill="#24160f" />
        <ellipse cx="118" cy="118" rx="54" ry="62" fill="#e0aa86" />
        <path d="M64 112c-6 10-8 24-2 30 8-8 14-18 16-30z" fill="#e0aa86" />
        <path d="M172 114c6 10 8 22 2 30-8-8-14-18-16-30z" fill="#e0aa86" />
        <path d="M46 118c-20 12-26 40-12 54" fill="none" stroke="#111" strokeWidth="8" strokeLinecap="round" />
        <path d="M190 118c20 12 26 40 12 54" fill="none" stroke="#111" strokeWidth="8" strokeLinecap="round" />
        <rect x="30" y="140" width="20" height="28" rx="8" fill="#111" />
        <rect x="186" y="140" width="20" height="28" rx="8" fill="#111" />
        <path d="M86 156c12 12 48 14 66 0" fill="none" stroke="#9a4e4a" strokeWidth="3" strokeLinecap="round" />
        <rect x="36" y="196" width="164" height="180" rx="48" fill="#e36a1e" />
        <rect x="168" y="250" width="70" height="120" rx="16" fill="#2a2a30" />
        <circle cx="188" cy="300" r="16" fill="#3a3a42" />
        <rect x="204" y="292" width="48" height="10" rx="5" fill="#111" />
      </g>
    </svg>
  )
}

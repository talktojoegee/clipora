import type { ReactElement } from 'react'

/** Port of clipora.ng HeroStage. */
export function HeroStage(): ReactElement {
  return (
    <div className="relative w-full overflow-hidden border-y border-[color:var(--line)] bg-[#0f1117]" aria-hidden="true">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_22%_20%,rgba(236,96,40,0.28),transparent_42%),radial-gradient(circle_at_80%_30%,rgba(255,255,255,0.08),transparent_40%)]" />
      <div className="float-y relative mx-auto max-w-6xl px-4 py-10 md:px-8 md:py-14">
        <div className="overflow-hidden rounded-[28px] border border-white/10 bg-[#171a22] shadow-[0_40px_100px_rgba(0,0,0,0.35)]">
          <div className="flex items-center gap-2 border-b border-white/8 px-4 py-3">
            <span className="size-2.5 rounded-full bg-[#ff5f57]" />
            <span className="size-2.5 rounded-full bg-[#febc2e]" />
            <span className="size-2.5 rounded-full bg-[#28c840]" />
            <span className="ml-3 text-xs text-white/45">Clipora · Studio</span>
          </div>
          <svg viewBox="0 0 1200 620" className="h-auto w-full" preserveAspectRatio="xMidYMid meet">
            <rect x="0" y="0" width="1200" height="620" fill="#12151c" />
            <rect x="24" y="24" width="220" height="572" rx="18" fill="#191d27" />
            <text x="48" y="64" fill="#8b93a7" fontSize="14" fontFamily="Plus Jakarta Sans, sans-serif">
              Uploads
            </text>
            {[0, 1, 2, 3].map((row) => (
              <rect
                key={row}
                x="44"
                y={92 + row * 78}
                width="180"
                height="58"
                rx="12"
                fill={row === 0 ? '#2a1a14' : '#222733'}
                stroke={row === 0 ? '#ec6028' : 'rgba(255,255,255,0.06)'}
              />
            ))}
            <rect x="268" y="24" width="908" height="360" rx="20" fill="#0c0e13" stroke="rgba(255,255,255,0.06)" />
            <rect x="420" y="78" width="280" height="250" rx="28" fill="#1a120e" stroke="#ec6028" strokeOpacity="0.55" />
            <text x="470" y="200" fill="#f5f5fa" fontSize="28" fontFamily="Fraunces, serif" fontWeight="600">
              Morning cut
            </text>
            <text x="470" y="236" fill="#f08a54" fontSize="16" fontFamily="Plus Jakarta Sans, sans-serif">
              Caption on the playhead
            </text>
            <rect x="268" y="404" width="908" height="192" rx="18" fill="#191d27" />
            <text x="292" y="444" fill="#8b93a7" fontSize="13" fontFamily="Plus Jakarta Sans, sans-serif">
              Picture
            </text>
            <rect x="380" y="424" width="360" height="28" rx="8" fill="#ec6028" />
            <rect x="760" y="424" width="140" height="28" rx="8" fill="#ec6028" fillOpacity="0.4" />
            <text x="292" y="492" fill="#8b93a7" fontSize="13" fontFamily="Plus Jakarta Sans, sans-serif">
              Sound
            </text>
            <rect x="380" y="472" width="360" height="22" rx="7" fill="#f08a54" fillOpacity="0.75" />
            <text x="292" y="540" fill="#8b93a7" fontSize="13" fontFamily="Plus Jakarta Sans, sans-serif">
              Music
            </text>
            <rect x="520" y="520" width="240" height="22" rx="7" fill="rgba(255,255,255,0.14)" />
            <g className="scrub" style={{ transformBox: 'fill-box' }}>
              <line x1="520" y1="412" x2="520" y2="580" stroke="#f5f5fa" strokeWidth="2.5" />
              <circle cx="520" cy="412" r="5" fill="#f5f5fa" />
            </g>
          </svg>
        </div>
      </div>
    </div>
  )
}

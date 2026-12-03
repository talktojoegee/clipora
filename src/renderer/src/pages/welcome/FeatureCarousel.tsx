import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useState, type ReactElement } from 'react'

const slides = [
  {
    id: 'cuts',
    kicker: 'Cuts',
    title: 'One video. Many pieces worth keeping.',
    body: 'Paste a link or open a file on this Mac. Clipora finds the moments and brings those cuts back, with a title, a quote, and the time they came from.',
  },
  {
    id: 'studio',
    kicker: 'Studio',
    title: 'Shape the cut before it leaves this Mac.',
    body: 'Drop pictures, video, and a song on the timeline. Trim a clip, separate its sound, and set the volume. The playhead is where the caption appears.',
  },
  {
    id: 'thumbnail',
    kicker: 'Thumbnail',
    title: 'A frame that still reads when it is small.',
    body: 'Start from an idea or a picture. Set the shape, the headline, and your name. The ones you keep land in Gallery, ready to place on the timeline.',
  },
  {
    id: 'share',
    kicker: 'Save',
    title: 'Take the finished cut with you.',
    body: 'Open the work you have done, then save the picture, the video, or the song to this Mac. A social account stays closed until it is connected.',
  },
  {
    id: 'plan',
    kicker: 'Account',
    title: 'A plan that puts credits on your name.',
    body: 'Choose Starter, Creator, or Pro. A fee is added on top of the plan price. When that payment is confirmed, the account opens with the plan’s credits.',
  },
] as const

type SlideId = (typeof slides)[number]['id']

function CutsArt(): ReactElement {
  return (
    <svg viewBox="0 0 520 220" className="h-full w-full" aria-hidden="true">
      <rect x="8" y="54" width="250" height="112" rx="16" fill="#1b120e" stroke="#ec6028" strokeOpacity="0.7" />
      {[0, 1, 2, 3, 4, 5].map((tooth) => (
        <rect key={tooth} x={24 + tooth * 38} y="64" width="18" height="8" rx="2" fill="#ec6028" fillOpacity="0.8" />
      ))}
      <polygon points="112,92 148,112 112,132" fill="#f5f5fa" />
      {[0, 1, 2].map((card) => (
        <g key={card} transform={`translate(${286 + card * 74} ${36 + card * 8})`}>
          <rect width="64" height="108" rx="12" fill={card === 1 ? '#2a160f' : '#16141c'} stroke={card === 1 ? '#ec6028' : '#ffffff'} strokeOpacity={card === 1 ? 0.9 : 0.14} />
          <text x="16" y="48" fill="#f5f5fa" fontSize="16" fontFamily="ui-sans-serif, system-ui">{`0${card + 1}`}</text>
          <text x="14" y="72" fill="#f08a54" fontSize="11" fontFamily="ui-sans-serif, system-ui">{`${card + 1}:0${card}`}</text>
        </g>
      ))}
    </svg>
  )
}

function StudioArt(): ReactElement {
  return (
    <svg viewBox="0 0 520 220" className="h-full w-full" aria-hidden="true">
      <rect x="16" y="28" width="488" height="164" rx="18" fill="#14141c" stroke="#ffffff" strokeOpacity="0.08" />
      <text x="36" y="62" fill="#9aa3b8" fontSize="11" fontFamily="ui-sans-serif, system-ui">Picture</text>
      <rect x="100" y="46" width="220" height="28" rx="8" fill="#ec6028" />
      <rect x="332" y="46" width="90" height="28" rx="8" fill="#ec6028" fillOpacity="0.45" />
      <text x="36" y="110" fill="#9aa3b8" fontSize="11" fontFamily="ui-sans-serif, system-ui">Sound</text>
      <rect x="100" y="94" width="220" height="22" rx="8" fill="#f08a54" fillOpacity="0.75" />
      <text x="36" y="154" fill="#9aa3b8" fontSize="11" fontFamily="ui-sans-serif, system-ui">Music</text>
      <rect x="250" y="138" width="150" height="22" rx="8" fill="#ffffff" fillOpacity="0.16" />
      <line x1="268" y1="36" x2="268" y2="176" stroke="#f5f5fa" strokeWidth="2" />
      <circle cx="268" cy="36" r="4" fill="#f5f5fa" />
    </svg>
  )
}

function ThumbnailArt(): ReactElement {
  return (
    <svg viewBox="0 0 520 220" className="h-full w-full" aria-hidden="true">
      <rect x="70" y="24" width="380" height="172" rx="18" fill="#1a120e" stroke="#ec6028" strokeOpacity="0.5" />
      <rect x="94" y="46" width="86" height="22" rx="11" fill="#ec6028" />
      <text x="108" y="61" fill="#ffffff" fontSize="11" fontFamily="ui-sans-serif, system-ui">NEW</text>
      <text x="94" y="112" fill="#f5f5fa" fontSize="32" fontFamily="ui-sans-serif, system-ui" fontWeight="700">3 MISTAKES</text>
      <text x="94" y="142" fill="#f08a54" fontSize="16" fontFamily="ui-sans-serif, system-ui">with Joseph Doe</text>
      <circle cx="390" cy="132" r="28" fill="#ec6028" fillOpacity="0.2" stroke="#f08a54" />
      <text x="378" y="138" fill="#f5f5fa" fontSize="16" fontFamily="ui-sans-serif, system-ui">JD</text>
    </svg>
  )
}

function SaveArt(): ReactElement {
  return (
    <svg viewBox="0 0 520 220" className="h-full w-full" aria-hidden="true">
      <rect x="78" y="36" width="200" height="148" rx="18" fill="#16161f" stroke="#ffffff" strokeOpacity="0.12" />
      <rect x="98" y="56" width="160" height="78" rx="12" fill="#ec6028" />
      <text x="98" y="160" fill="#f5f5fa" fontSize="14" fontFamily="ui-sans-serif, system-ui">Morning.png</text>
      <circle cx="360" cy="110" r="36" fill="#12301f" stroke="#b6f3cb" strokeOpacity="0.4" />
      <path d="M360 94v28M348 112l12 12 12-12" fill="none" stroke="#b6f3cb" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function PlanArt(): ReactElement {
  return (
    <svg viewBox="0 0 520 220" className="h-full w-full" aria-hidden="true">
      <rect x="48" y="58" width="120" height="120" rx="16" fill="#16161f" stroke="#ffffff" strokeOpacity="0.1" />
      <text x="78" y="112" fill="#d5dbea" fontSize="16" fontFamily="ui-sans-serif, system-ui">Starter</text>
      <text x="86" y="140" fill="#f08a54" fontSize="18" fontFamily="ui-sans-serif, system-ui">20</text>
      <rect x="200" y="36" width="120" height="142" rx="16" fill="#2a160f" stroke="#ec6028" />
      <text x="236" y="96" fill="#f5f5fa" fontSize="16" fontFamily="ui-sans-serif, system-ui">Pro</text>
      <text x="230" y="128" fill="#ec6028" fontSize="24" fontFamily="ui-sans-serif, system-ui" fontWeight="700">150</text>
      <rect x="352" y="58" width="120" height="120" rx="16" fill="#16161f" stroke="#ffffff" strokeOpacity="0.1" />
      <text x="376" y="112" fill="#d5dbea" fontSize="16" fontFamily="ui-sans-serif, system-ui">Creator</text>
      <text x="392" y="140" fill="#f08a54" fontSize="18" fontFamily="ui-sans-serif, system-ui">60</text>
    </svg>
  )
}

const art: Record<SlideId, () => ReactElement> = {
  cuts: CutsArt,
  studio: StudioArt,
  thumbnail: ThumbnailArt,
  share: SaveArt,
  plan: PlanArt,
}

export function FeatureCarousel(): ReactElement {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [reduceMotion, setReduceMotion] = useState(false)
  const slide = slides[index] ?? slides[0]
  const Art = art[slide.id]

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = (): void => setReduceMotion(media.matches)
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [])

  useEffect(() => {
    if (paused || reduceMotion) return
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % slides.length)
    }, 5600)
    return () => window.clearInterval(timer)
  }, [paused, reduceMotion, index])

  function go(next: number): void {
    setIndex((next + slides.length) % slides.length)
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label="What Clipora can do"
      className="relative overflow-hidden bg-[#100d0c] lg:h-full"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(236,96,40,0.28),transparent_36%),radial-gradient(circle_at_80%_80%,rgba(240,138,84,0.16),transparent_32%)]" />
      <div className="relative flex h-full flex-col justify-center gap-4 px-6 py-6 sm:px-10 lg:px-12 lg:py-10">
        <p className="text-sm font-semibold tracking-[0.18em] text-primary uppercase">Clipora</p>
        <div className="mx-auto h-36 w-full max-w-[520px] sm:h-44 lg:h-52">
          <Art />
        </div>
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-[#f08a54] uppercase">{slide.kicker}</p>
          <h2 className="mt-2 max-w-xl text-3xl font-semibold leading-tight text-white" aria-live="polite">{slide.title}</h2>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[#d5dbea]">{slide.body}</p>
          <div className="mt-6 flex items-center gap-3">
            <button type="button" aria-label="Previous feature" className="grid size-10 cursor-pointer place-items-center rounded-full border border-white/15 text-white transition duration-200 hover:bg-white/10" onClick={() => go(index - 1)}>
              <ChevronLeft className="size-4" />
            </button>
            <div className="flex items-center gap-2">
              {slides.map((item, itemIndex) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={item.title}
                  aria-current={itemIndex === index ? 'true' : undefined}
                  className={itemIndex === index ? 'h-2 w-7 cursor-pointer rounded-full bg-primary transition-all duration-300' : 'size-2 cursor-pointer rounded-full bg-white/30 transition-all duration-300 hover:bg-white/60'}
                  onClick={() => go(itemIndex)}
                />
              ))}
            </div>
            <button type="button" aria-label="Next feature" className="grid size-10 cursor-pointer place-items-center rounded-full border border-white/15 text-white transition duration-200 hover:bg-white/10" onClick={() => go(index + 1)}>
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

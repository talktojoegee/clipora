import { useRef, type PointerEvent, type ReactElement } from 'react'

export function SleekSlider({
  label,
  min,
  max,
  step,
  value,
  onChange,
  bare = false,
}: {
  label: string
  min: number
  max: number
  step: number
  value: number
  onChange: (value: number) => void
  bare?: boolean
}): ReactElement {
  const track = useRef<HTMLDivElement>(null)
  const span = max - min || 1
  const ratio = Math.min(1, Math.max(0, (value - min) / span))

  function valueFrom(clientX: number): number {
    const rect = track.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return value
    const next = min + ((clientX - rect.left) / rect.width) * span
    const snapped = Math.round(next / step) * step
    return Math.min(max, Math.max(min, Number(snapped.toFixed(2))))
  }

  function scrub(event: PointerEvent<HTMLDivElement>): void {
    onChange(valueFrom(event.clientX))
  }

  return (
    <label className="block">
      {bare ? null : (
        <span className="flex items-center justify-between text-[11px] tracking-wide text-[#9a9aac] uppercase">
          <span>{label}</span>
          <span className="font-medium tracking-normal text-[#e4e4ee] normal-case">{formatValue(value)}</span>
        </span>
      )}
      <div
        ref={track}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        className={bare ? 'relative h-6 cursor-pointer touch-none' : 'relative mt-2 h-6 cursor-pointer touch-none'}
        onPointerDown={(event) => {
          if (event.button !== 0) return
          scrub(event)
          try {
            event.currentTarget.setPointerCapture(event.pointerId)
          } catch {
            // The value still follows the pointer while it stays on the track.
          }
        }}
        onPointerMove={(event) => {
          if (event.buttons === 1 || event.currentTarget.hasPointerCapture(event.pointerId)) scrub(event)
        }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowRight' && event.key !== 'ArrowUp' && event.key !== 'ArrowLeft' && event.key !== 'ArrowDown') return
          event.preventDefault()
          const direction = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1 : -1
          onChange(Math.min(max, Math.max(min, Number((value + direction * step).toFixed(2)))))
        }}
      >
        <span className="absolute top-1/2 right-0 left-0 h-[3px] -translate-y-1/2 rounded-full bg-white/10" />
        <span className="absolute top-1/2 left-0 h-[3px] -translate-y-1/2 rounded-full bg-primary shadow-[0_0_12px_rgba(236,96,40,0.45)]" style={{ width: `${ratio * 100}%` }} />
        <span
          className="absolute top-1/2 size-3.5 -translate-y-1/2 rounded-full border border-white/70 bg-white shadow-[0_2px_8px_rgba(0,0,0,0.45)]"
          style={{ left: `calc(${ratio * 100}% - 7px)` }}
        />
      </div>
    </label>
  )
}

function formatValue(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

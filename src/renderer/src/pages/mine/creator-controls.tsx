import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState, type ReactElement } from 'react'
import { cn } from '@renderer/lib/utils'

export function Switch({
  on,
  label,
  hideLabel = false,
  onChange,
}: {
  on: boolean
  label: string
  hideLabel?: boolean
  onChange: (next: boolean) => void
}): ReactElement {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={hideLabel ? label : undefined} className="flex items-center justify-between gap-3 text-left" onClick={() => onChange(!on)}>
      {hideLabel ? null : <span className="text-sm text-[#f4f6fb]">{label}</span>}
      <span className={cn('relative h-6 w-11 shrink-0 rounded-full transition duration-200 ease-out', on ? 'bg-primary' : 'bg-white/15')}>
        <span className={cn('absolute top-0.5 size-5 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.35)] transition duration-200 ease-out', on ? 'left-5' : 'left-0.5')} />
      </span>
    </button>
  )
}

export function PlatformMark({ id }: { id: string }): ReactElement {
  const path = marks[id]
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      {path}
    </svg>
  )
}

const marks: Record<string, ReactElement> = {
  tiktok: (
    <path
      fill="currentColor"
      d="M14.2 3.2c.4 2.3 1.7 3.8 3.9 4.1v2.4c-1.3 0-2.6-.4-3.7-1.1v5.7a5.5 5.5 0 1 1-5.5-5.5c.3 0 .6 0 .9.1v2.6a2.9 2.9 0 1 0 2 2.7V3.2h2.4z"
    />
  ),
  instagram: (
    <>
      <rect x="3.2" y="3.2" width="17.6" height="17.6" rx="5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="17.2" cy="6.8" r="1" fill="currentColor" />
    </>
  ),
  shorts: (
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M8 2.8h8a3 3 0 0 1 3 3v12.4a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V5.8a3 3 0 0 1 3-3zm2.1 6.1v6.2L15.6 12 10.1 8.9z"
    />
  ),
  youtube: (
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M21.4 8.1a2.6 2.6 0 0 0-1.8-1.8C17.9 6 12 6 12 6s-5.9 0-7.6.3a2.6 2.6 0 0 0-1.8 1.8A27 27 0 0 0 2.2 12a27 27 0 0 0 .4 3.9 2.6 2.6 0 0 0 1.8 1.8C6.1 18 12 18 12 18s5.9 0 7.6-.3a2.6 2.6 0 0 0 1.8-1.8 27 27 0 0 0 .4-3.9 27 27 0 0 0-.4-3.9zM10.2 15.1V8.9L15.5 12l-5.3 3.1z"
    />
  ),
  facebook: <path fill="currentColor" d="M14 8.1h1.8V5.8H14c-2 0-3.3 1.3-3.3 3.3v1.3H8.8V13h1.9v6.2h2.3V13h1.8l.4-2.6h-2.2V9.3c0-.6.3-1.2 1-1.2z" />,
  linkedin: (
    <path
      fill="currentColor"
      d="M5.7 9.2H3.4V19h2.3V9.2zM4.5 4.6a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM20.6 19h-2.3v-4.6c0-1.3-.5-2.2-1.6-2.2s-1.8.9-1.8 2.2V19h-2.3V9.2h2.2v1.3c.4-.7 1.4-1.6 2.9-1.6 2.1 0 3 1.4 3 3.9V19z"
    />
  ),
}

export function DateTimeField({ value, onChange }: { value: string; onChange: (value: string) => void }): ReactElement {
  const parsed = useMemo(() => readStamp(value), [value])
  const [open, setOpen] = useState(false)
  const [cursor, setCursor] = useState(() => parsed ?? startOfDay(new Date()))
  const [hour, setHour] = useState(() => toClock(parsed?.getHours() ?? 9).hour)
  const [minute, setMinute] = useState(() => parsed?.getMinutes() ?? 0)
  const [pm, setPm] = useState(() => (parsed?.getHours() ?? 9) >= 12)
  const today = startOfDay(new Date())
  const cells = useMemo(() => buildMonth(cursor), [cursor])

  function commit(day: Date, nextHour = hour, nextMinute = minute, nextPm = pm): void {
    const stamp = new Date(day)
    stamp.setHours(to24(nextHour, nextPm), nextMinute, 0, 0)
    onChange(stampValue(stamp))
    setCursor(startOfDay(day))
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        className="flex h-11 w-full items-center justify-between rounded-xl border border-white/10 bg-[#0c1220] px-3 text-left text-sm text-white transition duration-200 hover:border-white/20"
        onClick={() => setOpen((current) => !current)}
      >
        <span>{parsed ? formatChoice(parsed) : 'Choose a date and time'}</span>
        <ChevronRight className={cn('size-4 text-[#9aa3b8] transition', open && 'rotate-90')} />
      </button>
      {open ? (
        <>
          <button type="button" aria-label="Close the calendar" className="fixed inset-0 z-20 cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute z-30 mt-2 w-[320px] rounded-2xl border border-white/10 bg-[#161d2e] p-3 shadow-[0_18px_50px_rgba(0,0,0,0.45)]">
            <div className="flex items-center justify-between">
              <button type="button" aria-label="Previous month" className="grid size-8 place-items-center rounded-full text-[#d5dbea] hover:bg-white/6" onClick={() => setCursor(shiftMonth(cursor, -1))}>
                <ChevronLeft className="size-4" />
              </button>
              <p className="text-sm font-medium">{cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</p>
              <button type="button" aria-label="Next month" className="grid size-8 place-items-center rounded-full text-[#d5dbea] hover:bg-white/6" onClick={() => setCursor(shiftMonth(cursor, 1))}>
                <ChevronRight className="size-4" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] text-[#8b93a7]">
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => (
                <span key={`${day}-${index}`}>{day}</span>
              ))}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1">
              {cells.map((day) => {
                const key = stampValue(day).slice(0, 10)
                const inMonth = day.getMonth() === cursor.getMonth()
                const past = startOfDay(day).getTime() < today.getTime()
                const selected = parsed != null && startOfDay(parsed).getTime() === startOfDay(day).getTime()
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={past}
                    aria-pressed={selected}
                    className={cn(
                      'grid h-9 place-items-center rounded-full text-sm transition duration-200',
                      inMonth ? 'text-[#f4f6fb]' : 'text-[#6d7588]',
                      past && 'cursor-default opacity-30',
                      selected && 'bg-primary/15 text-white shadow-[0_0_0_1px_rgba(236,96,40,0.45)]',
                      !past && !selected && 'hover:bg-white/6',
                    )}
                    onClick={() => commit(day)}
                  >
                    {day.getDate()}
                  </button>
                )
              })}
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/8 pt-3">
              <div className="flex items-center gap-1">
                <Stepper
                  label="Hour"
                  value={hour}
                  display={String(hour)}
                  onChange={(next) => {
                    setHour(next)
                    if (parsed) commit(parsed, next, minute, pm)
                  }}
                  min={1}
                  max={12}
                />
                <span className="text-[#8b93a7]">:</span>
                <Stepper
                  label="Minute"
                  value={minute}
                  display={String(minute).padStart(2, '0')}
                  onChange={(next) => {
                    setMinute(next)
                    if (parsed) commit(parsed, hour, next, pm)
                  }}
                  min={0}
                  max={59}
                />
              </div>
              <button
                type="button"
                aria-pressed={pm}
                className={cn('h-8 rounded-full px-3 text-xs transition duration-200', pm ? 'bg-primary/15 text-white shadow-[0_0_0_1px_rgba(236,96,40,0.45)]' : 'bg-white/8 text-[#d5dbea]')}
                onClick={() => {
                  const next = !pm
                  setPm(next)
                  if (parsed) commit(parsed, hour, minute, next)
                }}
              >
                {pm ? 'PM' : 'AM'}
              </button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}

function Stepper({
  label,
  value,
  display,
  min,
  max,
  onChange,
}: {
  label: string
  value: number
  display: string
  min: number
  max: number
  onChange: (value: number) => void
}): ReactElement {
  function step(direction: number): void {
    const span = max - min + 1
    onChange((((value - min + direction) % span) + span) % span + min)
  }

  return (
    <span className="inline-flex items-center rounded-full bg-white/6">
      <button type="button" aria-label={`Lower ${label}`} className="grid size-7 place-items-center text-[#d5dbea]" onClick={() => step(-1)}>
        –
      </button>
      <span className="w-6 text-center text-sm tabular-nums">{display}</span>
      <button type="button" aria-label={`Raise ${label}`} className="grid size-7 place-items-center text-[#d5dbea]" onClick={() => step(1)}>
        +
      </button>
    </span>
  )
}

function buildMonth(cursor: Date): Date[] {
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1)
  const start = new Date(first)
  start.setDate(1 - first.getDay())
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start)
    day.setDate(start.getDate() + index)
    return day
  })
}

function shiftMonth(cursor: Date, amount: number): Date {
  return new Date(cursor.getFullYear(), cursor.getMonth() + amount, 1)
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function toClock(hour24: number): { hour: number; pm: boolean } {
  return { hour: hour24 % 12 || 12, pm: hour24 >= 12 }
}

function to24(hour: number, pm: boolean): number {
  if (hour === 12) return pm ? 12 : 0
  return pm ? hour + 12 : hour
}

function stampValue(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}T${hour}:${minute}`
}

function readStamp(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value)
  if (!match) return null
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]), 0, 0)
  return Number.isNaN(date.getTime()) ? null : date
}

function formatChoice(date: Date): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

export type QuickSlot = 'now' | 'hour' | 'today' | 'tomorrow' | 'week'

const HOUR = 60 * 60 * 1000

export function resolveQuick(slot: QuickSlot, now: number): { at: number; shifted: boolean } {
  if (slot === 'now') return { at: now, shifted: false }
  if (slot === 'hour') return { at: now + HOUR, shifted: false }
  if (slot === 'today') {
    const at = wall(now, 0, 19)
    if (at > now) return { at, shifted: false }
    return { at: wall(now, 1, 19), shifted: true }
  }
  if (slot === 'tomorrow') return { at: wall(now, 1, 9), shifted: false }
  return { at: nextMonday(now, 9), shifted: false }
}

export function stagger(start: number, count: number, gapMs = 15 * 60 * 1000): number[] {
  return Array.from({ length: Math.max(0, count) }, (_, index) => start + index * gapMs)
}

function wall(now: number, dayOffset: number, hour: number): number {
  const date = new Date(now)
  date.setDate(date.getDate() + dayOffset)
  date.setHours(hour, 0, 0, 0)
  return date.getTime()
}

function nextMonday(now: number, hour: number): number {
  const date = new Date(now)
  const delta = (1 - date.getDay() + 7) % 7 || 7
  date.setDate(date.getDate() + delta)
  date.setHours(hour, 0, 0, 0)
  return date.getTime()
}

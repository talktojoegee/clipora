import { Wifi, WifiOff } from 'lucide-react'
import { useEffect, useState, type ReactElement, type TransitionEvent } from 'react'
import { nextConnectionPhase, type ConnectionPhase } from '@renderer/data/connection-notice'
import { isWebSurface } from '@renderer/lib/platform'
import { cn } from '@renderer/lib/utils'

const ONLINE_HOLD_MS = 2400

export function ConnectionBanner(): ReactElement | null {
  const [phase, setPhase] = useState<ConnectionPhase>(() => (navigator.onLine ? 'idle' : 'offline'))
  const [generation, setGeneration] = useState(0)
  const [open, setOpen] = useState(() => !navigator.onLine)

  useEffect(() => {
    const markOffline = (): void => setPhase('offline')
    const markOnline = (): void => {
      setPhase((current) => nextConnectionPhase(current, 'online'))
      setGeneration((current) => current + 1)
    }
    window.addEventListener('offline', markOffline)
    window.addEventListener('online', markOnline)
    return () => {
      window.removeEventListener('offline', markOffline)
      window.removeEventListener('online', markOnline)
    }
  }, [])

  useEffect(() => {
    if (phase === 'online') {
      const timer = window.setTimeout(() => setPhase((current) => nextConnectionPhase(current, 'dismiss')), ONLINE_HOLD_MS)
      return () => window.clearTimeout(timer)
    }
    if (phase !== 'leaving') return
    const timer = window.setTimeout(() => setPhase((current) => nextConnectionPhase(current, 'gone')), 400)
    return () => window.clearTimeout(timer)
  }, [generation, phase])

  useEffect(() => {
    if (phase === 'idle') return
    if (phase === 'leaving') {
      setOpen(false)
      return
    }
    const frame = window.requestAnimationFrame(() => setOpen(true))
    return () => window.cancelAnimationFrame(frame)
  }, [phase])

  if (phase === 'idle') return null

  const online = phase === 'online' || phase === 'leaving'
  const finish = (event: TransitionEvent<HTMLDivElement>): void => {
    if (event.target !== event.currentTarget || event.propertyName !== 'grid-template-rows') return
    setPhase((current) => (current === 'leaving' ? nextConnectionPhase(current, 'gone') : current))
  }

  return (
    <div className={cn('grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')} onTransitionEnd={finish}>
      <div className="overflow-hidden">
        <div
          role="status"
          aria-live="polite"
          className={cn(
            'flex items-center justify-center gap-2 px-4 py-2 text-xs',
            online ? 'bg-[#12301f] text-[#b6f3cb]' : 'bg-[#3a2412] text-[#ffd7a8]',
          )}
        >
          {online ? <Wifi className="size-3.5 shrink-0" /> : <WifiOff className="size-3.5 shrink-0" />}
          <span>
            {online
              ? "You're back online."
              : isWebSurface()
                ? "You're offline. Cuts need a connection."
                : "You're offline. This Mac keeps your work."}
          </span>
        </div>
      </div>
    </div>
  )
}

import { ChevronLeft, House } from 'lucide-react'
import type { ReactElement } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { cn } from '@renderer/lib/utils'
import { tabLabel, useTabHistory } from '@renderer/stores/tab-history'

export function TabBack({ onLeave, className }: { onLeave?: () => void; className?: string }): ReactElement {
  const navigate = useNavigate()
  const pathname = useLocation().pathname
  const previous = useTabHistory((state) => state.stack.at(-2) ?? null)
  const atHome = pathname === '/'

  return (
    <div className={cn('no-drag flex items-center gap-1', className)}>
      <button
        type="button"
        disabled={previous == null}
        aria-label={previous ? `Back to ${tabLabel(previous)}` : 'Back'}
        className="flex h-8 items-center gap-1 rounded-full border border-white/10 px-2.5 text-xs text-[#d5dbea] enabled:hover:bg-white/6 disabled:cursor-default disabled:opacity-40"
        onClick={() => {
          onLeave?.()
          const target = useTabHistory.getState().pop()
          if (target) navigate(target)
        }}
      >
        <ChevronLeft className="size-3.5" />
        {previous ? tabLabel(previous) : 'Back'}
      </button>
      {atHome ? null : (
        <button
          type="button"
          aria-label="Home"
          className="flex h-8 items-center gap-1 rounded-full border border-white/10 px-2.5 text-xs text-[#d5dbea] hover:bg-white/6"
          onClick={() => {
            onLeave?.()
            navigate('/')
          }}
        >
          <House className="size-3.5" />
          Home
        </button>
      )}
    </div>
  )
}

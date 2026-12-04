import { X } from 'lucide-react'
import type { ReactElement } from 'react'
import { useToastStore } from '@renderer/stores/toast-store'

export function AppToasts(): ReactElement | null {
  const toasts = useToastStore((state) => state.toasts)
  const dismiss = useToastStore((state) => state.dismiss)
  if (toasts.length === 0) return null

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[80] flex w-[min(100%-2rem,22rem)] flex-col gap-2">
      {toasts.map((toast) => (
        <article
          key={toast.id}
          className="pointer-events-auto overflow-hidden rounded-xl border border-white/10 bg-[#12151c] shadow-[0_18px_50px_rgba(0,0,0,0.45)]"
          role="status"
        >
          <header className="flex items-center gap-2 border-b border-white/6 px-3 py-2">
            <span className="grid size-5 place-items-center rounded-md bg-primary text-[10px] font-black text-white">C</span>
            <span className="flex-1 text-xs font-medium text-[#f4f6fb]">Clipora</span>
            <button
              type="button"
              className="grid size-6 place-items-center rounded-md text-[#9aa3b8] hover:bg-white/6 hover:text-white"
              aria-label="Dismiss"
              onClick={() => dismiss(toast.id)}
            >
              <X className="size-3.5" />
            </button>
          </header>
          <div className="flex gap-3 px-3 py-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/15 text-sm font-black text-primary">C</span>
            <div className="min-w-0 pt-0.5">
              <p className="text-sm font-semibold text-white">{toast.title}</p>
              <p className="mt-1 text-xs leading-5 text-[#b7becc]">{toast.body}</p>
            </div>
          </div>
        </article>
      ))}
    </div>
  )
}

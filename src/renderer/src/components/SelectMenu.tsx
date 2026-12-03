import { ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { useCloseOnOutside } from '@renderer/components/use-close-on-outside'
import { cn } from '@renderer/lib/utils'

interface Choice {
  value: string
  label: string
}

export function SelectMenu({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string
  value: string
  options: Array<string | Choice>
  onChange: (value: string) => void
  className?: string
}): ReactElement {
  const [open, setOpen] = useState(false)
  const root = useCloseOnOutside(open, () => setOpen(false))
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [box, setBox] = useState<{ top: number; left: number; width: number; up: boolean } | null>(null)
  const items = options.map((option) => (typeof option === 'string' ? { value: option, label: option } : option))
  const current = items.find((item) => item.value === value) ?? items[0]

  useEffect(() => {
    if (!open) return
    function place(): void {
      const rect = buttonRef.current?.getBoundingClientRect()
      if (!rect) return
      const width = Math.max(rect.width, 160)
      const spaceBelow = window.innerHeight - rect.bottom
      const up = spaceBelow < 220 && rect.top > spaceBelow
      const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - width - 8))
      setBox({ top: up ? rect.top - 4 : rect.bottom + 4, left, width, up })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open])

  return (
    <div ref={root} className={cn('relative', className?.includes('w-full') ? 'w-full' : 'inline-block')}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn('select-field inline-flex items-center justify-between gap-2 text-left', className)}
        onClick={() => setOpen((currentOpen) => !currentOpen)}
      >
        <span className="truncate">{current?.label ?? value}</span>
        <ChevronDown className="size-4 shrink-0 text-[#8b93a7]" />
      </button>
      {open && box ? (
        <ul
          role="listbox"
          className="fixed z-50 max-h-56 overflow-auto rounded-xl border border-white/10 bg-[#16161f] py-1 shadow-[0_16px_40px_rgba(0,0,0,0.45)]"
          style={box.up ? { left: box.left, width: box.width, bottom: window.innerHeight - box.top } : { left: box.left, width: box.width, top: box.top }}
        >
          {items.map((item) => (
            <li key={item.value}>
              <button
                type="button"
                role="option"
                aria-selected={item.value === value}
                className={cn('w-full px-3 py-2 text-left text-xs hover:bg-white/8', item.value === value ? 'bg-primary/15 text-white' : 'text-[#d5dbea]')}
                onClick={() => {
                  onChange(item.value)
                  setOpen(false)
                }}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

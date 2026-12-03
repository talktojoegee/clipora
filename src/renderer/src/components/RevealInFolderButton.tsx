import { FolderOpen } from 'lucide-react'
import { useEffect, useState, type ReactElement } from 'react'
import { cn } from '@renderer/lib/utils'
import { folderRevealLabel, revealInFolder } from '@renderer/services/reveal-in-folder'
import type { DesktopPlatform } from '@shared/types/desktop'

export function RevealInFolderButton({
  path,
  className,
  compact = false,
}: {
  path: string
  className?: string
  compact?: boolean
}): ReactElement | null {
  const [platform, setPlatform] = useState<DesktopPlatform | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const desktop = window.clipora
    if (!desktop?.app.getInfo) return
    void desktop.app.getInfo().then((result) => {
      if (result.ok) setPlatform(result.data.platform)
    })
  }, [])

  if (!window.clipora?.app.revealInFolder || !path.trim()) return null

  const label = folderRevealLabel(platform)

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <button
        type="button"
        disabled={busy}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/6 font-medium text-white transition enabled:hover:bg-white/10 disabled:opacity-50',
          compact ? 'h-8 px-3 text-xs' : 'h-9 px-3.5 text-sm',
        )}
        onClick={() => {
          setBusy(true)
          setError(null)
          void revealInFolder(path)
            .catch((cause: unknown) => {
              setError(cause instanceof Error ? cause.message : 'That folder could not be opened.')
            })
            .finally(() => setBusy(false))
        }}
      >
        <FolderOpen className={compact ? 'size-3.5' : 'size-4'} />
        {busy ? 'Opening…' : label}
      </button>
      {error ? <p className="text-[11px] leading-4 text-[#ffb4a8]">{error}</p> : null}
    </div>
  )
}

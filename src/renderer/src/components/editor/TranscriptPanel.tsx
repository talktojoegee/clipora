import { AudioLines, Eye, MoreHorizontal, Search, X } from 'lucide-react'
import { useMemo, useState, type ReactElement } from 'react'
import { useCloseOnOutside } from '@renderer/components/use-close-on-outside'
import { SPEAKERS, segmentAt, type TranscriptSegment } from '@renderer/data/sample-project'
import { cn } from '@renderer/lib/utils'
import { useEditorStore } from '@renderer/stores/editor-store'

export function TranscriptPanel(): ReactElement {
  const segments = useEditorStore((state) => state.segments)
  const selectedId = useEditorStore((state) => state.selectedId)
  const currentTimeMs = useEditorStore((state) => state.currentTimeMs)
  const query = useEditorStore((state) => state.query)
  const setQuery = useEditorStore((state) => state.setQuery)
  const showSpeakers = useEditorStore((state) => state.showSpeakers)
  const setShowSpeakers = useEditorStore((state) => state.setShowSpeakers)
  const selectSegment = useEditorStore((state) => state.selectSegment)
  const mutedSpeakers = useEditorStore((state) => state.mutedSpeakers)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRoot = useCloseOnOutside(menuOpen, () => setMenuOpen(false))
  const [copyNote, setCopyNote] = useState<string | null>(null)

  const active = segmentAt(segments, currentTimeMs)
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return segments
    return segments.filter((segment) => {
      const spoken = segment.text.trim() || (segment.kind === 'heading' ? 'empty text' : segment.kind === 'speech' ? 'empty caption' : '')
      return [spoken, segment.speaker, segment.timeLabel, segment.kind].some((part) => part?.toLowerCase().includes(needle))
    })
  }, [query, segments])

  return (
    <aside className="flex w-[300px] shrink-0 flex-col border-r border-white/6 bg-[#0b0b10]">
      <div className="px-3 pt-3 pb-2">
        <div className="liquid-field flex h-11 items-center rounded-2xl bg-white/[0.03] pr-1 pl-3 text-[#b7b7c6]">
          <Search className="size-4 shrink-0 text-[#9a9aac]" />
          <input
            value={query}
            aria-label="Search"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search lines"
            className="h-full min-w-0 flex-1 bg-transparent px-2 text-[13px] text-white placeholder:text-[#7c7c8c]"
          />
          {query ? (
            <button type="button" aria-label="Clear search" className="grid size-7 place-items-center rounded-full text-[#c8c8d4] transition hover:bg-white/8 hover:text-white" onClick={() => setQuery('')}>
              <X className="size-3.5" />
            </button>
          ) : null}
          <button
            type="button"
            aria-pressed={showSpeakers}
            aria-label={showSpeakers ? 'Hide speaker names' : 'Show speaker names'}
            className={cn('grid size-8 place-items-center rounded-full transition duration-200 hover:bg-white/8 hover:text-white', showSpeakers ? 'text-white' : 'text-[#7c7c8c]')}
            onClick={() => setShowSpeakers(!showSpeakers)}
          >
            <Eye className="size-4" />
          </button>
          <div ref={menuRoot} className="relative">
          <button type="button" aria-label="Transcript actions" className="grid size-8 place-items-center rounded-full text-[#c8c8d4] transition duration-200 hover:bg-white/8 hover:text-white" onClick={() => setMenuOpen((open) => !open)}>
            <MoreHorizontal className="size-4" />
          </button>
          {menuOpen ? (
            <button
              type="button"
              className="absolute top-8 right-0 z-10 w-40 rounded-lg border border-white/10 bg-[#16161e] px-3 py-2 text-left text-xs hover:bg-white/6"
              onClick={() => {
                const text = segments.map((segment) => segment.text).join('\n')
                void navigator.clipboard.writeText(text).then(
                  () => setCopyNote('Transcript copied.'),
                  () => setCopyNote('Clipboard is unavailable.'),
                )
                setMenuOpen(false)
              }}
            >
              Copy transcript
            </button>
          ) : null}
          </div>
        </div>
      </div>
      {copyNote ? <p className="px-4 pb-1 text-[11px] text-[#c4b5fd]">{copyNote}</p> : null}
      <div className="min-h-0 flex-1 overflow-auto px-2 pb-3">
        {visible.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-[#a3a3b5]">{query.trim() ? 'No lines match that search.' : 'No captions or text yet.'}</p>
        ) : null}
        <ul>
          {visible.map((segment) => (
            <li key={segment.id}>
              <TranscriptRow
                segment={segment}
                selected={segment.id === selectedId}
                active={segment.id === active?.id}
                showSpeakers={showSpeakers}
                muted={segment.speaker ? mutedSpeakers.includes(segment.speaker) : false}
                onSelect={() => selectSegment(segment.id, true)}
              />
            </li>
          ))}
        </ul>
      </div>
    </aside>
  )
}

function TranscriptRow({
  segment,
  selected,
  active,
  showSpeakers,
  muted,
  onSelect,
}: {
  segment: TranscriptSegment
  selected: boolean
  active: boolean
  showSpeakers: boolean
  muted: boolean
  onSelect: () => void
}): ReactElement {
  const speakerColor = segment.speaker ? SPEAKERS[segment.speaker as keyof typeof SPEAKERS] : undefined

  return (
    <button
      id={`segment-${segment.id}`}
      type="button"
      onClick={onSelect}
      className={cn(
        'flex w-full gap-3 rounded-2xl px-2.5 py-2.5 text-left transition duration-200 ease-out hover:bg-white/[0.045]',
        selected && 'bg-primary/12 shadow-[0_0_0_1px_rgba(236,96,40,0.35)]',
        !selected && active && 'bg-white/[0.05]',
        muted && 'opacity-40',
      )}
    >
      <span className="w-10 shrink-0 pt-0.5 text-[11px] text-[#8d8d9c]">{segment.timeLabel}</span>
      <span className="min-w-0 flex-1">
        {segment.kind === 'audio' ? (
          <span className="flex items-center gap-2 text-[13px]">
            <span className="grid size-6 place-items-center rounded-md bg-[#1c1c26] text-[#c4b5fd]">
              <AudioLines className="size-3.5" />
            </span>
            <span className="truncate">{segment.text}</span>
          </span>
        ) : (
          <>
            {segment.kind === 'heading' ? <span className="block text-[11px] tracking-wide text-[#9a9aac] uppercase">Text</span> : null}
            {showSpeakers && segment.speaker ? (
              <span className="block text-[13px] font-medium" style={{ color: speakerColor }}>
                {segment.speaker}
              </span>
            ) : null}
            <span className={cn('block text-[13px] leading-5 text-[#d7d7e2]', (segment.kind === 'gap' || segment.text === '') && 'text-[#8d8d9c]')}>
              {segment.text || (segment.kind === 'heading' ? 'Empty text' : 'Empty caption')}
            </span>
          </>
        )}
      </span>
    </button>
  )
}

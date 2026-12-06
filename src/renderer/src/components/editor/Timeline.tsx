import { Crop, Eye, EyeOff, HelpCircle, Pause, Play, Plus, Scissors, Trash2, Volume2, VolumeX, ZoomIn, ZoomOut } from 'lucide-react'
import { useEffect, useRef, useState, type DragEvent, type MouseEvent, type PointerEvent, type ReactElement, type ReactNode } from 'react'
import { acceptsMaterialDrag, draggedMaterialId, endMaterialDrag, materialIdFromDrop } from '@renderer/data/materials'
import { moveOverlayTiming, trimOverlayTiming } from '@renderer/data/overlay-timing'
import { TIMELINE_WINDOW_MS, type TranscriptSegment } from '@renderer/data/sample-project'
import { clipAt, groupAt, IMAGE_HOLD_MS, migrateImageClips, moveGroup, resolveInsertStart, sequenceEnd, trimGroup, type EditClip, type MediaTrack } from '@renderer/data/timeline-edits'
import { clamp, formatClock } from '@renderer/lib/time'
import { cn } from '@renderer/lib/utils'
import { SleekSlider } from '@renderer/components/editor/SleekSlider'
import { useCloseOnOutside } from '@renderer/components/use-close-on-outside'
import { materialAccept, materialsFromDialog, materialsFromFiles, storeMaterials } from '@renderer/services/import-materials'
import { holdPreviewClock, pausePreview, playPreview, seekPreview } from '@renderer/services/preview-playback'
import { useEditorStore } from '@renderer/stores/editor-store'

const MIN_ZOOM = 1
const MAX_ZOOM = 16
/** Empty time after the last clip/line so the right trim handle is never flush with the edge. */
const TIMELINE_TAIL_MIN_MS = 4_000
const TIMELINE_TAIL_RATIO = 0.14

function timelineContentMs(clips: EditClip[], segments: TranscriptSegment[], timelineLengthMs: number): number {
  const mediaEnd = sequenceEnd(clips)
  const overlayEnd = segments.reduce((end, segment) => Math.max(end, segment.endMs), 0)
  return Math.max(timelineLengthMs, mediaEnd, overlayEnd, 1)
}

function timelineWindowMs(contentMs: number): number {
  return contentMs + Math.max(TIMELINE_TAIL_MIN_MS, Math.round(contentMs * TIMELINE_TAIL_RATIO))
}

export function Timeline(): ReactElement {
  const currentTimeMs = useEditorStore((state) => state.currentTimeMs)
  const playing = useEditorStore((state) => state.playing)
  const zoom = useEditorStore((state) => state.zoom)
  const togglePlay = useEditorStore((state) => state.togglePlay)
  const seek = useEditorStore((state) => state.seek)
  const setZoom = useEditorStore((state) => state.setZoom)
  const deleteSelected = useEditorStore((state) => state.deleteSelected)
  const splitSelected = useEditorStore((state) => state.splitSelected)
  const cutBeforePlayhead = useEditorStore((state) => state.cutBeforePlayhead)
  const clips = useEditorStore((state) => state.clips)
  const segments = useEditorStore((state) => state.segments)
  const mediaReady = useEditorStore((state) => state.mediaReady)
  const timelineLengthMs = useEditorStore((state) => state.timelineLengthMs)
  const selectedGroupId = useEditorStore((state) => state.selectedGroupId)
  const selectGroup = useEditorStore((state) => state.selectGroup)
  const [helpOpen, setHelpOpen] = useState(false)
  const helpRoot = useCloseOnOutside(helpOpen, () => setHelpOpen(false))
  const [adding, setAdding] = useState(false)
  const [dropMs, setDropMs] = useState<number | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const zoomRoot = useRef<HTMLDivElement>(null)
  const scrubOrigin = useRef<number | null>(null)
  const [scrubbing, setScrubbing] = useState(false)
  const positioned = mediaReady && clips.length > 0

  useEffect(() => {
    const clear = () => setDropMs(null)
    window.addEventListener('dragend', clear)
    window.addEventListener('drop', clear)
    return () => {
      window.removeEventListener('dragend', clear)
      window.removeEventListener('drop', clear)
    }
  }, [])

  useEffect(() => {
    const node = zoomRoot.current
    if (!node) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const current = useEditorStore.getState().zoom
      const next = current * (event.deltaY > 0 ? 1 / 1.25 : 1.25)
      useEditorStore.getState().setZoom(next)
    }
    node.addEventListener('wheel', onWheel, { passive: false })
    return () => node.removeEventListener('wheel', onWheel)
  }, [])

  const programMs = sequenceEnd(clips)
  const contentMs = mediaReady ? timelineContentMs(clips, segments, timelineLengthMs) : TIMELINE_WINDOW_MS
  const windowMs = mediaReady ? timelineWindowMs(contentMs) : TIMELINE_WINDOW_MS
  const span = windowMs / zoom
  const liveView = clamp(currentTimeMs - span / 2, 0, Math.max(0, windowMs - span))
  const viewStart = scrubbing && scrubOrigin.current != null ? scrubOrigin.current : liveView
  const playhead = ((currentTimeMs - viewStart) / span) * 100

  function timeFromPointer(event: PointerEvent<HTMLDivElement>): number {
    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = clamp((event.clientX - rect.left) / rect.width, 0, 1)
    const origin = scrubOrigin.current ?? viewStart
    return origin + ratio * span
  }

  function laneFromPointer(event: PointerEvent<HTMLDivElement>): MediaTrack {
    const rect = event.currentTarget.getBoundingClientRect()
    const y = event.clientY - rect.top
    // ruler 24 + video 64 + image 48 + audio 48 + music 48
    if (y < 88) return 'video'
    if (y < 136) return 'image'
    if (y < 184) return 'audio'
    if (y < 232) return 'music'
    return 'video'
  }

  function scrubMedia(event: PointerEvent<HTMLDivElement>): void {
    if (scrubOrigin.current == null) {
      scrubOrigin.current = liveView
      holdPreviewClock(true)
      if (useEditorStore.getState().playing) {
        pausePreview()
        useEditorStore.getState().pause()
      }
      setScrubbing(true)
    }
    const time = timeFromPointer(event)
    const groupId = groupAt(clips, time, laneFromPointer(event))
    if (groupId) selectGroup(groupId)
    seek(time)
  }

  function endScrub(): void {
    if (scrubOrigin.current == null) return
    scrubOrigin.current = null
    holdPreviewClock(false)
    seekPreview(useEditorStore.getState().currentTimeMs)
    setScrubbing(false)
  }

  function timeFromClient(clientX: number, element: HTMLDivElement): number {
    const rect = element.getBoundingClientRect()
    if (rect.width === 0) return viewStart
    return viewStart + clamp((clientX - rect.left) / rect.width, 0, 1) * span
  }

  function dragOver(event: DragEvent<HTMLDivElement>): void {
    if (!acceptsMaterialDrag(event.dataTransfer)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    setDropMs(positioned ? timeFromClient(event.clientX, event.currentTarget) : 0)
  }

  function dragLeave(event: DragEvent<HTMLDivElement>): void {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    setDropMs(null)
  }

  function dropOnTimeline(event: DragEvent<HTMLDivElement>): void {
    if (!acceptsMaterialDrag(event.dataTransfer)) return
    event.preventDefault()
    const requested = positioned ? timeFromClient(event.clientX, event.currentTarget) : 0
    const materialId = materialIdFromDrop(event.dataTransfer)
    endMaterialDrag()
    setDropMs(null)
    if (materialId) {
      useEditorStore.getState().placeMaterials([materialId], requested)
      setNote(null)
      return
    }
    const files = [...event.dataTransfer.files]
    if (files.length === 0) return
    void materialsFromFiles(files)
      .then((result) => {
        const stored = storeMaterials(result)
        useEditorStore.getState().placeMaterials(
          result.materials.map((item) => item.id),
          requested,
        )
        setNote(stored ? `Placed ${stored}` : null)
      })
      .catch((cause: unknown) => {
        setNote(cause instanceof Error ? cause.message : 'That file could not be placed.')
      })
  }

  const dropProps = {
    onDragOver: dragOver,
    onDragLeave: dragLeave,
    onDrop: dropOnTimeline,
  }

  return (
    <footer className="border-t border-white/8 bg-[#07070b]">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center px-3 py-1.5">
        <div className="flex items-center gap-0.5">
          <IconButton label="Split at playhead" onClick={splitSelected}>
            <Scissors className="size-4" />
          </IconButton>
          <IconButton label="Delete selected line" onClick={deleteSelected}>
            <Trash2 className="size-4" />
          </IconButton>
          <IconButton label="Trim everything before the playhead" onClick={cutBeforePlayhead}>
            <Crop className="size-4" />
          </IconButton>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="grid size-8 place-items-center rounded-full bg-white text-black"
            aria-label={playing ? 'Pause' : 'Play'}
            onClick={() => {
              if (playing) {
                pausePreview()
                togglePlay()
              } else {
                holdPreviewClock(false)
                // Align media first, then start the store clock so scrub seeks cannot leave Play stuck.
                playPreview()
                togglePlay()
              }
            }}
          >
            {playing ? <Pause className="size-4" /> : <Play className="ml-0.5 size-4 fill-black" />}
          </button>
          <p className="text-[13px] text-[#f2f2f7] tabular-nums">
            {formatClock(currentTimeMs)} <span className="text-[#8e8e9a]">/ {formatClock(mediaReady ? programMs : 0)}</span>
          </p>
        </div>
        <div className="flex items-center justify-end gap-1">
          <IconButton label="Zoom out" onClick={() => setZoom(zoom / 1.6)}>
            <ZoomOut className={cn('size-4', zoom <= MIN_ZOOM && 'opacity-30')} />
          </IconButton>
          <div className="w-36">
            <SleekSlider bare label="Timeline zoom" min={MIN_ZOOM} max={MAX_ZOOM} step={0.5} value={zoom} onChange={setZoom} />
          </div>
          <IconButton label="Zoom in" onClick={() => setZoom(zoom * 1.6)}>
            <ZoomIn className={cn('size-4', zoom >= MAX_ZOOM && 'opacity-30')} />
          </IconButton>
          <div ref={helpRoot} className="relative">
            <IconButton label="Keyboard shortcuts" onClick={() => setHelpOpen((open) => !open)}>
              <HelpCircle className="size-4" />
            </IconButton>
            {helpOpen ? (
              <div className="absolute right-0 bottom-10 w-64 rounded-xl border border-white/10 bg-[#16161e] p-3 text-xs leading-5 text-[#d5d5e2] shadow-2xl">
                <p>Space plays and pauses</p>
                <p>Scissors splits picture and sound at the playhead</p>
                <p>Trash removes the section under the playhead and closes the gap</p>
                <p>Crop removes everything in that clip before the playhead</p>
                <p>Drag a clip to reposition it. White edges trim the start or the end</p>
                <p>Drag text or caption chips to move them. White edges extend or shorten them</p>
                <p>Text and captions can overlap at the same time</p>
                <p>Use + or Uploads to add a video, image, or MP3. Images land on the image lane over the picture</p>
                <p>Select a song on the music lane, then drag its volume</p>
                <p>The eye hides a lane. The speaker mutes it</p>
                <p>Zoom in and zoom out scale the timeline around the playhead</p>
                <p>⌘Z undoes the last edit</p>
                <p>⇧⌘Z redoes it</p>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {note ? <p className="px-3 pb-1 text-xs text-[#c4b5fd]">{note}</p> : null}
      <MusicVolume />
      <div ref={zoomRoot} className="flex items-end gap-2 px-3 pb-3">
        <div className="relative min-w-0 flex-1">
          <MediaLanes
            clips={clips}
            selectedGroupId={selectedGroupId}
            viewStart={viewStart}
            span={span}
            contentMs={contentMs}
            playhead={playhead}
            dropMs={dropMs}
            onSeek={scrubMedia}
            onSeekEnd={endScrub}
            dropProps={dropProps}
          />
        </div>
        <input
          ref={fileRef}
          type="file"
          accept={materialAccept}
          multiple
          className="hidden"
          onChange={(event) => {
            const files = event.target.files ? [...event.target.files] : []
            event.target.value = ''
            if (files.length === 0) return
            setAdding(true)
            void materialsFromFiles(files)
              .then((result) => {
                const stored = storeMaterials(result)
                const ids = result.materials.map((item) => item.id)
                if (ids.length > 0) useEditorStore.getState().placeMaterials(ids, useEditorStore.getState().currentTimeMs)
                setNote(stored ? `Placed ${stored} on the timeline.` : null)
              })
              .catch((cause: unknown) => setNote(cause instanceof Error ? cause.message : 'The file could not be imported.'))
              .finally(() => setAdding(false))
          }}
        />
        <button
          type="button"
          aria-label="Add a video, image, or MP3 to the timeline"
          className="grid size-10 place-items-center rounded-lg bg-[#1a1a22] text-white hover:bg-[#26262f] disabled:opacity-40"
          disabled={adding}
          onClick={() => {
            useEditorStore.setState({ activeTool: 'uploads' })
            if (!window.clipora) {
              fileRef.current?.click()
              return
            }
            setAdding(true)
            void materialsFromDialog()
              .then((result) => {
                if (!result) return
                const stored = storeMaterials(result)
                const ids = result.materials.map((item) => item.id)
                if (ids.length > 0) useEditorStore.getState().placeMaterials(ids, useEditorStore.getState().currentTimeMs)
                setNote(stored ? `Placed ${stored} on the timeline.` : null)
              })
              .catch((cause: unknown) => setNote(cause instanceof Error ? cause.message : 'The file could not be imported.'))
              .finally(() => setAdding(false))
          }}
        >
          <Plus className="size-4" />
        </button>
      </div>
    </footer>
  )
}

function OverlayChip({
  segment,
  kind,
  viewStart,
  span,
  timelineEndMs,
  selected,
  onSelect,
}: {
  segment: TranscriptSegment
  kind: 'text' | 'caption'
  viewStart: number
  span: number
  timelineEndMs: number
  selected: boolean
  onSelect: () => void
}): ReactElement | null {
  const setSegmentTiming = useEditorStore((state) => state.setSegmentTiming)
  const commitSegments = useEditorStore((state) => state.commitSegments)
  const origin = useRef<TranscriptSegment[] | null>(null)
  const drag = useRef<{ mode: 'move' | 'start' | 'end'; anchorMs: number; startMs: number; endMs: number } | null>(null)

  const left = ((segment.startMs - viewStart) / span) * 100
  const width = ((segment.endMs - segment.startMs) / span) * 100
  if (left > 100 || left + width < 0) return null

  function timeFromClient(clientX: number, node: HTMLElement): number {
    const lane = node.closest('[data-overlay-lane]') as HTMLElement | null
    const rect = (lane ?? node).getBoundingClientRect()
    const ratio = clamp((clientX - rect.left) / Math.max(rect.width, 1), 0, 1)
    return viewStart + ratio * span
  }

  function begin(mode: 'move' | 'start' | 'end', event: PointerEvent<HTMLElement>): void {
    if (event.button !== 0) return
    event.stopPropagation()
    event.preventDefault()
    holdPreviewClock(false)
    onSelect()
    origin.current = useEditorStore.getState().segments
    drag.current = {
      mode,
      anchorMs: timeFromClient(event.clientX, event.currentTarget),
      startMs: segment.startMs,
      endMs: segment.endMs,
    }
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Move/trim continues from pointer events while the button is held.
    }
  }

  function move(event: PointerEvent<HTMLElement>): void {
    const state = drag.current
    if (!state) return
    event.stopPropagation()
    const at = timeFromClient(event.clientX, event.currentTarget)
    if (state.mode === 'move') {
      const delta = at - state.anchorMs
      const next = moveOverlayTiming(state.startMs, state.endMs, state.startMs + delta, timelineEndMs)
      setSegmentTiming(segment.id, next.startMs, next.endMs)
      return
    }
    const next = trimOverlayTiming(state.startMs, state.endMs, state.mode, at, timelineEndMs)
    setSegmentTiming(segment.id, next.startMs, next.endMs)
  }

  function end(event: PointerEvent<HTMLElement>): void {
    event.stopPropagation()
    drag.current = null
    const before = origin.current
    origin.current = null
    if (before) commitSegments(before)
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      // Capture may already be released.
    }
  }

  const label = segment.text.trim() || (kind === 'text' ? 'Empty text' : 'Empty caption')
  const tone =
    kind === 'text'
      ? selected
        ? 'bg-[#3d2a18] text-[#ffe4c8] ring-2 ring-primary'
        : 'bg-[#2a2118] text-[#f0d2b0] hover:bg-[#342818]'
      : selected
        ? 'bg-primary text-white shadow-[0_6px_16px_rgba(236,96,40,0.28)]'
        : 'bg-white/10 text-[#ececf4] hover:bg-white/16'

  return (
    <div
      role="button"
      tabIndex={0}
      title={`${label} · ${formatClock(segment.startMs)}–${formatClock(segment.endMs)}. Drag to move. Edges trim.`}
      className={cn(
        'absolute top-1 bottom-1 z-[1] flex cursor-grab items-center truncate rounded-md px-2 text-left text-[11px] active:cursor-grabbing',
        tone,
      )}
      style={{
        left: `${Math.max(left, 0)}%`,
        width: `${Math.max(Math.min(left + width, 100) - Math.max(left, 0), 1.6)}%`,
      }}
      onPointerDown={(event) => begin('move', event)}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect()
        }
      }}
    >
      <span className="pointer-events-none min-w-0 flex-1 truncate pr-1">{label}</span>
      {selected ? (
        <>
          <button
            type="button"
            data-trim="start"
            aria-label={`Trim the start of this ${kind}`}
            className="absolute top-0 bottom-0 left-0 z-20 w-3 cursor-ew-resize bg-white/90"
            onPointerDown={(event) => begin('start', event)}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
          />
          <button
            type="button"
            data-trim="end"
            aria-label={`Trim the end of this ${kind}`}
            className="absolute top-0 right-0 bottom-0 z-20 w-3 cursor-ew-resize bg-white/90"
            onPointerDown={(event) => begin('end', event)}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
          />
        </>
      ) : null}
    </div>
  )
}

function OverlayLane({
  kind,
  viewStart,
  span,
  timelineEndMs,
}: {
  kind: 'text' | 'caption'
  viewStart: number
  span: number
  timelineEndMs: number
}): ReactElement {
  const captionsShown = useEditorStore((state) => state.captionsShown)
  const textShown = useEditorStore((state) => state.textShown)
  const segments = useEditorStore((state) => state.segments)
  const selectedId = useEditorStore((state) => state.selectedId)
  const selectSegment = useEditorStore((state) => state.selectSegment)
  const items = segments.filter((segment) => (kind === 'text' ? segment.kind === 'heading' : segment.kind === 'speech'))
  const dimmed = kind === 'text' ? !textShown : !captionsShown
  const empty =
    kind === 'text'
      ? 'No text on this cut. Add a line from the Text tool, then drag or trim it here.'
      : 'No captions on this cut. Add a line from the Captions tool, then drag or trim it here.'

  if (items.length === 0) {
    return (
      <div
        data-overlay-lane={kind}
        className={cn('flex h-8 items-center border-t border-white/6 px-3 text-[11px] text-[#8d8d9c]', dimmed && 'opacity-35')}
      >
        {empty}
      </div>
    )
  }

  return (
    <div
      data-overlay-lane={kind}
      className={cn('relative h-8 border-t border-white/6', dimmed && 'opacity-35')}
      aria-label={kind === 'text' ? 'Text' : 'Captions'}
    >
      {items.map((segment) => (
        <OverlayChip
          key={segment.id}
          segment={segment}
          kind={kind}
          viewStart={viewStart}
          span={span}
          timelineEndMs={timelineEndMs}
          selected={segment.id === selectedId}
          onSelect={() => selectSegment(segment.id, true)}
        />
      ))}
    </div>
  )
}

function MediaLanes({
  clips,
  selectedGroupId,
  viewStart,
  span,
  contentMs,
  playhead,
  dropMs,
  onSeek,
  onSeekEnd,
  dropProps,
}: {
  clips: EditClip[]
  selectedGroupId: string
  viewStart: number
  span: number
  contentMs: number
  playhead: number
  dropMs: number | null
  onSeek: (event: PointerEvent<HTMLDivElement>) => void
  onSeekEnd: () => void
  dropProps: {
    onDragOver: (event: DragEvent<HTMLDivElement>) => void
    onDragLeave: (event: DragEvent<HTMLDivElement>) => void
    onDrop: (event: DragEvent<HTMLDivElement>) => void
  }
}): ReactElement {
  const surfaceRef = useRef<HTMLDivElement>(null)
  const draft = useRef<EditClip[] | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number; groupId: string } | null>(null)
  const menuRoot = useCloseOnOutside(menu != null, () => setMenu(null))
  const videoShown = useEditorStore((state) => state.videoShown)
  const imageShown = useEditorStore((state) => state.imageShown)
  const audioShown = useEditorStore((state) => state.audioShown)
  const audioMuted = useEditorStore((state) => state.audioMuted)
  const videoMuted = useEditorStore((state) => state.videoMuted)
  const musicShown = useEditorStore((state) => state.musicShown)
  const musicMuted = useEditorStore((state) => state.musicMuted)

  useEffect(() => {
    const current = useEditorStore.getState().clips
    const next = migrateImageClips(current)
    if (next !== current) useEditorStore.setState({ clips: next })
  }, [])

  function timeFromClient(clientX: number): number {
    const rect = surfaceRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return viewStart
    const ratio = clamp((clientX - rect.left) / rect.width, 0, 1)
    return viewStart + ratio * span
  }

  const drag = useRef<{ groupId: string; mode: 'move' | 'start' | 'end'; anchorMs: number; originStart: number } | null>(null)

  function beginClipEdit(groupId: string, mode: 'move' | 'start' | 'end', event: PointerEvent<HTMLElement>): void {
    if (event.button !== 0) return
    event.stopPropagation()
    event.preventDefault()
    holdPreviewClock(false)
    pausePreview()
    draft.current = useEditorStore.getState().clips
    const member = draft.current.find((clip) => clip.groupId === groupId)
    drag.current = {
      groupId,
      mode,
      anchorMs: timeFromClient(event.clientX),
      originStart: member?.timelineStartMs ?? 0,
    }
    useEditorStore.setState({ selectedGroupId: groupId, playing: false })
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Move/trim continues from pointer events while the button is held.
    }
  }

  function moveClipEdit(event: PointerEvent<HTMLElement>): void {
    const state = drag.current
    if (!state || !draft.current) return
    if (!event.currentTarget.hasPointerCapture(event.pointerId) && event.buttons !== 1) return
    event.stopPropagation()
    const at = timeFromClient(event.clientX)
    let next = draft.current
    if (state.mode === 'move') {
      next = moveGroup(draft.current, state.groupId, state.originStart + (at - state.anchorMs))
    } else {
      next = trimGroup(draft.current, state.groupId, state.mode, at)
    }
    const member = next.find((clip) => clip.groupId === state.groupId && clip.track === 'video')
      ?? next.find((clip) => clip.groupId === state.groupId)
    const start = member?.timelineStartMs ?? 0
    const end = start + (member?.durationMs ?? 0)
    useEditorStore.setState({
      clips: next,
      currentTimeMs: state.mode === 'end' ? Math.max(start, end - 1) : start,
      playing: false,
      selectedGroupId: state.groupId,
    })
  }

  function endClipEdit(event?: PointerEvent<HTMLElement>): void {
    if (event) event.stopPropagation()
    drag.current = null
    const before = draft.current
    draft.current = null
    if (before) useEditorStore.getState().commitClips(before)
  }

  const dragged = useEditorStore.getState().materials.find((item) => item.id === draggedMaterialId())
  const hold = dragged?.kind === 'image' ? IMAGE_HOLD_MS : dragged?.durationMs ?? IMAGE_HOLD_MS
  const dropTrack: MediaTrack = dragged?.kind === 'audio' ? 'music' : dragged?.kind === 'image' ? 'image' : 'video'
  const dropLeft = dropMs === null ? null : ((resolveInsertStart(clips, dropMs, hold, dropTrack) - viewStart) / span) * 100

  function openClipMenu(event: MouseEvent<HTMLDivElement>): void {
    event.preventDefault()
    const rect = surfaceRef.current?.getBoundingClientRect()
    if (!rect) return
    const y = event.clientY - rect.top
    const track: MediaTrack | null =
      y < 24 ? null
      : y < 88 ? 'video'
      : y < 136 ? 'image'
      : y < 184 ? 'audio'
      : y < 232 ? 'music'
      : null
    const clip = track ? clipAt(clips, track, timeFromClient(event.clientX)) : undefined
    const linked = Boolean(
      clip &&
        clips.some((item) => item.groupId === clip.groupId && item.track === 'video' && item.kind === 'video') &&
        clips.some((item) => item.groupId === clip.groupId && item.track === 'audio'),
    )
    if (!clip || !linked) {
      setMenu(null)
      return
    }
    useEditorStore.getState().selectGroup(clip.groupId)
    const width = 196
    const height = 48
    setMenu({
      x: Math.max(8, Math.min(event.clientX, window.innerWidth - width - 8)),
      y: Math.max(8, Math.min(event.clientY, window.innerHeight - height - 8)),
      groupId: clip.groupId,
    })
  }

  return (
    <div className="grid grid-cols-[76px_minmax(0,1fr)] overflow-x-clip overflow-y-visible rounded-md bg-[#101014]">
      <div className="border-r border-white/6">
        <div className="h-6" />
        <div className="flex h-16 items-center justify-center gap-0.5">
          <PictureToggles />
        </div>
        <div className="flex h-12 items-center justify-center gap-0.5 border-t border-white/6">
          <ImageToggle />
        </div>
        <div className="flex h-12 items-center justify-center gap-0.5 border-t border-white/6">
          <SoundToggles />
        </div>
        <div className="flex h-12 items-center justify-center gap-0.5 border-t border-white/6">
          <MusicToggles />
        </div>
        <div className="flex h-8 items-center justify-center border-t border-white/6">
          <TextToggle />
        </div>
        <div className="flex h-8 items-center justify-center border-t border-white/6">
          <CaptionToggle />
        </div>
      </div>
      <div
        ref={surfaceRef}
        className={cn('relative cursor-pointer', dropMs !== null && 'bg-primary/5')}
        onPointerDown={(event) => {
          if (event.button !== 0 || (event.target as HTMLElement).closest('[data-clip], [data-trim], [data-overlay-lane]')) return
          event.currentTarget.setPointerCapture(event.pointerId)
          onSeek(event)
        }}
        onContextMenu={openClipMenu}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) onSeek(event)
        }}
        onPointerUp={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
          onSeekEnd()
        }}
        onPointerCancel={onSeekEnd}
        {...dropProps}
      >
        <TimeRuler viewStart={viewStart} span={span} />
        <Lane track="video" height="h-16" dimmed={!videoShown} clips={clips} selectedGroupId={selectedGroupId} viewStart={viewStart} span={span} onEditStart={beginClipEdit} onEditMove={moveClipEdit} onEditEnd={endClipEdit} />
        <Lane track="image" height="h-12" dimmed={!imageShown} clips={clips} selectedGroupId={selectedGroupId} viewStart={viewStart} span={span} onEditStart={beginClipEdit} onEditMove={moveClipEdit} onEditEnd={endClipEdit} />
        <Lane track="audio" height="h-12" dimmed={!audioShown || audioMuted || videoMuted} clips={clips} selectedGroupId={selectedGroupId} viewStart={viewStart} span={span} onEditStart={beginClipEdit} onEditMove={moveClipEdit} onEditEnd={endClipEdit} />
        <Lane track="music" height="h-12" dimmed={!musicShown || musicMuted} clips={clips} selectedGroupId={selectedGroupId} viewStart={viewStart} span={span} onEditStart={beginClipEdit} onEditMove={moveClipEdit} onEditEnd={endClipEdit} />
        <OverlayLane kind="text" viewStart={viewStart} span={span} timelineEndMs={Math.max(contentMs, 1)} />
        <OverlayLane kind="caption" viewStart={viewStart} span={span} timelineEndMs={Math.max(contentMs, 1)} />
        {clips.length === 0 ? <p className="pointer-events-none absolute inset-x-0 top-8 grid h-32 place-items-center px-6 text-center text-xs text-[#8d8d9c]">Add a video with + onto the picture lane. Images land on the image lane. An MP3 lands on the music lane.</p> : null}
        {dropLeft !== null ? <div className="pointer-events-none absolute top-0 bottom-0 z-20 w-0.5 bg-primary" style={{ left: `${dropLeft}%` }} /> : null}
        <div className="pointer-events-none absolute top-0 bottom-0 z-10 w-px bg-white" style={{ left: `${playhead}%` }} />
        {menu ? (
          <div
            ref={menuRoot}
            role="menu"
            className="fixed z-50 w-48 rounded-xl border border-white/10 bg-[#16161f] p-1 shadow-[0_16px_40px_rgba(0,0,0,0.45)]"
            style={{ left: menu.x, top: menu.y }}
          >
            <button
              type="button"
              role="menuitem"
              className="w-full rounded-lg px-3 py-2 text-left text-sm text-white hover:bg-white/6"
              onClick={() => {
                useEditorStore.getState().detachAudio(menu.groupId)
                setMenu(null)
              }}
            >
              Separate audio
            </button>
          </div>
        ) : null}
      </div>
    </div>
  )
}

function TimeRuler({ viewStart, span }: { viewStart: number; span: number }): ReactElement {
  const steps = [1_000, 2_000, 5_000, 10_000, 15_000, 30_000, 60_000, 120_000, 300_000, 600_000]
  const step = steps.find((item) => item >= span / 6) ?? 600_000
  const marks: number[] = []
  for (let time = Math.ceil(viewStart / step) * step; time < viewStart + span; time += step) marks.push(time)
  return (
    <div className="relative h-6 border-b border-white/6 text-[10px] text-[#9a9aa8]">
      {marks.map((time) => (
        <span key={time} className="absolute top-1 -translate-x-1/2 tabular-nums" style={{ left: `${((time - viewStart) / span) * 100}%` }}>
          {formatClock(time)}
        </span>
      ))}
    </div>
  )
}

function Lane({
  track,
  height,
  dimmed = false,
  clips,
  selectedGroupId,
  viewStart,
  span,
  onEditStart,
  onEditMove,
  onEditEnd,
}: {
  track: EditClip['track']
  height: string
  dimmed?: boolean
  clips: EditClip[]
  selectedGroupId: string
  viewStart: number
  span: number
  onEditStart: (groupId: string, mode: 'move' | 'start' | 'end', event: PointerEvent<HTMLElement>) => void
  onEditMove: (event: PointerEvent<HTMLElement>) => void
  onEditEnd: (event?: PointerEvent<HTMLElement>) => void
}): ReactElement {
  return (
    <div className={cn('relative overflow-visible border-b border-white/6', height, dimmed && 'opacity-35')}>
      {clips
        .filter((clip) => clip.track === track)
        .map((clip) => {
          const left = ((clip.timelineStartMs - viewStart) / span) * 100
          const width = (clip.durationMs / span) * 100
          const right = left + width
          const visibleLeft = Math.max(left, 0)
          const visibleRight = Math.min(right, 100)
          const visibleWidth = visibleRight - visibleLeft
          if (visibleLeft >= 100 || visibleRight <= 0 || visibleWidth <= 0) return null
          const selected = clip.groupId === selectedGroupId
          const endClipped = selected && right > 100.2
          const poster = track === 'video' ? clip.posterUrl : track === 'image' ? clip.url || clip.posterUrl : null
          const kindLabel = track === 'image' ? 'image' : track === 'music' ? 'music' : track === 'audio' ? 'audio' : 'video'
          const tone =
            track === 'video' ? 'bg-[#2a2440] text-[#f5f5fa]'
            : track === 'image' ? 'bg-[#1f2a3a] text-[#d7e8ff]'
            : track === 'music' ? 'bg-[#3a2418] text-[#ffe7d2]'
            : 'bg-[#173028] text-[#d7ffe8]'
          return (
            <div key={clip.id}>
              <div
                data-clip="true"
                role="button"
                tabIndex={0}
                title={`${clip.name} · Drag to move. Edges trim.`}
                className={cn(
                  'absolute top-1 bottom-1 cursor-grab overflow-hidden rounded-md px-2 text-left text-[11px] active:cursor-grabbing',
                  selected && 'ring-2 ring-primary',
                  tone,
                )}
                style={{
                  left: `${visibleLeft}%`,
                  width: `${Math.max(visibleWidth, 0.6)}%`,
                  backgroundImage: poster ? `url("${poster}")` : undefined,
                  backgroundRepeat: track === 'image' ? 'no-repeat' : 'repeat-x',
                  backgroundSize: track === 'image' ? 'cover' : 'auto 100%',
                  backgroundPosition: 'left center',
                }}
                onPointerDown={(event) => onEditStart(clip.groupId, 'move', event)}
                onPointerMove={onEditMove}
                onPointerUp={onEditEnd}
                onPointerCancel={onEditEnd}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    useEditorStore.getState().selectGroup(clip.groupId)
                  }
                }}
              >
                {poster ? <span className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/70 via-black/25 to-black/55" /> : null}
                <span className="pointer-events-none relative block truncate pt-3">{clip.name}</span>
                {(track === 'audio' || track === 'music') && clip.peaks ? <ClipWave peaks={clip.peaks} color={track === 'music' ? '#f0a36a' : '#8fe388'} /> : null}
                {selected ? (
                  <>
                    <button
                      type="button"
                      data-trim="start"
                      aria-label={`Trim the start of this ${kindLabel}`}
                      className="absolute top-0 bottom-0 left-0 z-20 w-3 cursor-ew-resize bg-white"
                      onPointerDown={(event) => onEditStart(clip.groupId, 'start', event)}
                      onPointerMove={onEditMove}
                      onPointerUp={onEditEnd}
                      onPointerCancel={onEditEnd}
                    />
                    {!endClipped ? (
                      <button
                        type="button"
                        data-trim="end"
                        aria-label={`Trim the end of this ${kindLabel}`}
                        className="absolute top-0 right-0 bottom-0 z-20 w-3 cursor-ew-resize bg-white"
                        onPointerDown={(event) => onEditStart(clip.groupId, 'end', event)}
                        onPointerMove={onEditMove}
                        onPointerUp={onEditEnd}
                        onPointerCancel={onEditEnd}
                      />
                    ) : null}
                  </>
                ) : null}
              </div>
              {endClipped ? (
                <button
                  type="button"
                  data-trim="end"
                  data-clip="true"
                  aria-label={`Trim the end of this ${kindLabel}`}
                  className="absolute top-1 right-0 bottom-1 z-30 w-3 cursor-ew-resize bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.35)]"
                  onPointerDown={(event) => onEditStart(clip.groupId, 'end', event)}
                  onPointerMove={onEditMove}
                  onPointerUp={onEditEnd}
                  onPointerCancel={onEditEnd}
                />
              ) : null}
            </div>
          )
        })}
    </div>
  )
}

function ClipWave({ peaks, color }: { peaks: number[]; color: string }): ReactElement {
  return (
    <span className="absolute right-1 bottom-1 left-1 flex h-4 items-center gap-px" aria-hidden="true">
      {peaks.slice(0, 80).map((peak, index) => (
        <span key={index} className="w-px flex-1" style={{ height: `${Math.max(15, peak * 100)}%`, background: color }} />
      ))}
    </span>
  )
}

function MusicVolume(): ReactElement | null {
  const clips = useEditorStore((state) => state.clips)
  const selectedGroupId = useEditorStore((state) => state.selectedGroupId)
  const setClipVolume = useEditorStore((state) => state.setClipVolume)
  const commitClips = useEditorStore((state) => state.commitClips)
  const song = clips.find((clip) => clip.groupId === selectedGroupId && clip.track === 'music')
  const before = useRef<EditClip[] | null>(null)
  if (!song) return null
  return (
    <div
      className="flex items-center gap-3 px-3 pt-1"
      onPointerDown={() => {
        before.current = useEditorStore.getState().clips
      }}
      onPointerUp={() => {
        const origin = before.current
        before.current = null
        if (origin) commitClips(origin)
      }}
    >
      <span className="w-36 truncate text-xs text-[#f4f4f8]">{song.name}</span>
      <div className="w-44">
        <SleekSlider
          bare
          label="Music volume"
          min={0}
          max={100}
          step={1}
          value={Math.round(song.volume * 100)}
          onChange={(value) => setClipVolume(song.groupId, value / 100)}
        />
      </div>
    </div>
  )
}

function PictureToggles(): ReactElement {
  const shown = useEditorStore((state) => state.videoShown)
  const muted = useEditorStore((state) => state.videoMuted)
  return (
    <>
      <TrackButton label={shown ? 'Hide the picture' : 'Show the picture'} pressed={shown} onClick={() => useEditorStore.setState({ videoShown: !shown })}>
        {shown ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
      </TrackButton>
      <TrackButton label={muted ? 'Hear the picture' : 'Mute the picture'} pressed={!muted} onClick={() => useEditorStore.setState({ videoMuted: !muted })}>
        {muted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
      </TrackButton>
    </>
  )
}

function ImageToggle(): ReactElement {
  const shown = useEditorStore((state) => state.imageShown)
  return (
    <TrackButton label={shown ? 'Hide images' : 'Show images'} pressed={shown} onClick={() => useEditorStore.setState({ imageShown: !shown })}>
      {shown ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
    </TrackButton>
  )
}

function SoundToggles(): ReactElement {
  const shown = useEditorStore((state) => state.audioShown)
  const muted = useEditorStore((state) => state.audioMuted)
  return (
    <>
      <TrackButton label={shown ? 'Hide the sound' : 'Show the sound'} pressed={shown} onClick={() => useEditorStore.setState({ audioShown: !shown })}>
        {shown ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
      </TrackButton>
      <TrackButton label={muted ? 'Hear the sound' : 'Mute the sound'} pressed={!muted} onClick={() => useEditorStore.setState({ audioMuted: !muted })}>
        {muted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
      </TrackButton>
    </>
  )
}

function MusicToggles(): ReactElement {
  const shown = useEditorStore((state) => state.musicShown)
  const muted = useEditorStore((state) => state.musicMuted)
  return (
    <>
      <TrackButton label={shown ? 'Hide the music' : 'Show the music'} pressed={shown} onClick={() => useEditorStore.setState({ musicShown: !shown })}>
        {shown ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
      </TrackButton>
      <TrackButton label={muted ? 'Hear the music' : 'Mute the music'} pressed={!muted} onClick={() => useEditorStore.setState({ musicMuted: !muted })}>
        {muted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
      </TrackButton>
    </>
  )
}

function TextToggle(): ReactElement {
  const shown = useEditorStore((state) => state.textShown)
  return (
    <TrackButton label={shown ? 'Hide text' : 'Show text'} pressed={shown} onClick={() => useEditorStore.setState({ textShown: !shown })}>
      {shown ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
    </TrackButton>
  )
}

function CaptionToggle(): ReactElement {
  const shown = useEditorStore((state) => state.captionsShown)
  return (
    <TrackButton label={shown ? 'Hide captions' : 'Show captions'} pressed={shown} onClick={() => useEditorStore.setState({ captionsShown: !shown })}>
      {shown ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
    </TrackButton>
  )
}

function TrackButton({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string
  pressed: boolean
  onClick: () => void
  children: ReactNode
}): ReactElement {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={cn('grid size-7 place-items-center rounded-md hover:bg-white/8', pressed ? 'text-[#e7e7f0]' : 'text-[#6d6d7c]')}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }): ReactElement {
  return (
    <button type="button" aria-label={label} title={label} className="rounded-md p-1.5 text-[#c8c8d4] hover:bg-white/6" onClick={onClick}>
      {children}
    </button>
  )
}

import {
  Captions,
  Columns2,
  Film,
  Image as ImageIcon,
  GalleryThumbnails,
  Music2,
  Minus,
  Palette,
  Plus,
  Quote,
  Sparkles,
  SlidersHorizontal,
  Trash2,
  Type,
  Upload,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactElement, type RefObject } from 'react'
import { segmentAt, type EditorTool } from '@renderer/data/sample-project'
import { captionPresets, resolveStyle, selectedWash, textPresets, type TypePreset } from '@renderer/data/type-style'
import { QuotesPanel } from '@renderer/components/editor/QuotesPanel'
import { ThumbnailPanel } from '@renderer/components/editor/ThumbnailPanel'
import { TypeFormat } from '@renderer/components/editor/TypeFormat'
import { cn } from '@renderer/lib/utils'
import { formatClock } from '@renderer/lib/time'
import { MATERIAL_DRAG, beginMaterialDrag, endMaterialDrag } from '@renderer/data/materials'
import { materialAccept, materialsFromDialog, materialsFromFiles, posterFromVideo, storeMaterials } from '@renderer/services/import-materials'
import { unwrap } from '@renderer/services/desktop'
import { useAccountStore } from '@renderer/stores/account-store'
import {
  LOGO_POSITIONS,
  LOGO_POSITION_LABELS,
  useBrandStore,
  type LogoPosition,
} from '@renderer/stores/brand-store'
import { useEditorStore } from '@renderer/stores/editor-store'

const tools: Array<{ id: EditorTool; label: string; icon: typeof Palette }> = [
  { id: 'brand', label: 'Brand', icon: Palette },
  { id: 'layout', label: 'Layout', icon: Columns2 },
  { id: 'track', label: 'Track', icon: SlidersHorizontal },
  { id: 'captions', label: 'Captions', icon: Captions },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'uploads', label: 'Uploads', icon: Upload },
  { id: 'thumbnail', label: 'Thumbnail', icon: GalleryThumbnails },
  { id: 'quotes', label: 'Quotes', icon: Quote },
  { id: 'gallery', label: 'Gallery', icon: ImageIcon },
]

export function EditorRail(): ReactElement {
  const activeTool = useEditorStore((state) => state.activeTool)
  const setActiveTool = useEditorStore((state) => state.setActiveTool)

  return (
    <div className="flex shrink-0 self-stretch items-stretch py-3 pr-3 pl-1">
      <nav className="flex w-[108px] flex-col items-stretch justify-between gap-1 overflow-y-auto rounded-2xl bg-[#14141c] px-1.5 py-3" aria-label="Studio tools">
        {tools.map((tool) => {
          const Icon = tool.icon
          const active = activeTool === tool.id
          return (
            <button
              key={tool.id}
              type="button"
              aria-pressed={active}
              className={cn(
                'flex w-full shrink-0 cursor-pointer flex-col items-center gap-1 rounded-2xl border border-transparent px-1 py-1.5 text-center text-[10px] leading-tight text-[#b7b7c4] transition duration-200 ease-out hover:bg-white/6 hover:text-white',
                active && selectedWash,
              )}
              onClick={() => setActiveTool(tool.id)}
            >
              <Icon className="size-[18px] shrink-0" strokeWidth={1.6} />
              <span className="block w-full whitespace-nowrap text-center text-[11px] leading-none">{tool.label}</span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}

export function ToolDrawer(): ReactElement | null {
  const activeTool = useEditorStore((state) => state.activeTool)
  if (!activeTool) return null
  return (
    <aside className="flex w-[320px] shrink-0 flex-col border-l border-white/6 bg-[#101016]">
      <header className="border-b border-white/6 px-4 py-3 text-sm font-medium capitalize">{activeTool}</header>
      <div className="min-h-0 flex-1 overflow-auto p-4">
        {activeTool === 'brand' ? <BrandPanel /> : null}
        {activeTool === 'layout' ? <LayoutPanel /> : null}
        {activeTool === 'track' ? <TrackPanel /> : null}
        {activeTool === 'captions' ? <CaptionsPanel /> : null}
        {activeTool === 'text' ? <TextPanel /> : null}
        {activeTool === 'uploads' ? <UploadsPanel /> : null}
        {activeTool === 'thumbnail' ? <ThumbnailPanel /> : null}
        {activeTool === 'quotes' ? <QuotesPanel /> : null}
        {activeTool === 'gallery' ? <GalleryPanel /> : null}
      </div>
    </aside>
  )
}

function BrandPanel(): ReactElement {
  const brand = useBrandStore((state) => state.brand)
  const setBrand = useBrandStore((state) => state.setBrand)
  const primaryRef = useRef<HTMLInputElement>(null)
  const secondaryRef = useRef<HTMLInputElement>(null)

  async function choose(file: File | undefined, key: 'primaryLogo' | 'secondaryLogo'): Promise<void> {
    if (!file) return
    try {
      setBrand({ [key]: await readLogo(file) })
    } catch {
      // The previous logo stays in place.
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-xs leading-5 text-[#9a9aac]">Saved on this Mac. Every video uses this brand, so you set it once.</p>
      <label className="block text-[11px] tracking-wide text-[#9a9aac] uppercase">
        Brand name
        <input
          value={brand.name}
          maxLength={80}
          placeholder="The name on the picture"
          className="mt-1.5 h-10 w-full px-3 text-sm text-[#f5f5fa] normal-case"
          onChange={(event) => setBrand({ name: event.target.value })}
        />
      </label>
      <LogoField
        label="Primary logo"
        src={brand.primaryLogo}
        inputRef={primaryRef}
        onChoose={(file) => void choose(file, 'primaryLogo')}
        onClear={() => setBrand({ primaryLogo: '' })}
      />
      <LogoField
        label="Secondary logo"
        src={brand.secondaryLogo}
        inputRef={secondaryRef}
        onChoose={(file) => void choose(file, 'secondaryLogo')}
        onClear={() => setBrand({ secondaryLogo: '' })}
      />
      <div className="rounded-2xl border border-white/8 bg-white/[0.03] px-3 py-3">
        <Switch on={brand.autoEmbed} label="Auto-embed logo" onChange={(autoEmbed) => setBrand({ autoEmbed })} />
        <p className="mt-2 text-xs leading-5 text-[#9a9aac]">The primary logo sits on the picture. The secondary logo is used when the primary logo is empty.</p>
      </div>
      <div className={cn('space-y-2', !brand.autoEmbed && 'pointer-events-none opacity-45')}>
        <p className="text-[11px] tracking-wide text-[#9a9aac] uppercase">Logo position</p>
        <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Logo position">
          {LOGO_POSITIONS.map((position) => {
            const selected = brand.logoPosition === position
            return (
              <button
                key={position}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={LOGO_POSITION_LABELS[position]}
                title={LOGO_POSITION_LABELS[position]}
                className={cn(
                  'flex h-14 flex-col items-center justify-between rounded-xl border px-1.5 py-1.5 transition',
                  selected ? 'border-primary bg-primary/15 text-[#f5f5fa]' : 'border-white/10 bg-white/[0.03] text-[#9a9aac] hover:bg-white/[0.05]',
                )}
                onClick={() => setBrand({ logoPosition: position as LogoPosition })}
              >
                <LogoCornerMark position={position} active={selected} />
                <span className="text-[9px] leading-tight tracking-wide">{LOGO_POSITION_LABELS[position]}</span>
              </button>
            )
          })}
        </div>
        <p className="text-xs leading-5 text-[#9a9aac]">Where the logo (or brand name) sits on the preview and quote stills.</p>
      </div>
      <label className="block text-[11px] tracking-wide text-[#9a9aac] uppercase">
        Primary color
        <input
          type="color"
          aria-label="Primary color"
          value={brand.primaryColor}
          className="mt-1.5 h-10 w-full cursor-pointer p-1"
          onChange={(event) => setBrand({ primaryColor: event.target.value })}
        />
      </label>
    </div>
  )
}

function LogoCornerMark({ position, active }: { position: LogoPosition; active: boolean }): ReactElement {
  const spot =
    position === 'top-left' ? 'top-1 left-1'
    : position === 'top-center' ? 'top-1 left-1/2 -translate-x-1/2'
    : position === 'top-right' ? 'top-1 right-1'
    : position === 'bottom-left' ? 'bottom-1 left-1'
    : position === 'bottom-center' ? 'bottom-1 left-1/2 -translate-x-1/2'
    : 'bottom-1 right-1'
  return (
    <span className="relative h-6 w-full rounded-md border border-white/10 bg-black/35">
      <span className={cn('absolute size-2 rounded-[2px]', spot, active ? 'bg-primary' : 'bg-white/55')} />
    </span>
  )
}

function LogoField({
  label,
  src,
  inputRef,
  onChoose,
  onClear,
}: {
  label: string
  src: string
  inputRef: RefObject<HTMLInputElement | null>
  onChoose: (file: File | undefined) => void
  onClear: () => void
}): ReactElement {
  return (
    <div>
      <p className="text-[11px] tracking-wide text-[#9a9aac] uppercase">{label}</p>
      <div className="mt-1.5 flex items-center gap-2">
        <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]">
          {src ? <img src={src} alt="" className="max-h-full max-w-full object-contain" /> : <span className="text-[10px] text-[#6f6f80]">None</span>}
        </span>
        <button type="button" className="h-9 rounded-xl border border-white/10 px-3 text-xs text-[#e4e4ee] hover:bg-white/[0.04]" onClick={() => inputRef.current?.click()}>
          Choose
        </button>
        {src ? (
          <button type="button" className="h-9 rounded-xl px-2 text-xs text-[#9a9aac] hover:text-white" onClick={onClear}>
            Remove
          </button>
        ) : null}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label={`${label} file`}
        onChange={(event) => {
          onChoose(event.target.files?.[0])
          event.target.value = ''
        }}
      />
    </div>
  )
}

function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: (next: boolean) => void }): ReactElement {
  return (
    <button type="button" role="switch" aria-checked={on} className="flex w-full items-center justify-between gap-3 text-left" onClick={() => onChange(!on)}>
      <span className="text-sm text-[#f4f6fb]">{label}</span>
      <span className={cn('relative h-6 w-11 shrink-0 rounded-full transition duration-200 ease-out', on ? 'bg-primary' : 'bg-white/15')}>
        <span className={cn('absolute top-0.5 size-5 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.35)] transition duration-200 ease-out', on ? 'left-5' : 'left-0.5')} />
      </span>
    </button>
  )
}

function readLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error ?? new Error('The logo could not be read.'))
    reader.onload = () => {
      const source = typeof reader.result === 'string' ? reader.result : ''
      const image = new Image()
      image.onload = () => {
        const longest = Math.max(image.width, image.height) || 1
        const scale = Math.min(1, 480 / longest)
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(image.width * scale))
        canvas.height = Math.max(1, Math.round(image.height * scale))
        const context = canvas.getContext('2d')
        if (!context) {
          resolve(source)
          return
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/png'))
      }
      image.onerror = () => resolve(source)
      image.src = source
    }
    reader.readAsDataURL(file)
  })
}

const layouts: Array<{ ratio: '9:16' | '1:1' | '16:9'; title: string; body: string; frame: string }> = [
  { ratio: '9:16', title: 'Portrait', body: 'Stories, Reels, and Shorts.', frame: 'h-[26px] w-[16px]' },
  { ratio: '1:1', title: 'Square', body: 'Feeds on Instagram, Facebook, and LinkedIn.', frame: 'size-[22px]' },
  { ratio: '16:9', title: 'Landscape', body: 'YouTube and webinars.', frame: 'h-[16px] w-[28px]' },
]

function LayoutPanel(): ReactElement {
  const aspect = useEditorStore((state) => state.aspect)
  const setAspect = useEditorStore((state) => state.setAspect)
  return (
    <div className="grid gap-2">
      {layouts.map((layout) => {
        const selected = aspect === layout.ratio
        return (
          <button
            key={layout.ratio}
            type="button"
            aria-pressed={selected}
            className={cn(
              'flex items-center gap-3 rounded-2xl border px-3 py-3 text-left transition duration-200',
              selected ? selectedWash : 'border-white/10 text-[#d7d7e2] hover:bg-white/[0.04]',
            )}
            onClick={() => setAspect(layout.ratio)}
          >
            <span className={cn('grid size-11 shrink-0 place-items-center rounded-xl', selected ? 'bg-primary/25' : 'bg-white/[0.04]')}>
              <span className={cn('rounded-[4px] border-[1.5px] border-current', layout.frame)} />
            </span>
            <span className="min-w-0">
              <span className="flex items-baseline gap-2">
                <span className="text-sm font-medium">{layout.title}</span>
                <span className={cn('text-[11px]', selected ? 'text-white/70' : 'text-[#8e8e9e]')}>{layout.ratio}</span>
              </span>
              <span className={cn('mt-0.5 block text-xs leading-5', selected ? 'text-white/75' : 'text-[#9a9aac]')}>{layout.body}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

function TrackPanel(): ReactElement {
  const muted = useEditorStore((state) => state.mutedSpeakers)
  const toggleSpeaker = useEditorStore((state) => state.toggleSpeaker)
  const segments = useEditorStore((state) => state.segments)
  const speakers = [...new Set(segments.flatMap((segment) => (segment.speaker ? [segment.speaker] : [])))]
  if (speakers.length === 0) {
    return <p className="text-sm leading-6 text-[#a3a3b5]">Speakers show up here after captions are generated.</p>
  }
  return (
    <ul className="space-y-2">
      {speakers.map((speaker) => {
        const off = muted.includes(speaker)
        return (
          <li key={speaker}>
            <button
              type="button"
              aria-pressed={!off}
              className="flex w-full items-center justify-between rounded-lg border border-white/10 px-3 py-2 text-sm"
              onClick={() => toggleSpeaker(speaker)}
            >
              <span>{speaker}</span>
              <span className="text-xs text-[#a3a3b5]">{off ? 'Muted' : 'Audible'}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function CaptionsPanel(): ReactElement {
  const segments = useEditorStore((state) => state.segments)
  const selectedId = useEditorStore((state) => state.selectedId)
  const currentTimeMs = useEditorStore((state) => state.currentTimeMs)
  const updateSegmentText = useEditorStore((state) => state.updateSegmentText)
  const setSegmentStyle = useEditorStore((state) => state.setSegmentStyle)
  const selectSegment = useEditorStore((state) => state.selectSegment)
  const addCaption = useEditorStore((state) => state.addCaption)
  const removeOverlay = useEditorStore((state) => state.removeOverlay)
  const spoken = segmentAt(segments, currentTimeMs)
  const selected = segments.find((segment) => segment.id === selectedId && segment.kind === 'speech')
    ?? (spoken?.kind === 'speech' ? spoken : undefined)
    ?? segments.find((segment) => segment.kind === 'speech')

  return (
    <div className="space-y-4">
      <GenerateCaptions />
      <OverlayActions kind="caption" canRemove={Boolean(selected)} onAdd={addCaption} onRemove={() => selected && removeOverlay(selected.id)} />
      {!selected ? <p className="text-sm leading-6 text-[#a3a3b5]">No caption to edit.</p> : null}
      {selected ? (
        <div key={selected.id} className="space-y-4">
          <p className="text-xs leading-5 text-[#9a9aac]">{selected.speaker ? `Editing ${selected.speaker}'s line.` : 'Editing this caption.'} Choose a line on the left to switch.</p>
          <label className="block text-[11px] tracking-wide text-[#9a9aac] uppercase">
            Caption
            <textarea
              value={selected.text}
              autoFocus={selected.text === ''}
              placeholder="Type the caption"
              onFocus={() => selectSegment(selected.id, false)}
              onChange={(event) => updateSegmentText(selected.id, event.target.value)}
              className="mt-1.5 h-24 w-full resize-none px-3 py-2 text-sm text-[#f5f5fa] normal-case"
            />
          </label>
          <TypeFormat
            style={resolveStyle(selected.style, 'caption')}
            presets={captionPresets}
            onChange={(patch) => setSegmentStyle(selected.id, patch)}
            onPreset={(preset) => applyPreset(selected.id, preset)}
          />
        </div>
      ) : null}
    </div>
  )
}

function TextPanel(): ReactElement {
  const segments = useEditorStore((state) => state.segments)
  const selectedId = useEditorStore((state) => state.selectedId)
  const updateSegmentText = useEditorStore((state) => state.updateSegmentText)
  const setSegmentStyle = useEditorStore((state) => state.setSegmentStyle)
  const addText = useEditorStore((state) => state.addText)
  const removeOverlay = useEditorStore((state) => state.removeOverlay)
  const heading = segments.find((segment) => segment.id === selectedId && segment.kind === 'heading')
    ?? segments.find((segment) => segment.kind === 'heading')

  return (
    <div className="space-y-4">
      <OverlayActions kind="text" canRemove={Boolean(heading)} onAdd={addText} onRemove={() => heading && removeOverlay(heading.id)} />
      {!heading ? <p className="text-sm leading-6 text-[#a3a3b5]">No text on the screen.</p> : null}
      {heading ? (
        <div key={heading.id} className="space-y-4">
          <p className="text-xs leading-5 text-[#9a9aac]">Editing this text. Choose a text line on the left to switch.</p>
          <label className="block text-[11px] tracking-wide text-[#9a9aac] uppercase">
            Text
            <textarea
              value={heading.text}
              autoFocus={heading.text === ''}
              placeholder="Type the text"
              onChange={(event) => updateSegmentText(heading.id, event.target.value)}
              className="mt-1.5 h-20 w-full resize-none px-3 py-2 text-sm text-[#f5f5fa] normal-case"
            />
          </label>
          <TypeFormat
            style={resolveStyle(heading.style, 'text')}
            presets={textPresets}
            onChange={(patch) => setSegmentStyle(heading.id, patch)}
            onPreset={(preset) => applyPreset(heading.id, preset)}
          />
        </div>
      ) : null}
    </div>
  )
}

function mediaAssetId(url: string): string | null {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'clipora-media:') return null
    return parsed.hostname || null
  } catch {
    return null
  }
}

function GenerateCaptions(): ReactElement {
  const mediaReady = useEditorStore((state) => state.mediaReady)
  const clips = useEditorStore((state) => state.clips)
  const replaceCaptions = useEditorStore((state) => state.replaceCaptions)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  async function generate(): Promise<void> {
    if (!mediaReady) {
      setNote('Add a video to the timeline first. Generate captions reads the speech in that file.')
      return
    }
    const { token, apiBase } = useAccountStore.getState()
    if (!token) {
      setNote('Sign in on Profile. The key stays on the account server, and this app never sees it.')
      return
    }
    const desktop = window.clipora
    if (!desktop) {
      setNote('Generate captions runs in the Clipora window.')
      return
    }
    const video = clips.find((clip) => clip.track === 'video' && clip.kind === 'video')
    const assetId = video ? mediaAssetId(video.url) : null
    if (!assetId) {
      setNote('This video is not on this Mac, so there is no speech to read.')
      return
    }
    setBusy(true)
    setNote('Reading the speech…')
    try {
      const lines = await unwrap(await desktop.media.generateCaptions({ assetId, apiBase, token }))
      replaceCaptions(lines)
      setNote(`${lines.length === 1 ? '1 caption came back' : `${lines.length} captions came back`} from the speech. They sit on the picture, and they are not burned into an export.`)
    } catch (cause) {
      setNote(cause instanceof Error ? cause.message : 'Captions could not be generated. Nothing was added.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        className="flex w-full items-center gap-3 rounded-2xl border border-primary/40 bg-primary/15 px-2.5 py-2 text-left text-white transition duration-200 hover:bg-primary/25 disabled:opacity-60"
        onClick={() => void generate()}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-white shadow-[0_8px_18px_rgba(236,96,40,0.32)]">
          <Sparkles className="size-4" strokeWidth={2} />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-medium">{busy ? 'Reading the speech' : 'Generate captions'}</span>
          <span className="block text-[11px] leading-4 text-white/65">From the words spoken in this video</span>
        </span>
      </button>
      {note ? <p className="mt-2 text-xs leading-5 text-[#9a9aac]">{note}</p> : null}
    </div>
  )
}

function OverlayActions({
  kind,
  canRemove,
  onAdd,
  onRemove,
}: {
  kind: 'caption' | 'text'
  canRemove: boolean
  onAdd: () => void
  onRemove: () => void
}): ReactElement {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label={`Add ${kind}`}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-primary/40 bg-primary/15 px-2.5 py-2 text-left text-white transition duration-200 hover:bg-primary/25"
        onClick={onAdd}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-white shadow-[0_8px_18px_rgba(236,96,40,0.32)]">
          <Plus className="size-4" strokeWidth={2.25} />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-medium capitalize">Add {kind}</span>
          <span className="block text-[11px] leading-4 text-white/65">At the playhead</span>
        </span>
      </button>
      <button
        type="button"
        aria-label={`Remove ${kind}`}
        title={`Remove ${kind}`}
        disabled={!canRemove}
        className="grid size-12 shrink-0 place-items-center rounded-2xl border border-white/10 bg-white/[0.03] text-[#d8d8e4] transition duration-200 hover:border-primary/40 hover:bg-primary/10 hover:text-white disabled:opacity-30"
        onClick={onRemove}
      >
        <Minus className="size-4" strokeWidth={2.25} />
      </button>
    </div>
  )
}

function applyPreset(id: string, preset: TypePreset): void {
  const { x: _x, y: _y, ...look } = preset.style
  useEditorStore.getState().setSegmentStyle(id, look)
}

const refreshedPosters = new Set<string>()

function UploadsPanel(): ReactElement {
  const materials = useEditorStore((state) => state.materials)
  const removeMaterial = useEditorStore((state) => state.removeMaterial)
  const placeMaterials = useEditorStore((state) => state.placeMaterials)
  const currentTimeMs = useEditorStore((state) => state.currentTimeMs)
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    for (const material of materials) {
      if (material.kind !== 'video' || refreshedPosters.has(material.id)) continue
      refreshedPosters.add(material.id)
      void posterFromVideo(material.url).then((poster) => {
        if (!poster) return
        const current = useEditorStore.getState().materials
        if (!current.some((item) => item.id === material.id && item.posterUrl !== poster)) return
        useEditorStore.setState({
          materials: current.map((item) => (item.id === material.id ? { ...item, posterUrl: poster } : item)),
        })
      })
    }
  }, [materials])

  async function take(files: File[]): Promise<void> {
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const note = storeMaterials(await materialsFromFiles(files))
      setMessage(note ? `Ready to drag: ${note}` : null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The file could not be imported.')
    } finally {
      setBusy(false)
    }
  }

  async function browse(): Promise<void> {
    if (!window.clipora) {
      inputRef.current?.click()
      return
    }
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const note = storeMaterials(await materialsFromDialog())
      setMessage(note ? `Ready to drag: ${note}` : null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The file could not be imported.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      onDragOver={(event) => {
        if (![...event.dataTransfer.types].includes('Files')) return
        event.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(event) => {
        if (![...event.dataTransfer.types].includes('Files')) return
        event.preventDefault()
        setDragOver(false)
        void take([...event.dataTransfer.files])
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={materialAccept}
        multiple
        className="hidden"
        onChange={(event) => {
          const files = event.target.files ? [...event.target.files] : []
          event.target.value = ''
          if (files.length > 0) void take(files)
        }}
      />
      <button
        type="button"
        className="w-full cursor-pointer rounded-xl bg-primary py-2.5 text-sm font-medium text-white shadow-[0_8px_18px_rgba(236,96,40,0.28)] transition duration-200 hover:brightness-110 disabled:opacity-50"
        disabled={busy}
        onClick={() => void browse()}
      >
        {busy ? 'Reading…' : 'Import'}
      </button>
      <p className="mt-3 text-xs leading-5 text-[#a3a3b5]">
        Drag a video, an image, or an MP3 onto the timeline. A video lands on the picture lane with its sound underneath. An image lands on the image lane for 5 seconds and can sit over the picture. An MP3 lands on the music lane as a quieter bed so it blends under the picture sound — select it there to raise or lower the bed.
      </p>
      {message ? <p className="mt-3 text-xs text-[#c4b5fd]">{message}</p> : null}
      {error ? <p className="mt-3 text-xs text-[#f87171]">{error}</p> : null}
      {materials.length === 0 ? (
        <p className={cn('mt-4 rounded-xl border border-dashed px-3 py-6 text-center text-xs leading-5 text-[#8d8d9c]', dragOver ? 'border-primary bg-primary/10' : 'border-white/10')}>
          Nothing imported yet. Drop a video, an image, or an MP3 here.
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {materials.map((material) => {
            const still = material.kind === 'image'
            const song = material.kind === 'audio'
            const length = still ? '5s' : formatClock(material.durationMs ?? 0)
            return (
              <li key={material.id} className="flex items-center gap-1.5 rounded-xl border border-white/8 bg-[#14141c] p-1.5">
                <div
                  draggable
                  role="button"
                  aria-label={`Drag ${material.name} onto the timeline`}
                  title={`Drag ${material.name} onto the timeline`}
                  onDragStart={(event) => {
                    event.dataTransfer.setData(MATERIAL_DRAG, material.id)
                    event.dataTransfer.effectAllowed = 'copy'
                    beginMaterialDrag(material.id)
                  }}
                  onDragEnd={() => endMaterialDrag()}
                  className="flex min-w-0 flex-1 cursor-grab items-center gap-2.5 active:cursor-grabbing"
                >
                  <span className="relative grid h-11 w-16 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#0c0c12]">
                    {material.posterUrl ? (
                      <img src={material.posterUrl} alt="" draggable={false} className="h-full w-full object-cover" />
                    ) : still ? (
                      <ImageIcon className="size-4 text-[#6d6d7c]" />
                    ) : song ? (
                      <Music2 className="size-4 text-[#f0a36a]" />
                    ) : (
                      <Film className="size-4 text-[#6d6d7c]" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[12px] font-medium text-[#f4f4f8]">{material.name}</span>
                    <span className="mt-0.5 block text-[11px] text-[#8d8d9c]">{still ? 'Image' : song ? 'Audio' : 'Video'} · {length}</span>
                  </span>
                </div>
                <button
                  type="button"
                  className="shrink-0 rounded-full bg-primary px-2.5 py-1 text-[11px] font-medium text-white shadow-[0_4px_10px_rgba(236,96,40,0.28)] transition duration-200 hover:brightness-110"
                  onClick={() => placeMaterials([material.id], currentTimeMs)}
                >
                  Place
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${material.name} from uploads`}
                  title="Remove"
                  className="grid size-7 shrink-0 place-items-center rounded-full text-[#b7b7c6] transition duration-200 hover:bg-white/8 hover:text-white"
                  onClick={() => {
                    removeMaterial(material.id)
                    setMessage(null)
                  }}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function GalleryPanel(): ReactElement {
  const gallery = useEditorStore((state) => state.gallery)
  const [note, setNote] = useState<string | null>(null)

  function useInProject(item: (typeof gallery)[number]): void {
    const store = useEditorStore.getState()
    if (!store.materials.some((material) => material.id === item.id)) store.addMaterials([item])
    const next = useEditorStore.getState()
    next.placeMaterials([item.id], next.mediaReady ? next.currentTimeMs : 0)
    setNote(`${item.name} is on the picture lane.`)
  }

  return (
    <div className="space-y-3">
      <p className="text-xs leading-5 text-[#9a9aac]">Thumbnails and quote graphics you generate are kept here. Pick one to place it in this project.</p>
      {gallery.length === 0 ? <p className="rounded-xl border border-dashed border-white/10 px-3 py-6 text-center text-xs text-[#8d8d9c]">Nothing here yet. Generate from Thumbnail or Quotes.</p> : null}
      <ul className="space-y-2">
        {gallery.map((item) => (
          <li key={item.id} className="flex items-center gap-2 rounded-xl border border-white/8 bg-white/[0.03] p-2">
            <img src={item.posterUrl ?? item.url} alt="" className="h-11 w-16 shrink-0 rounded-lg object-cover" />
            <span className="min-w-0 flex-1 truncate text-xs text-[#f4f4f8]">{item.name.replace(/\.png$/, '')}</span>
            <button type="button" className="shrink-0 rounded-full bg-primary px-3 py-1 text-[11px] font-medium text-white" onClick={() => useInProject(item)}>
              Use
            </button>
          </li>
        ))}
      </ul>
      {note ? <p className="text-xs text-[#c4b5fd]">{note}</p> : null}
    </div>
  )
}

import { create } from 'zustand'
import {
  removeSegment,
  splitLastChapter,
  splitSegment,
  type AspectRatio,
  type EditorTool,
  type SegmentKind,
  type TimelineChapter,
  type TranscriptSegment,
} from '@renderer/data/sample-project'
import type { StudioMaterial } from '@renderer/data/materials'
import { appendMedia as placeMedia, clampPlayhead, cutBefore, detachAudio, groupAt, IMAGE_HOLD_MS, insertMedia, migrateImageClips, placeRange, removeGroup, sequenceEnd, splitAt, type EditClip } from '@renderer/data/timeline-edits'
import { speechFromLines } from '@renderer/data/speech-lines'
import { captionDefaults, resolveStyle, textDefaults, type TypeStyle } from '@renderer/data/type-style'
import type { SpokenLine } from '@shared/schemas/ipc'
import type { ProjectSessionDocument } from '@shared/schemas/project-session'
import { formatClock } from '@renderer/lib/time'

interface HistorySnap {
  segments: TranscriptSegment[]
  chapters: TimelineChapter[]
  aspect: AspectRatio
  projectName: string
  background: StudioBackground
  captionScale: number
  caption: string
  clips: EditClip[]
  mediaReady: boolean
}

export type StudioBackground = 'studio' | 'plain' | 'night'

export interface ClipWords {
  quote: string
  summary: string
  transcript: string
}

export interface QuoteSeed {
  text: string
  source: 'quote' | 'summary'
}

interface EditorState extends HistorySnap {
  projectId: string | null
  materials: StudioMaterial[]
  gallery: StudioMaterial[]
  currentTimeMs: number
  playing: boolean
  aspectMenuOpen: boolean
  activeTool: EditorTool | null
  selectedId: string
  selectedGroupId: string
  query: string
  showSpeakers: boolean
  followCaptions: boolean
  mutedSpeakers: string[]
  zoom: number
  videoShown: boolean
  imageShown: boolean
  audioShown: boolean
  captionsShown: boolean
  textShown: boolean
  videoMuted: boolean
  audioMuted: boolean
  musicShown: boolean
  musicMuted: boolean
  musicVolume: number
  timelineLengthMs: number
  returnTo: string
  clipWords: ClipWords
  quoteSeed: QuoteSeed | null
  past: HistorySnap[]
  future: HistorySnap[]
  setProjectName: (name: string) => void
  bindProject: (id: string | null, name?: string) => void
  clearSession: () => void
  applySession: (projectId: string, document: ProjectSessionDocument) => void
  togglePlay: () => void
  pause: () => void
  advance: (deltaMs: number) => void
  seek: (timeMs: number) => void
  setAspect: (aspect: AspectRatio) => void
  setAspectMenuOpen: (open: boolean) => void
  setActiveTool: (tool: EditorTool | null) => void
  selectSegment: (id: string, seekTo: boolean) => void
  updateSegmentText: (id: string, text: string) => void
  setSegmentStyle: (id: string, patch: Partial<TypeStyle>) => void
  addCaption: () => void
  replaceCaptions: (lines: SpokenLine[]) => void
  addText: () => void
  removeOverlay: (id: string) => void
  placeSegment: (id: string, x: number, y: number) => void
  setSegmentTiming: (id: string, startMs: number, endMs: number) => void
  commitSegments: (before: TranscriptSegment[]) => void
  setQuery: (query: string) => void
  setShowSpeakers: (show: boolean) => void
  setFollowCaptions: (follow: boolean) => void
  toggleSpeaker: (speaker: string) => void
  setZoom: (zoom: number) => void
  setBackground: (background: StudioBackground) => void
  setCaptionScale: (captionScale: number) => void
  setCaption: (caption: string) => void
  setMusicVolume: (musicVolume: number) => void
  setClipVolume: (groupId: string, volume: number) => void
  deleteSelected: () => void
  splitSelected: () => void
  cutBeforePlayhead: () => void
  appendMedia: (asset: { assetId: string; name: string; url: string; durationMs: number; peaks: number[] | null }) => void
  addMaterials: (materials: StudioMaterial[]) => void
  addGallery: (thumbnails: StudioMaterial[]) => void
  removeMaterial: (id: string) => void
  placeMaterials: (ids: string[], timelineStartMs: number) => void
  commitClips: (before: EditClip[]) => void
  loadRange: (
    asset: { assetId: string; name: string; url: string; durationMs: number; peaks: number[] | null; sourceStartMs: number },
    returnTo: string,
    words?: Partial<ClipWords> | null,
    options?: { openQuotes?: boolean; quoteSeed?: QuoteSeed | null },
  ) => void
  seedQuote: (seed: QuoteSeed) => void
  clearQuoteSeed: () => void
  setReturnTo: (returnTo: string) => void
  selectGroup: (groupId: string) => void
  detachAudio: (groupId: string) => void
  removeGaps: () => void
  addChapter: () => void
  undo: () => void
  redo: () => void
}

const emptyWords: ClipWords = { quote: '', summary: '', transcript: '' }

function snap(state: EditorState): HistorySnap {
  return {
    segments: state.segments,
    chapters: state.chapters,
    aspect: state.aspect,
    projectName: state.projectName,
    background: state.background,
    captionScale: state.captionScale,
    caption: state.caption,
    clips: state.clips,
    mediaReady: state.mediaReady,
  }
}

function durationOf(state: Pick<EditorState, 'clips' | 'mediaReady'>): number {
  if (!state.mediaReady) return 0
  return sequenceEnd(state.clips)
}

function remember(state: EditorState): Pick<EditorState, 'past' | 'future'> {
  return { past: [...state.past, snap(state)], future: [] }
}

const overlayHoldMs = 3_000
const overlayMinMs = 800

function overlaySpan(state: EditorState): { startMs: number; endMs: number } {
  const duration = Math.max(durationOf(state), overlayMinMs)
  let startMs = Math.min(Math.max(0, state.currentTimeMs), duration - overlayMinMs)
  let endMs = Math.min(duration, startMs + overlayHoldMs)
  if (endMs - startMs < overlayMinMs) {
    endMs = Math.min(duration, startMs + overlayMinMs)
    startMs = Math.max(0, endMs - overlayMinMs)
  }
  return { startMs, endMs }
}

function neighborId(segments: TranscriptSegment[], kind: SegmentKind, timeMs: number): string {
  const same = segments.filter((segment) => segment.kind === kind)
  const covering = same.find((segment) => timeMs >= segment.startMs && timeMs < segment.endMs)
  if (covering) return covering.id
  const upcoming = same.find((segment) => segment.startMs >= timeMs)
  return (upcoming ?? same[same.length - 1])?.id ?? ''
}

const emptyStudio = {
  segments: [] as TranscriptSegment[],
  chapters: [] as TimelineChapter[],
  aspect: '9:16' as AspectRatio,
  projectName: '',
  background: 'studio' as StudioBackground,
  captionScale: 17,
  caption: '',
  clips: [] as EditClip[],
  mediaReady: false,
  materials: [] as StudioMaterial[],
  gallery: [] as StudioMaterial[],
  currentTimeMs: 0,
  playing: false,
  aspectMenuOpen: false,
  activeTool: null as EditorTool | null,
  clipWords: emptyWords,
  quoteSeed: null as QuoteSeed | null,
  selectedId: '',
  selectedGroupId: '',
  query: '',
  showSpeakers: true,
  followCaptions: false,
  mutedSpeakers: [] as string[],
  zoom: 1,
  videoShown: true,
  imageShown: true,
  audioShown: true,
  captionsShown: true,
  textShown: true,
  videoMuted: false,
  audioMuted: false,
  musicShown: true,
  musicMuted: false,
  musicVolume: 70,
  timelineLengthMs: 0,
  past: [] as HistorySnap[],
  future: [] as HistorySnap[],
}

export const useEditorStore = create<EditorState>((set, get) => ({
  ...emptyStudio,
  projectId: null,
  returnTo: '/projects',
  setProjectName: (projectName) => set({ projectName }),
  bindProject: (id, name) =>
    set((state) => ({
      projectId: id,
      projectName: name ?? state.projectName,
    })),
  clearSession: () =>
    set((state) => ({
      ...emptyStudio,
      projectId: null,
      returnTo: state.returnTo,
    })),
  applySession: (projectId, document) =>
    set((state) => {
      const clips = migrateImageClips(
        document.clips.map((clip) => ({
          ...clip,
          posterUrl: clip.posterUrl ?? null,
          peaks: clip.peaks ?? null,
        })),
      )
      const video = clips.find((clip) => clip.track === 'video')
      return {
        ...emptyStudio,
        projectId,
        projectName: document.projectName,
        aspect: document.aspect,
        background: document.background,
        captionScale: document.captionScale,
        caption: document.caption,
        mediaReady: document.mediaReady,
        currentTimeMs: document.currentTimeMs,
        timelineLengthMs: Math.max(document.timelineLengthMs, sequenceEnd(clips)),
        zoom: document.zoom,
        videoShown: document.videoShown,
        imageShown: document.imageShown,
        audioShown: document.audioShown,
        captionsShown: document.captionsShown,
        textShown: document.textShown,
        videoMuted: document.videoMuted,
        audioMuted: document.audioMuted,
        musicShown: document.musicShown,
        musicMuted: document.musicMuted,
        musicVolume: document.musicVolume,
        showSpeakers: document.showSpeakers,
        followCaptions: document.followCaptions,
        mutedSpeakers: [...document.mutedSpeakers],
        clipWords: { ...document.clipWords },
        clips,
        segments: document.segments.map((segment) => ({
          ...segment,
          style: segment.style as TypeStyle | undefined,
        })),
        chapters: document.chapters,
        materials: document.materials.map((item) => ({
          ...item,
          durationMs: item.durationMs ?? null,
          peaks: item.peaks ?? null,
          posterUrl: item.posterUrl ?? null,
        })),
        gallery: document.gallery.map((item) => ({
          ...item,
          durationMs: item.durationMs ?? null,
          peaks: item.peaks ?? null,
          posterUrl: item.posterUrl ?? null,
        })),
        selectedGroupId: video?.groupId ?? '',
        selectedId: document.segments[0]?.id ?? '',
        returnTo: state.returnTo,
        playing: false,
      }
    }),
  togglePlay: () =>
    set((state) => {
      const duration = durationOf(state)
      const currentTimeMs = clampPlayhead(state.currentTimeMs, duration)
      return { playing: !state.playing, currentTimeMs }
    }),
  pause: () => set({ playing: false }),
  advance: (deltaMs) =>
    set((state) => {
      const duration = durationOf(state)
      const next = state.currentTimeMs + deltaMs
      if (next >= duration) return { currentTimeMs: Math.round(clampPlayhead(duration, duration)), playing: false }
      return { currentTimeMs: Math.round(Math.max(0, next)) }
    }),
  seek: (timeMs) => set((state) => ({ currentTimeMs: Math.round(clampPlayhead(timeMs, durationOf(state))) })),
  setAspect: (aspect) => set((state) => ({ ...remember(state), aspect })),
  setAspectMenuOpen: (aspectMenuOpen) => set({ aspectMenuOpen }),
  setActiveTool: (tool) => set((state) => ({ activeTool: state.activeTool === tool ? null : tool })),
  selectSegment: (id, seekTo) => {
    const segment = get().segments.find((item) => item.id === id)
    const overlay = segment?.kind === 'speech' || segment?.kind === 'heading'
    const playing = get().playing
    set({
      selectedId: id,
      activeTool: overlay ? (segment?.kind === 'heading' ? 'text' : 'captions') : get().activeTool,
      // Seeking while playing fights the preview clock and can freeze playback.
      currentTimeMs: seekTo && segment && !playing ? segment.startMs : get().currentTimeMs,
      caption: segment && segment.kind !== 'audio' && segment.kind !== 'gap' ? segment.text : get().caption,
      captionScale: segment?.style?.fontSize ?? get().captionScale,
      ...(overlay && segment?.kind === 'heading' ? { textShown: true } : {}),
      ...(overlay && segment?.kind === 'speech' ? { captionsShown: true } : {}),
    })
  },
  setCaption: (caption) => set({ caption }),
  updateSegmentText: (id, text) =>
    set((state) => ({
      segments: state.segments.map((segment) => (segment.id === id ? { ...segment, text } : segment)),
      caption: state.selectedId === id ? text : state.caption,
    })),
  setSegmentStyle: (id, patch) =>
    set((state) => {
      const segments = state.segments.map((segment) => {
        if (segment.id !== id) return segment
        const kind = segment.kind === 'heading' ? 'text' : 'caption'
        return { ...segment, style: { ...resolveStyle(segment.style, kind), ...patch } }
      })
      const styled = segments.find((segment) => segment.id === id)
      return {
        ...remember(state),
        segments,
        captionScale: styled?.style?.fontSize ?? state.captionScale,
      }
    }),
  addCaption: () =>
    set((state) => {
      const { startMs, endMs } = overlaySpan(state)
      const id = `caption-${crypto.randomUUID()}`
      const created: TranscriptSegment = {
        id,
        timeLabel: formatClock(startMs),
        startMs,
        endMs,
        kind: 'speech',
        text: '',
        style: { ...captionDefaults },
      }
      return {
        ...remember(state),
        segments: [...state.segments, created].sort((left, right) => left.startMs - right.startMs),
        selectedId: id,
        activeTool: 'captions',
        caption: '',
      }
    }),
  addText: () =>
    set((state) => {
      const { startMs, endMs } = overlaySpan(state)
      const id = `text-${crypto.randomUUID()}`
      const created: TranscriptSegment = {
        id,
        timeLabel: formatClock(startMs),
        startMs,
        endMs,
        kind: 'heading',
        text: '',
        style: { ...textDefaults },
      }
      return {
        ...remember(state),
        segments: [...state.segments, created].sort((left, right) => left.startMs - right.startMs),
        selectedId: id,
        activeTool: 'text',
        caption: '',
      }
    }),
  replaceCaptions: (lines) =>
    set((state) => {
      const speech = speechFromLines(lines)
      if (speech.length === 0) return state
      const segments = [...state.segments.filter((segment) => segment.kind !== 'speech'), ...speech].sort((left, right) => left.startMs - right.startMs)
      const first = speech[0]
      return {
        ...remember(state),
        segments,
        selectedId: first?.id ?? '',
        activeTool: 'captions',
        caption: first?.text ?? '',
      }
    }),
  removeOverlay: (id) =>
    set((state) => {
      const target = state.segments.find((segment) => segment.id === id)
      if (!target || (target.kind !== 'speech' && target.kind !== 'heading')) return state
      const segments = state.segments.filter((segment) => segment.id !== id)
      return {
        ...remember(state),
        segments,
        selectedId: state.selectedId === id ? neighborId(segments, target.kind, state.currentTimeMs) : state.selectedId,
      }
    }),
  placeSegment: (id, x, y) =>
    set((state) => ({
      segments: state.segments.map((segment) => {
        if (segment.id !== id) return segment
        const kind = segment.kind === 'heading' ? 'text' : 'caption'
        return { ...segment, style: { ...resolveStyle(segment.style, kind), x, y } }
      }),
    })),
  setSegmentTiming: (id, startMs, endMs) =>
    set((state) => {
      const target = state.segments.find((segment) => segment.id === id)
      if (!target || (target.kind !== 'speech' && target.kind !== 'heading')) return state
      if (target.startMs === startMs && target.endMs === endMs) return state
      return {
        segments: state.segments
          .map((segment) =>
            segment.id === id
              ? { ...segment, startMs, endMs, timeLabel: formatClock(startMs) }
              : segment,
          )
          .sort((left, right) => left.startMs - right.startMs),
      }
    }),
  commitSegments: (before) =>
    set((state) => {
      if (before === state.segments) return state
      return { past: [...state.past, { ...snap(state), segments: before }], future: [] }
    }),
  setQuery: (query) => set({ query }),
  setShowSpeakers: (showSpeakers) => set({ showSpeakers }),
  setFollowCaptions: (followCaptions) => set({ followCaptions }),
  toggleSpeaker: (speaker) =>
    set((state) => ({
      mutedSpeakers: state.mutedSpeakers.includes(speaker)
        ? state.mutedSpeakers.filter((name) => name !== speaker)
        : [...state.mutedSpeakers, speaker],
    })),
  setZoom: (zoom) => set({ zoom: Math.min(16, Math.max(1, zoom)) }),
  setBackground: (background) => set((state) => ({ ...remember(state), background })),
  setCaptionScale: (captionScale) => set({ captionScale }),
  setMusicVolume: (musicVolume) => set({ musicVolume }),
  setClipVolume: (groupId, volume) =>
    set((state) => ({
      clips: state.clips.map((clip) => (clip.groupId === groupId && clip.track === 'music' ? { ...clip, volume: Math.min(1, Math.max(0, volume)) } : clip)),
    })),
  deleteSelected: () =>
    set((state) => {
      const selected = state.segments.find((segment) => segment.id === state.selectedId)
      if (selected && (selected.kind === 'speech' || selected.kind === 'heading')) {
        const segments = state.segments.filter((segment) => segment.id !== selected.id)
        return {
          ...remember(state),
          segments,
          selectedId: neighborId(segments, selected.kind, state.currentTimeMs),
        }
      }
      if (state.mediaReady) {
        const groupId = groupAt(state.clips, state.currentTimeMs) ?? state.selectedGroupId
        if (!groupId) return state
        const clips = removeGroup(state.clips, groupId)
        const duration = sequenceEnd(clips)
        return {
          ...remember(state),
          clips,
          selectedGroupId: '',
          timelineLengthMs: Math.max(duration, state.timelineLengthMs),
          currentTimeMs: clampPlayhead(state.currentTimeMs, duration),
          playing: false,
        }
      }
      if (state.segments.length < 2) return state
      const segments = removeSegment(state.segments, state.selectedId)
      return { ...remember(state), segments, selectedId: segments[0]?.id ?? '' }
    }),
  splitSelected: () =>
    set((state) => {
      if (state.mediaReady) {
        const clips = splitAt(state.clips, state.currentTimeMs)
        if (clips.length === state.clips.length) return state
        const right = clips.find((clip) => clip.track === 'video' && clip.timelineStartMs === state.currentTimeMs)
        return { ...remember(state), clips, selectedGroupId: right?.groupId ?? state.selectedGroupId }
      }
      const segments = splitSegment(state.segments, state.selectedId, state.currentTimeMs)
      if (segments.length === state.segments.length) return state
      return { ...remember(state), segments }
    }),
  cutBeforePlayhead: () =>
    set((state) => {
      if (!state.mediaReady) return state
      const groupId = groupAt(state.clips, state.currentTimeMs) ?? state.selectedGroupId
      if (!groupId) return state
      const clips = cutBefore(state.clips, groupId, state.currentTimeMs)
      if (clips === state.clips) return state
      const start = Math.min(...clips.filter((clip) => clip.groupId === groupId).map((clip) => clip.timelineStartMs))
      return { ...remember(state), clips, currentTimeMs: start, selectedGroupId: groupId }
    }),
  appendMedia: (asset) =>
    set((state) => {
      const base = state.mediaReady ? state.clips : []
      const start = sequenceEnd(base)
      const clips = placeMedia(base, asset)
      return {
        ...remember(state),
        clips,
        mediaReady: true,
        timelineLengthMs: Math.max(state.timelineLengthMs, sequenceEnd(clips)),
        currentTimeMs: start,
        playing: false,
        projectName: asset.name,
        selectedGroupId: `group-${asset.assetId}-${start}`,
        segments: state.mediaReady ? state.segments : [],
        selectedId: state.mediaReady ? state.selectedId : '',
      }
    }),
  addMaterials: (incoming) =>
    set((state) => ({
      materials: [...state.materials, ...incoming.filter((item) => !state.materials.some((existing) => existing.id === item.id))],
    })),
  addGallery: (incoming) =>
    set((state) => ({
      gallery: [...incoming.filter((item) => !state.gallery.some((existing) => existing.url === item.url)), ...state.gallery],
    })),
  removeMaterial: (id) => set((state) => ({ materials: state.materials.filter((item) => item.id !== id) })),
  placeMaterials: (ids, requestedStartMs) =>
    set((state) => {
      let clips = state.mediaReady ? state.clips : []
      let start = state.mediaReady && clips.length > 0 ? requestedStartMs : 0
      let selectedGroupId = state.selectedGroupId
      let currentTimeMs = state.currentTimeMs
      let placed = false
      for (const id of ids) {
        const material = state.materials.find((item) => item.id === id)
        if (!material) continue
        const durationMs = material.kind === 'image' ? IMAGE_HOLD_MS : material.durationMs
        if (!durationMs) continue
        const before = new Set(clips.map((clip) => clip.id))
        clips = insertMedia(
          clips,
          {
            assetId: material.id,
            name: material.name,
            url: material.url,
            posterUrl: material.posterUrl,
            durationMs,
            peaks: material.peaks,
            kind: material.kind,
          },
          start,
        )
        const created = clips.find((clip) => (clip.track === 'video' || clip.track === 'image' || clip.track === 'music') && !before.has(clip.id))
        if (!created) continue
        if (!placed) {
          placed = true
          selectedGroupId = created.groupId
          currentTimeMs = created.timelineStartMs
        }
        start = created.timelineStartMs + created.durationMs
      }
      if (!placed) return state
      const normalized = migrateImageClips(clips)
      const first = state.materials.find((item) => item.id === ids[0])
      return {
        ...remember(state),
        clips: normalized,
        mediaReady: true,
        timelineLengthMs: Math.max(state.timelineLengthMs, sequenceEnd(normalized)),
        currentTimeMs,
        playing: false,
        projectName: state.projectName || first?.name || state.projectName,
        selectedGroupId,
        segments: state.mediaReady ? state.segments : [],
        selectedId: state.mediaReady ? state.selectedId : '',
      }
    }),
  commitClips: (before) =>
    set((state) => {
      const clips = migrateImageClips(state.clips)
      if (before === state.clips) return clips === state.clips ? state : { clips }
      return {
        clips,
        past: [...state.past, { ...snap(state), clips: before }],
        future: [],
      }
    }),
  loadRange: (asset, returnTo, words, options) =>
    set((state) => {
      const clips = placeRange(asset)
      const material: StudioMaterial = {
        id: asset.assetId,
        kind: 'video',
        name: asset.name,
        url: asset.url,
        durationMs: asset.durationMs,
        peaks: asset.peaks,
        posterUrl: null,
      }
      const materials = state.materials.some((item) => item.id === material.id)
        ? state.materials.map((item) => (item.id === material.id ? material : item))
        : [material, ...state.materials]
      const clipWords: ClipWords = {
        quote: words?.quote?.trim() ?? '',
        summary: words?.summary?.trim() ?? '',
        transcript: words?.transcript?.trim() ?? '',
      }
      return {
        ...remember(state),
        clips,
        materials,
        mediaReady: true,
        timelineLengthMs: asset.durationMs,
        currentTimeMs: 0,
        playing: false,
        aspect: '9:16',
        projectName: asset.name,
        selectedGroupId: clips[0]?.groupId ?? '',
        returnTo,
        segments: [],
        selectedId: '',
        clipWords,
        quoteSeed: options?.quoteSeed ?? null,
        activeTool: options?.openQuotes ? 'quotes' : state.activeTool,
      }
    }),
  seedQuote: (seed) => set({ quoteSeed: seed, activeTool: 'quotes' }),
  clearQuoteSeed: () => set({ quoteSeed: null }),
  setReturnTo: (returnTo) => set({ returnTo }),
  selectGroup: (selectedGroupId) => set({ selectedGroupId }),
  detachAudio: (groupId) =>
    set((state) => {
      const detached = detachAudio(state.clips, groupId)
      if (!detached) return state
      return { ...remember(state), clips: detached.clips, selectedGroupId: detached.audioGroupId }
    }),
  removeGaps: () =>
    set((state) => ({
      ...remember(state),
      segments: state.segments.filter((segment) => segment.kind !== 'gap'),
    })),
  addChapter: () => set((state) => ({ ...remember(state), chapters: splitLastChapter(state.chapters) })),
  undo: () =>
    set((state) => {
      const previous = state.past[state.past.length - 1]
      if (!previous) return state
      return {
        ...previous,
        past: state.past.slice(0, -1),
        future: [...state.future, snap(state)],
      }
    }),
  redo: () =>
    set((state) => {
      const next = state.future[state.future.length - 1]
      if (!next) return state
      return {
        ...next,
        future: state.future.slice(0, -1),
        past: [...state.past, snap(state)],
      }
    }),
}))

let aspectMenuTimer: ReturnType<typeof setTimeout> | undefined

export function revealAspectMenu(): void {
  if (aspectMenuTimer !== undefined) clearTimeout(aspectMenuTimer)
  useEditorStore.setState({ aspectMenuOpen: true })
}

export function concealAspectMenu(): void {
  if (aspectMenuTimer !== undefined) clearTimeout(aspectMenuTimer)
  aspectMenuTimer = setTimeout(() => {
    useEditorStore.setState({ aspectMenuOpen: false })
  }, 220)
}

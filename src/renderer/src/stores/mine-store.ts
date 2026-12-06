import { create } from 'zustand'
import { planNuggets, scanWindow } from '@renderer/data/nuggets'
import { formatClock } from '@renderer/lib/time'

export const categories = ['Auto-Detect', 'Sermon', 'Podcast', 'Interview', 'Lecture', 'Comedy', 'Motivational'] as const

export const durationChoices = [
  { label: '15 secs', sec: 15 },
  { label: '30 secs', sec: 30 },
  { label: '45 secs', sec: 45 },
  { label: '1 min', sec: 60 },
  { label: '1 min 30s', sec: 90 },
  { label: '2 mins', sec: 120 },
  { label: '3 mins', sec: 180 },
] as const

export interface MineSource {
  id: string
  name: string
  path: string
  url: string
  durationMs: number
  peaks: number[] | null
}

export interface LinkInspection {
  id: string
  title: string
  durationMs: number
  captions: boolean
}

export interface Nugget {
  id: string
  index: number
  startMs: number
  endMs: number
  title: string
  playable: boolean
  score?: number | null
  quote?: string
  summary?: string
  transcript?: string
  mediaPath?: string | null
  localVideoPath?: string | null
  localAudioPath?: string | null
  jobId?: string
}

export interface MineRun {
  id: string
  at: number
  sourceName: string
  nuggets: Nugget[]
}

export interface CreditSpend {
  id: string
  at: number
  delta: number
  balanceAfter: number
  reason: string
}

interface MineState {
  source: MineSource | null
  sourceMode: 'url' | 'file'
  category: (typeof categories)[number]
  clipCount: number
  minSec: number
  maxSec: number
  language: string
  nuggets: Nugget[]
  history: MineRun[]
  library: MineSource[]
  linkDraft: string
  inspection: LinkInspection | null
  rangeStartMs: number
  rangeEndMs: number
  skipIntro: boolean
  captionsEnabled: boolean
  notice: string | null
  credits: number
  creditLedger: CreditSpend[]
  timeSavedMs: number
  tourStep: number | null
  supportOpen: boolean
  reconnectOpen: boolean
  scheduleSeedId: string | null
  setClipCount: (clipCount: number) => void
  setMinSec: (minSec: number) => void
  setMaxSec: (maxSec: number) => void
  setLanguage: (language: string) => void
  setCategory: (category: (typeof categories)[number]) => void
  setSourceMode: (sourceMode: 'url' | 'file') => void
  setLinkDraft: (linkDraft: string) => void
  setInspection: (inspection: LinkInspection | null) => void
  setRangeStart: (rangeStartMs: number) => void
  setRangeEnd: (rangeEndMs: number) => void
  setSkipIntro: (skipIntro: boolean) => void
  setCaptionsEnabled: (captionsEnabled: boolean) => void
  setNotice: (notice: string | null) => void
  setSupportOpen: (supportOpen: boolean) => void
  setReconnectOpen: (reconnectOpen: boolean) => void
  setScheduleSeedId: (scheduleSeedId: string | null) => void
  startTour: () => void
  advanceTour: () => void
  rememberSource: (source: MineSource) => void
  selectSource: (source: MineSource) => void
  clearSource: () => void
  mine: (kind: 'nuggets' | 'sermon') => void
  logout: () => void
}

const opening = {
  source: null,
  sourceMode: 'url' as const,
  category: 'Auto-Detect' as const,
  clipCount: 12,
  minSec: 60,
  maxSec: 90,
  language: 'English',
  nuggets: [] as Nugget[],
  history: [] as MineRun[],
  library: [] as MineSource[],
  linkDraft: '',
  inspection: null,
  rangeStartMs: 0,
  rangeEndMs: 0,
  skipIntro: true,
  captionsEnabled: true,
  notice: null,
  credits: 14,
  creditLedger: [] as CreditSpend[],
  timeSavedMs: 0,
  tourStep: null,
  supportOpen: false,
  reconnectOpen: false,
  scheduleSeedId: null,
}

export function durationLabel(sec: number): string {
  return durationChoices.find((choice) => choice.sec === sec)?.label ?? `${sec} secs`
}

export function creditLabel(count: number): string {
  return count === 1 ? '1 Credit' : `${count} Credits`
}

export const useMineStore = create<MineState>((set, get) => ({
  ...opening,
  setClipCount: (clipCount) => set({ clipCount: Math.min(12, Math.max(1, Math.round(clipCount) || 1)) }),
  setMinSec: (minSec) => set((state) => ({ minSec, maxSec: Math.max(state.maxSec, minSec) })),
  setMaxSec: (maxSec) => set((state) => ({ maxSec: Math.max(maxSec, state.minSec) })),
  setLanguage: (language) => set({ language }),
  setCategory: (category) => set({ category }),
  setSourceMode: (sourceMode) => set({ sourceMode, notice: null }),
  setLinkDraft: (linkDraft) => set({ linkDraft, inspection: null, notice: null }),
  setInspection: (inspection) => set({ inspection, notice: null }),
  setRangeStart: (rangeStartMs) => set({ rangeStartMs }),
  setRangeEnd: (rangeEndMs) => set({ rangeEndMs }),
  setSkipIntro: (skipIntro) => set({ skipIntro }),
  setCaptionsEnabled: (captionsEnabled) => set({ captionsEnabled }),
  setNotice: (notice) => set({ notice }),
  setSupportOpen: (supportOpen) => set({ supportOpen }),
  setReconnectOpen: (reconnectOpen) => set({ reconnectOpen }),
  setScheduleSeedId: (scheduleSeedId) => set({ scheduleSeedId }),
  startTour: () => set({ tourStep: 0, supportOpen: false, reconnectOpen: false }),
  advanceTour: () =>
    set((state) => ({ tourStep: state.tourStep == null || state.tourStep >= 4 ? null : state.tourStep + 1 })),
  rememberSource: (source) =>
    set((state) => ({
      source,
      sourceMode: 'file',
      library: state.library.some((item) => item.path === source.path) ? state.library : [source, ...state.library],
      notice: null,
    })),
  selectSource: (source) => set({ source, sourceMode: 'file', nuggets: [], notice: null }),
  clearSource: () =>
    set((state) => ({
      source: null,
      linkDraft: '',
      inspection: null,
      rangeStartMs: 0,
      rangeEndMs: 0,
      notice: null,
      sourceMode: state.sourceMode,
    })),
  mine: (kind) => {
    const state = get()
    const duration = state.sourceMode === 'file' ? state.source?.durationMs : state.inspection?.durationMs
    if (!duration) {
      set({
        nuggets: [],
        notice:
          state.sourceMode === 'url'
            ? 'Scan the YouTube link before mining, or switch to Local file.'
            : 'Choose a video file before mining.',
      })
      return
    }
    if (state.credits < 1) {
      set({ notice: 'No mines remaining.' })
      return
    }
    const span = scanWindow(duration, state.rangeStartMs, state.rangeEndMs, state.skipIntro)
    if (!span) {
      set({ nuggets: [], notice: 'That scan range is shorter than one second. Widen it, or turn off the 10 minute skip.' })
      return
    }
    const plan = planNuggets(span.endMs - span.startMs, state.clipCount, state.minSec * 1000, state.maxSec * 1000)
    const playable = state.sourceMode === 'file' && state.source != null
    const label = kind === 'sermon' || state.category === 'Sermon' ? 'Sermon section' : 'Part'
    const nuggets = plan.map((item) => {
      const startMs = item.startMs + span.startMs
      const endMs = item.endMs + span.startMs
      return {
        id: `${state.source?.id ?? state.inspection?.id ?? 'clip'}-${startMs}`,
        index: item.index,
        startMs,
        endMs,
        playable,
        title: `${label} ${item.index} · ${formatClock(startMs)}–${formatClock(endMs)}`,
      }
    })
    const saved = nuggets.reduce((sum, item) => sum + (item.endMs - item.startMs), 0)
    const sourceName = state.sourceMode === 'file' ? (state.source?.name ?? 'Local file') : (state.inspection?.title ?? 'YouTube link')
    const balanceAfter = state.credits - 1
    set({
      nuggets,
      credits: balanceAfter,
      creditLedger: [
        { id: crypto.randomUUID(), at: Date.now(), delta: -1, balanceAfter, reason: `Cut · ${sourceName}` },
        ...state.creditLedger,
      ].slice(0, 40),
      timeSavedMs: state.timeSavedMs + saved,
      history: [
        {
          id: crypto.randomUUID(),
          at: Date.now(),
          sourceName,
          nuggets,
        },
        ...state.history,
      ],
      notice: playable
        ? null
        : 'These times come from the scanned length. Clipora does not download the YouTube file, so choose Local file to open a nugget in Studio.',
    })
  },
  logout: () => set({ ...opening, library: get().library }),
}))

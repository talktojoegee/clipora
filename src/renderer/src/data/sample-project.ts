import type { TypeStyle } from '@renderer/data/type-style'
import { formatClock } from '@renderer/lib/time'

export type AspectRatio = '9:16' | '1:1' | '16:9'
export type EditorTool =
  | 'brand'
  | 'layout'
  | 'track'
  | 'captions'
  | 'text'
  | 'uploads'
  | 'thumbnail'
  | 'quotes'
  | 'gallery'

export type SegmentKind = 'heading' | 'audio' | 'speech' | 'gap'

export interface TranscriptSegment {
  id: string
  timeLabel: string
  startMs: number
  endMs: number
  kind: SegmentKind
  speaker?: string
  text: string
  style?: TypeStyle
}

export interface TimelineChapter {
  id: string
  title: string
  startMs: number
  endMs: number
  color: string
}

export const DURATION_MS = 45 * 60 * 1000
export const TIMELINE_WINDOW_MS = 16_000
export const INITIAL_TIME_MS = 5_000
export const HERO_CAPTION = "Trust me, it's a\npiece of cake!"

export const SPEAKERS = {
  Kendall: '#8FE388',
  Joelle: '#E3C56B',
} as const

export const sampleSegments: TranscriptSegment[] = [
  {
    id: 'idea',
    timeLabel: '00:10',
    startMs: 0,
    endMs: 2_000,
    kind: 'heading',
    text: 'How to create the best podcast idea',
  },
  {
    id: 'intro-file',
    timeLabel: '03:17',
    startMs: 2_000,
    endMs: 3_500,
    kind: 'audio',
    text: "Kendall's podcast intro.mp3",
  },
  {
    id: 'kendall-open',
    timeLabel: '00:10',
    startMs: 3_500,
    endMs: 7_000,
    kind: 'speech',
    speaker: 'Kendall',
    text: 'Hey, Joelle, have you ever tried recording a podcast with Riverside? It seems like a breeze!',
  },
  {
    id: 'joelle',
    timeLabel: '00:22',
    startMs: 7_000,
    endMs: 10_000,
    kind: 'speech',
    speaker: 'Joelle',
    text: "Oh, I've heard good things! But is it really as easy as they say? I'm a bit tech-challenged.",
  },
  {
    id: 'gap',
    timeLabel: '00:10',
    startMs: 10_000,
    endMs: 12_000,
    kind: 'gap',
    text: '[5.2s]',
  },
  {
    id: 'kendall-cake',
    timeLabel: '00:38',
    startMs: 12_000,
    endMs: 16_000,
    kind: 'speech',
    speaker: 'Kendall',
    text: "Trust me, it's a piece of cake! Just sign up, invite guests, and hit record. No tech",
  },
]

export const sampleChapters: TimelineChapter[] = [
  { id: 'martech', title: "What's Martech", startMs: 0, endMs: 2_800, color: '#9aa0ac' },
  {
    id: 'role',
    title: 'The role of Martech in the world',
    startMs: 2_800,
    endMs: 8_600,
    color: '#c6e35a',
  },
  {
    id: 'evolution',
    title: 'Martech evolution',
    startMs: 8_600,
    endMs: 12_200,
    color: '#7d6cff',
  },
  {
    id: 'future',
    title: 'Future of Martech',
    startMs: 12_200,
    endMs: TIMELINE_WINDOW_MS,
    color: '#4aa0ff',
  },
]

export function segmentAt(segments: TranscriptSegment[], timeMs: number): TranscriptSegment | undefined {
  return segments.find((segment) => timeMs >= segment.startMs && timeMs < segment.endMs)
}

export function removeSegment(segments: TranscriptSegment[], id: string): TranscriptSegment[] {
  return segments.filter((segment) => segment.id !== id)
}

export function splitSegment(segments: TranscriptSegment[], id: string, atMs: number): TranscriptSegment[] {
  return segments.flatMap((segment) => {
    if (segment.id !== id || atMs <= segment.startMs + 250 || atMs >= segment.endMs - 250) return [segment]
    return [
      { ...segment, endMs: atMs },
      {
        ...segment,
        id: `${segment.id}-split-${atMs}`,
        startMs: atMs,
        timeLabel: formatClock(atMs),
      },
    ]
  })
}

export function splitLastChapter(chapters: TimelineChapter[]): TimelineChapter[] {
  const last = chapters[chapters.length - 1]
  if (!last) return chapters
  const midpoint = last.startMs + (last.endMs - last.startMs) / 2
  if (midpoint - last.startMs < 800) return chapters
  return [
    ...chapters.slice(0, -1),
    { ...last, endMs: midpoint },
    {
      id: `chapter-${midpoint}`,
      title: 'New chapter',
      startMs: midpoint,
      endMs: last.endMs,
      color: '#C084FC',
    },
  ]
}

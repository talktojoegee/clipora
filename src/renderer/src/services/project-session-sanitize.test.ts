import { projectSessionSaveSchema } from '@shared/schemas/project-session'
import { describe, expect, it } from 'vitest'
import { asMs, asTypeStyle, sanitizeClip } from './project-session-sanitize'

describe('project session sanitize', () => {
  it('rounds float playhead times to whole milliseconds', () => {
    expect(asMs(1_234.567)).toBe(1_235)
    expect(asMs(Number.NaN)).toBe(0)
  })

  it('clamps stamp-style radius so save schema accepts it', () => {
    expect(asTypeStyle({ radius: 999 })?.radius).toBe(80)
  })

  it('builds a save payload Zod accepts after playback floats', () => {
    const clip = sanitizeClip(
      {
        id: 'clip-1',
        groupId: 'group-1',
        assetId: 'asset-1',
        track: 'video',
        kind: 'video',
        name: 'The Morning Search.mp4',
        url: 'clipora-media://asset-1/video',
        posterUrl: null,
        timelineStartMs: 0.4,
        sourceStartMs: 12.2,
        durationMs: 5_000.7,
        peaks: null,
        volume: 1,
      },
      'asset:asset-1',
      null,
    )

    const parsed = projectSessionSaveSchema.safeParse({
      id: 'project-1',
      name: 'The Morning Search',
      session: {
        version: 1,
        aspect: '9:16',
        background: 'studio',
        captionScale: 1,
        caption: '',
        mediaReady: true,
        currentTimeMs: 1_482.333,
        timelineLengthMs: 12_500.1,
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
        musicVolume: 32,
        showSpeakers: true,
        followCaptions: true,
        mutedSpeakers: [],
        clipWords: { quote: '', summary: '', transcript: '' },
        clips: [clip],
        segments: [],
        chapters: [],
        materials: [],
        gallery: [],
      },
      assets: [
        {
          id: 'asset-1',
          kind: 'video',
          name: 'The Morning Search.mp4',
          extension: 'mp4',
          sourceAssetId: 'asset-1',
          durationMs: 5_001,
          peaks: null,
        },
      ],
    })

    // Floats in the raw session object still fail — sanitize before parse.
    expect(parsed.success).toBe(false)

    const cleaned = projectSessionSaveSchema.safeParse({
      id: 'project-1',
      name: 'The Morning Search',
      session: {
        version: 1,
        aspect: '9:16',
        background: 'studio',
        captionScale: 1,
        caption: '',
        mediaReady: true,
        currentTimeMs: asMs(1_482.333),
        timelineLengthMs: asMs(12_500.1),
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
        musicVolume: 32,
        showSpeakers: true,
        followCaptions: true,
        mutedSpeakers: [],
        clipWords: { quote: '', summary: '', transcript: '' },
        clips: [clip],
        segments: [],
        chapters: [],
        materials: [],
        gallery: [],
      },
      assets: [
        {
          id: 'asset-1',
          kind: 'video',
          name: 'The Morning Search.mp4',
          extension: 'mp4',
          sourceAssetId: 'asset-1',
          durationMs: 5_001,
          peaks: null,
        },
      ],
    })

    expect(cleaned.success).toBe(true)
    expect(clip.timelineStartMs).toBe(0)
    expect(clip.sourceStartMs).toBe(12)
    expect(clip.durationMs).toBe(5_001)
  })
})

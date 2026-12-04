import { z } from 'zod'

const peaksSchema = z.array(z.number().min(0).max(1)).max(400).nullable()

const typeStyleSchema = z
  .object({
    fontFamily: z.string().max(120),
    fontSize: z.number().min(6).max(200),
    bold: z.boolean(),
    italic: z.boolean(),
    underline: z.boolean(),
    strike: z.boolean(),
    align: z.enum(['left', 'center', 'right']),
    color: z.string().max(40),
    background: z.string().max(40),
    letterSpacing: z.number().min(-10).max(40),
    uppercase: z.boolean(),
    radius: z.number().min(0).max(80),
    fillOpacity: z.number().min(0).max(100),
    borderColor: z.string().max(40),
    borderWidth: z.number().min(0).max(24),
    borderOpacity: z.number().min(0).max(100),
    x: z.number().min(0).max(100),
    y: z.number().min(0).max(100),
  })
  .partial()
  .strict()

const segmentSchema = z
  .object({
    id: z.string().min(1).max(120),
    timeLabel: z.string().max(40),
    startMs: z.number().int().min(0).max(86_400_000),
    endMs: z.number().int().min(0).max(86_400_000),
    kind: z.enum(['heading', 'audio', 'speech', 'gap']),
    speaker: z.string().max(80).optional(),
    text: z.string().max(8_000),
    style: typeStyleSchema.optional(),
  })
  .strict()

const chapterSchema = z
  .object({
    id: z.string().min(1).max(120),
    title: z.string().max(200),
    startMs: z.number().int().min(0).max(86_400_000),
    endMs: z.number().int().min(0).max(86_400_000),
    color: z.string().max(40),
  })
  .strict()

const clipSchema = z
  .object({
    id: z.string().min(1).max(160),
    groupId: z.string().min(1).max(160),
    assetId: z.string().min(1).max(120),
    track: z.enum(['video', 'image', 'audio', 'music']),
    kind: z.enum(['video', 'image', 'audio']),
    name: z.string().min(1).max(240),
    url: z.string().min(1).max(4_096),
    posterUrl: z.string().max(4_096).nullable(),
    timelineStartMs: z.number().int().min(0).max(86_400_000),
    sourceStartMs: z.number().int().min(0).max(86_400_000),
    durationMs: z.number().int().min(1).max(86_400_000),
    peaks: peaksSchema,
    volume: z.number().min(0).max(1),
  })
  .strict()

const materialSchema = z
  .object({
    id: z.string().min(1).max(120),
    kind: z.enum(['video', 'image', 'audio']),
    name: z.string().min(1).max(240),
    url: z.string().min(1).max(4_096),
    durationMs: z.number().int().min(0).max(86_400_000).nullable(),
    peaks: peaksSchema,
    posterUrl: z.string().max(4_096).nullable(),
  })
  .strict()

const assetFileSchema = z
  .object({
    id: z.string().min(1).max(120),
    kind: z.enum(['video', 'image', 'audio']),
    name: z.string().min(1).max(240),
    relativePath: z.string().min(1).max(400),
    durationMs: z.number().int().min(0).max(86_400_000).nullable(),
    peaks: peaksSchema,
  })
  .strict()

const assetWriteSchema = z
  .object({
    id: z.string().min(1).max(120),
    kind: z.enum(['video', 'image', 'audio']),
    name: z.string().min(1).max(240),
    extension: z.string().regex(/^[a-z0-9]{1,8}$/i).max(8),
    sourceAssetId: z.string().min(1).max(120).optional(),
    dataBase64: z.string().min(1).max(40_000_000).optional(),
    durationMs: z.number().int().min(0).max(86_400_000).nullable().optional(),
    peaks: peaksSchema.optional(),
  })
  .strict()
  .refine((value) => Boolean(value.sourceAssetId || value.dataBase64), {
    message: 'Each asset needs a local file or image data.',
  })

export const projectSessionDocumentSchema = z
  .object({
    version: z.literal(1),
    projectId: z.string().min(1),
    projectName: z.string().min(1).max(120),
    aspect: z.enum(['9:16', '1:1', '16:9']),
    background: z.enum(['studio', 'plain', 'night']),
    captionScale: z.number().min(0.5).max(3),
    caption: z.string().max(4_000),
    mediaReady: z.boolean(),
    currentTimeMs: z.number().int().min(0).max(86_400_000),
    timelineLengthMs: z.number().int().min(0).max(86_400_000),
    zoom: z.number().min(1).max(16),
    videoShown: z.boolean(),
    imageShown: z.boolean(),
    audioShown: z.boolean(),
    captionsShown: z.boolean(),
    textShown: z.boolean(),
    videoMuted: z.boolean(),
    audioMuted: z.boolean(),
    musicShown: z.boolean(),
    musicMuted: z.boolean(),
    musicVolume: z.number().min(0).max(100),
    showSpeakers: z.boolean(),
    followCaptions: z.boolean(),
    mutedSpeakers: z.array(z.string().max(80)).max(40),
    clipWords: z
      .object({
        quote: z.string().max(20_000),
        summary: z.string().max(20_000),
        transcript: z.string().max(200_000),
      })
      .strict(),
    clips: z.array(clipSchema).max(400),
    segments: z.array(segmentSchema).max(4_000),
    chapters: z.array(chapterSchema).max(200),
    materials: z.array(materialSchema).max(200),
    gallery: z.array(materialSchema).max(200),
    assets: z.array(assetFileSchema).max(200),
  })
  .strict()

export const projectSessionSaveSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().trim().min(1).max(120),
    session: projectSessionDocumentSchema.omit({ assets: true, projectId: true, projectName: true }),
    assets: z.array(assetWriteSchema).max(200),
  })
  .strict()

export type ProjectSessionDocument = z.infer<typeof projectSessionDocumentSchema>
export type ProjectSessionSaveInput = z.infer<typeof projectSessionSaveSchema>

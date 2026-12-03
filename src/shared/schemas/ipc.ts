import { z } from 'zod'

export const emptyInputSchema = z.union([z.undefined(), z.null(), z.object({}).strict()])

export const openSupportSchema = z
  .object({
    apiBase: z.string().min(1).max(200),
  })
  .strict()

export const revealInFolderSchema = z
  .object({
    path: z.string().trim().min(1).max(4_096),
  })
  .strict()

export const mediaDialogSchema = z.union([
  z.undefined(),
  z.null(),
  z.object({}).strict(),
  z
    .object({
      accept: z.enum(['video', 'media']),
    })
    .strict(),
])

export const preferencesSchema = z
  .object({
    sidebarCollapsed: z.boolean(),
    lastOpenedProjectId: z.string().min(1).nullable(),
    theme: z.literal('dark'),
  })
  .strict()

export const preferencesPatchSchema = z
  .object({
    sidebarCollapsed: z.boolean().optional(),
    lastOpenedProjectId: z.string().min(1).nullable().optional(),
  })
  .strict()

export const projectSummarySchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    status: z.enum(['draft', 'processing', 'ready', 'failed', 'archived']),
    sourceDurationMs: z.number().int().nonnegative().nullable(),
    clipCount: z.number().int().nonnegative(),
    storagePath: z.string().min(1).nullable(),
    archivedAt: z.number().int().nullable(),
    createdAt: z.number().int(),
    updatedAt: z.number().int(),
  })
  .strict()

export const projectListQuerySchema = z.union([
  z.undefined(),
  z.null(),
  z
    .object({
      query: z.string().max(200).optional(),
      status: z.enum(['active', 'archived', 'all']).optional(),
      sort: z.enum(['updated', 'created', 'name']).optional(),
    })
    .strict(),
])

export const projectCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
  })
  .strict()

export const projectRenameSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().trim().min(1).max(120),
  })
  .strict()

export const projectIdSchema = z
  .object({
    id: z.string().min(1),
  })
  .strict()

export const mediaPrepareSchema = z
  .object({
    paths: z.array(z.string().min(1)).min(1).max(12),
  })
  .strict()

export const captionsGenerateSchema = z
  .object({
    assetId: z.string().uuid(),
    apiBase: z.string().trim().url().max(200),
    token: z.string().trim().min(20).max(4000),
  })
  .strict()

export const spokenLineSchema = z
  .object({
    startMs: z.number().int().nonnegative(),
    endMs: z.number().int().positive(),
    text: z.string().min(1).max(2000),
    speaker: z.string().max(40),
  })
  .strict()

export const spokenLinesSchema = z.array(spokenLineSchema).max(2000)

export const youtubeInspectSchema = z
  .object({
    url: z.string().trim().min(1).max(500),
  })
  .strict()

export const youtubeInspectionSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    durationMs: z.number().int().positive(),
    captions: z.boolean(),
  })
  .strict()

export const preparedMediaSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    path: z.string().min(1),
    sizeBytes: z.number().int().nonnegative(),
    url: z.string().min(1),
    durationMs: z.number().int().positive().nullable(),
    peaks: z.array(z.number().min(0).max(1)).nullable(),
    kind: z.enum(['video', 'image', 'audio']),
  })
  .strict()

export const selectedMediaFileSchema = z
  .object({
    path: z.string().min(1),
    name: z.string().min(1),
    sizeBytes: z.number().int().nonnegative(),
    extension: z.string(),
  })
  .strict()

export const videoSelectionSchema = z
  .object({
    canceled: z.boolean(),
    files: z.array(selectedMediaFileSchema),
  })
  .strict()

export const ipcErrorSchema = z
  .object({
    code: z.enum(['invalid-payload', 'handler-failed', 'unavailable']),
    message: z.string().min(1),
  })
  .strict()

export const obsConnectSchema = z
  .object({
    host: z.string().trim().min(1).max(253),
    port: z.number().int().min(1).max(65535),
    password: z.string().max(500),
  })
  .strict()

export const obsOptionsSchema = z
  .object({
    openStudioOnStop: z.boolean(),
  })
  .strict()

export const saveBytesSchema = z
  .object({
    suggestedName: z.string().trim().min(1).max(180),
    dataBase64: z.string().min(1).max(24_000_000),
  })
  .strict()

export const exportCutSchema = z
  .object({
    assetId: z.string().trim().min(1).max(80),
    suggestedName: z.string().trim().min(1).max(180),
    sourceStartMs: z.number().int().min(0).max(86_400_000),
    durationMs: z.number().int().min(200).max(86_400_000),
  })
  .strict()

const msInt = z.preprocess((value) => {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? Math.round(n) : value
}, z.number().int().min(0).max(86_400_000))

const pxInt = z.preprocess((value) => {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? Math.round(n) : value
}, z.number().int().min(0).max(3840))

const sizeInt = z.preprocess((value) => {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? Math.round(n) : value
}, z.number().int().min(320).max(3840))

export const composeOverlaySchema = z
  .object({
    dataBase64: z.string().min(1).max(24_000_000),
    x: pxInt,
    y: pxInt,
    startMs: msInt,
    endMs: msInt,
  })
  .strict()

export const composeMusicSchema = z
  .object({
    assetId: z.string().trim().min(1).max(80),
    delayMs: msInt,
    sourceStartMs: msInt,
    durationMs: z.preprocess((value) => {
      const n = typeof value === 'number' ? value : Number(value)
      return Number.isFinite(n) ? Math.round(n) : value
    }, z.number().int().min(200).max(86_400_000)),
    volume: z.preprocess((value) => {
      const n = typeof value === 'number' ? value : Number(value)
      if (!Number.isFinite(n)) return value
      return Math.min(1, Math.max(0, n))
    }, z.number().min(0).max(1)),
  })
  .strict()

export const composeCutSchema = z
  .object({
    assetId: z.string().trim().min(1).max(80),
    suggestedName: z.string().trim().min(1).max(180),
    sourceStartMs: msInt,
    durationMs: z.preprocess((value) => {
      const n = typeof value === 'number' ? value : Number(value)
      return Number.isFinite(n) ? Math.round(n) : value
    }, z.number().int().min(200).max(86_400_000)),
    width: sizeInt,
    height: sizeInt,
    muteDialogue: z.boolean(),
    overlays: z.array(composeOverlaySchema).max(80),
    music: composeMusicSchema.optional(),
  })
  .strict()

export const writeLibrarySchema = z
  .object({
    batchId: z.string().trim().min(1).max(80),
    fileName: z.string().trim().min(1).max(180),
    text: z.string().max(500_000).optional(),
    dataBase64: z.string().min(1).max(24_000_000).optional(),
  })
  .strict()
  .refine((value) => Boolean(value.text != null || value.dataBase64), { message: 'Provide text or file bytes.' })

export const saveRemoteSchema = z
  .object({
    batchId: z.string().trim().min(1).max(80),
    fileName: z.string().trim().min(1).max(180),
    url: z.string().trim().url().max(2000),
  })
  .strict()

export const extractAudioSchema = z
  .object({
    batchId: z.string().trim().min(1).max(80),
    fileName: z.string().trim().min(1).max(180),
    sourcePath: z.string().trim().min(1).max(1000),
  })
  .strict()

export const libraryFileSchema = z
  .object({
    path: z.string().min(1),
  })
  .strict()

export const savedFileSchema = z
  .object({
    path: z.string().min(1).nullable(),
  })
  .strict()

export const obsStatusSchema = z
  .object({
    connected: z.boolean(),
    obsVersion: z.string().nullable(),
    webSocketVersion: z.string().nullable(),
    recordDirectory: z.string().nullable(),
    recording: z.boolean(),
    scenes: z.array(z.string()),
    currentScene: z.string().nullable(),
    openStudioOnStop: z.boolean(),
    message: z.string().nullable(),
  })
  .strict()

export type Preferences = z.infer<typeof preferencesSchema>
export type PreferencesPatch = z.infer<typeof preferencesPatchSchema>
export type ProjectSummary = z.infer<typeof projectSummarySchema>
export type ProjectListQuery = z.infer<typeof projectListQuerySchema>
export type ProjectCreateInput = z.infer<typeof projectCreateSchema>
export type ProjectRenameInput = z.infer<typeof projectRenameSchema>
export type ProjectIdInput = z.infer<typeof projectIdSchema>
export type PreparedMedia = z.infer<typeof preparedMediaSchema>
export type YoutubeInspection = z.infer<typeof youtubeInspectionSchema>
export type SelectedMediaFile = z.infer<typeof selectedMediaFileSchema>
export type VideoSelection = z.infer<typeof videoSelectionSchema>
export type IpcError = z.infer<typeof ipcErrorSchema>
export type ObsStatus = z.infer<typeof obsStatusSchema>
export type ObsConnectInput = z.infer<typeof obsConnectSchema>
export type SpokenLine = z.infer<typeof spokenLineSchema>

export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: IpcError }

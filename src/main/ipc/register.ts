import { existsSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, extname, join, resolve } from 'node:path'
import { app, clipboard, dialog, shell, type BrowserWindow, type OpenDialogOptions, type SaveDialogOptions, safeStorage } from 'electron'
import { IpcChannels } from '@shared/constants/ipc'
import { APP_NAME, AUDIO_EXTENSIONS, IMAGE_EXTENSIONS, VIDEO_EXTENSIONS } from '@shared/constants/app'
import {
  emptyInputSchema,
  openSupportSchema,
  revealInFolderSchema,
  mediaDialogSchema,
  preferencesPatchSchema,
  projectCreateSchema,
  projectIdSchema,
  projectListQuerySchema,
  projectRenameSchema,
  mediaPrepareSchema,
  prepareCutUploadSchema,
  captionsGenerateSchema,
  spokenLinesSchema,
  youtubeInspectSchema,
  saveBytesSchema,
  exportCutSchema,
  composeCutSchema,
  writeLibrarySchema,
  saveRemoteSchema,
  extractAudioSchema,
  libraryFileSchema,
  obsConnectSchema,
  obsOptionsSchema,
  socialConnectSchema,
  socialDisconnectSchema,
  socialOpenUploadSchema,
  socialPublishSchema,
  socialPublisherAppSchema,
  loginItemSchema,
  secretValueSchema,
  appNotifySchema,
} from '@shared/schemas/ipc'
import type { AppInfo } from '@shared/types/desktop'
import {
  archiveProject,
  createProject,
  deleteProject,
  duplicateProject,
  listProjects,
  loadSession,
  renameProject,
  restoreProject,
  saveSession,
} from '../database/projects'
import { disconnectSocialAccount, listSocialAccounts, saveSocialAccountTokens } from '../database/social-accounts'
import { projectSessionSaveSchema } from '@shared/schemas/project-session'
import { isScheduleDestination, socialUploadUrl } from '../services/social/upload-urls'
import { connectPlatformOAuth } from '../services/social/oauth/connect'
import { listPublisherStatus, savePublisherApp } from '../services/social/publisher-apps'
import { publishToConnectedAccounts } from '../services/social/publish'
import {
  getActivationKey,
  getObsPassword,
  setActivationKey,
  setObsPassword,
} from '../services/settings-secrets'
import { cliporaNotify, setNotifyBroadcast } from '../services/notify'
import { readPreferences, writePreferences, type AppDatabase } from '../database/preferences'
import { createCredentialStore } from '../platform/credential-store'
import { selectVideos } from '../services/dialog/select-videos'
import { thisDevice } from '../platform/device-label'
import { inspectFfmpeg } from '../services/media/ffmpeg-service'
import { probeDuration, probePeaks } from '../services/media/media-probe'
import { importedFilePath, mediaKind, registerImportedFile } from '../services/media/media-protocol'
import {
  copySourceFile,
  needsCutUploadConvert,
  safeDownloadName,
  withTempOverlayDir,
  writeBase64File,
  writeComposedFile,
  writeCutUploadMp4,
  writeTrimmedFile,
} from '../services/media/save-export'
import { extractAudioToLibrary, removeLibraryPath, saveRemoteToLibrary, writeLibraryBytes, writeLibraryText } from '../services/media/cut-library'
import { extractSpeech } from '../services/captions/extract-speech'
import { inspectYoutubeUrl } from '../services/media/youtube-inspect'
import { obsSession } from '../services/obs/obs-session'
import { readMachineIdentity } from '../platform/machine-identity'
import { handleIpc } from './handle'

export interface IpcRuntime {
  getInfo: () => AppInfo
  database: AppDatabase | null
  projectsRoot: string
  getWindow: () => BrowserWindow | null
}

async function chooseSavePath(runtime: IpcRuntime, fileName: string, extension: string): Promise<string | null> {
  const options: SaveDialogOptions = {
    defaultPath: join(runtime.getInfo().paths.videos, fileName),
    filters: [{ name: extension.toUpperCase(), extensions: [extension] }],
  }
  const parent = runtime.getWindow()
  const result = parent ? await dialog.showSaveDialog(parent, options) : await dialog.showSaveDialog(options)
  return result.canceled || !result.filePath ? null : result.filePath
}

export function registerIpc(runtime: IpcRuntime): void {
  setNotifyBroadcast((payload) => {
    const win = runtime.getWindow()
    if (!win || win.isDestroyed()) return
    win.webContents.send(IpcChannels.appToast, payload)
  })

  handleIpc(IpcChannels.appGetInfo, emptyInputSchema, () => {
    const info = runtime.getInfo()
    const credentials = createCredentialStore(info.platform, safeStorage)
    return {
      ...info,
      credentials: {
        backend: credentials.backend,
        encryptionAvailable: credentials.isAvailable(),
        message: credentials.message,
      },
    }
  })

  handleIpc(IpcChannels.appMachine, emptyInputSchema, () => readMachineIdentity(process.platform))

  handleIpc(IpcChannels.appOpenSupport, openSupportSchema, async (input) => {
    let origin: string
    try {
      const url = new URL(input.apiBase)
      if ((url.protocol !== 'http:' && url.protocol !== 'https:') || url.username || url.password) {
        throw new Error('Support could not be opened.')
      }
      origin = url.origin
    } catch {
      throw new Error('Support could not be opened.')
    }
    await shell.openExternal(`${origin}/api/support/whatsapp`)
    return { opened: true as const }
  })

  handleIpc(IpcChannels.appRevealInFolder, revealInFolderSchema, ({ path }) => {
    const target = resolve(path)
    if (!existsSync(target)) throw new Error('That file is no longer on this computer.')
    shell.showItemInFolder(target)
    return { revealed: true as const }
  })

  handleIpc(IpcChannels.appLoginItemGet, emptyInputSchema, () => {
    const settings = app.getLoginItemSettings()
    return { openAtLogin: settings.openAtLogin }
  })

  handleIpc(IpcChannels.appLoginItemSet, loginItemSchema, ({ openAtLogin }) => {
    app.setLoginItemSettings({ openAtLogin })
    return { openAtLogin: app.getLoginItemSettings().openAtLogin }
  })

  handleIpc(IpcChannels.appNotify, appNotifySchema, ({ title, body }) => {
    const shown = cliporaNotify(title, body, () => {
      const win = runtime.getWindow()
      if (!win || win.isDestroyed()) return
      if (win.isMinimized()) win.restore()
      win.show()
      win.focus()
    })
    return { shown, toast: true as const }
  })

  handleIpc(IpcChannels.settingsObsPasswordGet, emptyInputSchema, () => {
    const value = getObsPassword()
    return { value, saved: value.length > 0 }
  })

  handleIpc(IpcChannels.settingsObsPasswordSet, secretValueSchema, ({ value }) => {
    setObsPassword(value)
    return { saved: true as const }
  })

  handleIpc(IpcChannels.settingsActivationGet, emptyInputSchema, () => {
    const key = getActivationKey()
    if (!key) return { hint: null, saved: false }
    const hint = key.length <= 8 ? key : `${key.slice(0, 3)}…${key.slice(-4)}`
    return { hint, saved: true }
  })

  handleIpc(IpcChannels.settingsActivationSet, secretValueSchema, ({ value }) => {
    const hint = setActivationKey(value)
    return { hint: hint || null, saved: Boolean(hint) }
  })

  handleIpc(IpcChannels.preferencesGet, emptyInputSchema, () => {
    if (!runtime.database) throw new Error('The local database is unavailable.')
    return readPreferences(runtime.database)
  })

  handleIpc(IpcChannels.preferencesSet, preferencesPatchSchema, (patch) => {
    if (!runtime.database) throw new Error('The local database is unavailable.')
    return writePreferences(runtime.database, patch)
  })

  handleIpc(IpcChannels.projectsList, projectListQuerySchema, (query) => {
    if (!runtime.database) throw new Error('The local database is unavailable.')
    return listProjects(runtime.database, query)
  })

  handleIpc(IpcChannels.projectsCreate, projectCreateSchema, ({ name }) => {
    if (!runtime.database) throw new Error('The local database is unavailable.')
    return createProject(runtime.database, runtime.projectsRoot, name)
  })

  handleIpc(IpcChannels.projectsRename, projectRenameSchema, ({ id, name }) => {
    if (!runtime.database) throw new Error('The local database is unavailable.')
    return renameProject(runtime.database, id, name)
  })

  handleIpc(IpcChannels.projectsDuplicate, projectIdSchema, ({ id }) => {
    if (!runtime.database) throw new Error('The local database is unavailable.')
    return duplicateProject(runtime.database, runtime.projectsRoot, id)
  })

  handleIpc(IpcChannels.projectsArchive, projectIdSchema, ({ id }) => {
    if (!runtime.database) throw new Error('The local database is unavailable.')
    return archiveProject(runtime.database, id)
  })

  handleIpc(IpcChannels.projectsRestore, projectIdSchema, ({ id }) => {
    if (!runtime.database) throw new Error('The local database is unavailable.')
    return restoreProject(runtime.database, id)
  })

  handleIpc(IpcChannels.projectsDelete, projectIdSchema, ({ id }) => {
    if (!runtime.database) throw new Error('The local database is unavailable.')
    return deleteProject(runtime.database, runtime.projectsRoot, id)
  })

  handleIpc(IpcChannels.projectsSaveSession, projectSessionSaveSchema, (input) => {
    if (!runtime.database) throw new Error('The local database is unavailable.')
    return saveSession(runtime.database, input)
  })

  handleIpc(IpcChannels.projectsLoadSession, projectIdSchema, ({ id }) => {
    if (!runtime.database) throw new Error('The local database is unavailable.')
    return loadSession(runtime.database, id)
  })

  handleIpc(IpcChannels.dialogOpenVideos, mediaDialogSchema, (input) => {
    const accept = input && 'accept' in input ? input.accept : 'video'
    const media = accept === 'media'
    return selectVideos({
      showOpenDialog: async () => {
        const options: OpenDialogOptions = {
          title: media ? 'Import videos, images, and audio' : 'Import videos',
          properties: ['openFile', 'multiSelections'],
          filters: [
            {
              name: media ? 'Video, image, and audio' : 'Video',
              extensions: media ? [...VIDEO_EXTENSIONS, ...IMAGE_EXTENSIONS, ...AUDIO_EXTENSIONS] : [...VIDEO_EXTENSIONS],
            },
          ],
        }
        const parent = runtime.getWindow()
        const result = parent ? await dialog.showOpenDialog(parent, options) : await dialog.showOpenDialog(options)
        return { canceled: result.canceled, filePaths: result.filePaths }
      },
    })
  })

  handleIpc(IpcChannels.mediaPrepare, mediaPrepareSchema, async ({ paths }) => {
    const tools = inspectFfmpeg()
    const prepared = []
    for (const filePath of paths) {
      const kind = mediaKind(filePath)
      if (!kind) throw new Error('Choose a video (MP4, MOV, MKV, WebM, AVI, or M4V), an image (PNG, JPG, WEBP, or GIF), or an MP3.')
      if (!existsSync(filePath)) throw new Error(`That file is no longer on ${thisDevice()}.`)
      const registered = registerImportedFile(filePath)
      if (!registered) throw new Error(`That file is no longer on ${thisDevice()}.`)
      const stats = statSync(filePath)
      const [durationMs, peaks] =
        kind === 'image'
          ? [null, null]
          : await Promise.all([probeDuration(tools.ffprobePath, filePath), probePeaks(tools.ffmpegPath, filePath)])
      prepared.push({
        id: registered.id,
        name: basename(filePath),
        path: filePath,
        sizeBytes: stats.size,
        url: registered.url,
        durationMs,
        peaks,
        kind,
      })
    }
    return prepared
  })

  handleIpc(IpcChannels.mediaPrepareCutUpload, prepareCutUploadSchema, async ({ path }) => {
    if (!existsSync(path)) throw new Error(`That file is no longer on ${thisDevice()}.`)
    const kind = mediaKind(path)
    if (kind !== 'video') throw new Error('Choose a video file before starting the cut.')
    const tools = inspectFfmpeg()
    if (needsCutUploadConvert(path) && !tools.ffmpegPath) {
      throw new Error(
        `FFmpeg is missing from this Clipora install, so MKV and other containers cannot be converted for the cut. Reinstall Clipora, or use an MP4, MOV, or WebM file.`,
      )
    }
    const converted = await writeCutUploadMp4(tools.ffmpegPath ?? '', path)
    const registered = registerImportedFile(converted.path)
    if (!registered) throw new Error('The converted recording could not be opened. Nothing was started.')
    return {
      path: converted.path,
      name: converted.name,
      url: registered.url,
      converted: converted.converted,
    }
  })

  handleIpc(IpcChannels.mediaInspectUrl, youtubeInspectSchema, ({ url }) => inspectYoutubeUrl(url))

  handleIpc(IpcChannels.mediaSaveBytes, saveBytesSchema, async ({ suggestedName, dataBase64 }) => {
    const extension = extname(suggestedName).replace(/^\./, '') || 'png'
    const path = await chooseSavePath(runtime, safeDownloadName(suggestedName, extension), extension)
    if (!path) return { path: null }
    await writeBase64File(path, dataBase64)
    return { path }
  })

  handleIpc(IpcChannels.mediaExportCut, exportCutSchema, async ({ assetId, suggestedName, sourceStartMs, durationMs }) => {
    const source = importedFilePath(assetId)
    if (!source) throw new Error(`That file is no longer on ${thisDevice()}. Nothing was saved.`)
    const kind = mediaKind(source)
    if (!kind) throw new Error('That file cannot be saved.')
    const extension = kind === 'image' ? extname(source).replace(/^\./, '') || 'png' : kind === 'audio' ? 'mp3' : 'mp4'
    const path = await chooseSavePath(runtime, safeDownloadName(suggestedName, extension), extension)
    if (!path) return { path: null }
    if (kind === 'image') {
      await copySourceFile(source, path)
      return { path }
    }
    const tools = inspectFfmpeg()
    if (!tools.ffmpegPath) throw new Error('FFmpeg is missing from this Clipora install, so this cut cannot be written. Reinstall Clipora.')
    await writeTrimmedFile(tools.ffmpegPath, source, path, sourceStartMs, durationMs, kind === 'audio' ? 'audio' : 'video')
    return { path }
  })

  handleIpc(IpcChannels.mediaComposeCut, composeCutSchema, async (input) => {
    const source = importedFilePath(input.assetId)
    if (!source) throw new Error(`That file is no longer on ${thisDevice()}. Nothing was saved.`)
    const kind = mediaKind(source)
    if (kind !== 'video') throw new Error('Only a video cut can be composed with brand and captions.')
    const tools = inspectFfmpeg()
    if (!tools.ffmpegPath) throw new Error('FFmpeg is missing from this Clipora install, so this cut cannot be written. Reinstall Clipora.')

    let musicPath: string | undefined
    if (input.music) {
      musicPath = importedFilePath(input.music.assetId) ?? undefined
      if (!musicPath) throw new Error(`The music file is no longer on ${thisDevice()}. Nothing was saved.`)
    }

    const path = await chooseSavePath(runtime, safeDownloadName(input.suggestedName, 'mp4'), 'mp4')
    if (!path) return { path: null }

    await withTempOverlayDir(async (dir) => {
      const overlays = []
      for (const [index, overlay] of input.overlays.entries()) {
        const overlayPath = join(dir, `overlay-${index}.png`)
        await writeBase64File(overlayPath, overlay.dataBase64)
        overlays.push({
          path: overlayPath,
          x: overlay.x,
          y: overlay.y,
          startMs: overlay.startMs,
          endMs: overlay.endMs,
        })
      }
      await writeComposedFile(tools.ffmpegPath!, {
        videoPath: source,
        outputPath: path,
        sourceStartMs: input.sourceStartMs,
        durationMs: input.durationMs,
        width: input.width,
        height: input.height,
        muteDialogue: input.muteDialogue,
        overlays,
        music: input.music && musicPath
          ? {
              path: musicPath,
              delayMs: input.music.delayMs,
              sourceStartMs: input.music.sourceStartMs,
              durationMs: input.music.durationMs,
              volume: input.music.volume,
            }
          : undefined,
      })
    })
    return { path }
  })

  const cliporaRoot = dirname(runtime.projectsRoot)

  handleIpc(IpcChannels.mediaWriteLibrary, writeLibrarySchema, async ({ batchId, fileName, text, dataBase64 }) => {
    if (dataBase64) {
      const path = await writeLibraryBytes(cliporaRoot, batchId, fileName, dataBase64)
      return { path }
    }
    const path = await writeLibraryText(cliporaRoot, batchId, fileName, text ?? '')
    return { path }
  })

  handleIpc(IpcChannels.mediaSaveRemote, saveRemoteSchema, async ({ batchId, fileName, url }) => {
    const parsed = new URL(url)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error(`This cut could not be downloaded to ${thisDevice()}.`)
    }
    const path = await saveRemoteToLibrary(cliporaRoot, batchId, fileName, url)
    return { path }
  })

  handleIpc(IpcChannels.mediaExtractAudio, extractAudioSchema, async ({ batchId, fileName, sourcePath }) => {
    const tools = inspectFfmpeg()
    if (!tools.ffmpegPath) throw new Error('FFmpeg is missing from this Clipora install, so the audio could not be written. Reinstall Clipora.')
    const path = await extractAudioToLibrary(tools.ffmpegPath, cliporaRoot, batchId, fileName, sourcePath)
    return { path }
  })

  handleIpc(IpcChannels.mediaRemoveLibrary, libraryFileSchema, async ({ path }) => {
    await removeLibraryPath(cliporaRoot, path)
    return { removed: true }
  })

  handleIpc(IpcChannels.mediaGenerateCaptions, captionsGenerateSchema, async ({ assetId, apiBase, token }) => {
    const filePath = importedFilePath(assetId)
    if (!filePath) throw new Error(`That video is no longer available on ${thisDevice()}. Nothing was transcribed.`)
    const tools = inspectFfmpeg()
    if (!tools.ffmpegPath) throw new Error('FFmpeg is missing from this Clipora install, so the speech could not be read. Reinstall Clipora.')
    const origin = new URL(apiBase)
    if (origin.protocol !== 'http:' && origin.protocol !== 'https:') throw new Error('Clipora accounts are not reachable. Nothing was transcribed.')
    const audio = await extractSpeech(tools.ffmpegPath, filePath)
    let response: Response
    try {
      response = await fetch(`${origin.origin}/api/me/captions`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'audio/mpeg' },
        body: new Uint8Array(audio),
        signal: AbortSignal.timeout(180_000),
      })
    } catch {
      throw new Error(`Clipora accounts are not reachable at ${origin.origin}. Nothing was transcribed.`)
    }
    const payload = (await response.json().catch(() => null)) as { ok?: boolean; data?: { lines?: unknown }; error?: string } | null
    if (!payload?.ok || !payload.data) throw new Error(payload?.error || 'Captions could not be generated. Nothing was added.')
    const parsed = spokenLinesSchema.safeParse(payload.data.lines)
    if (!parsed.success || parsed.data.length === 0) throw new Error('No spoken lines came back. Nothing was added.')
    return parsed.data
  })

  async function recordingSourceLabel(): Promise<'OBS' | 'vMix'> {
    if (!runtime.database) return 'OBS'
    try {
      const prefs = await readPreferences(runtime.database)
      return prefs.recordingSource === 'vmix' ? 'vMix' : 'OBS'
    } catch {
      return 'OBS'
    }
  }

  async function watchingRecordings(): Promise<boolean> {
    if (!runtime.database) return false
    try {
      return (await readPreferences(runtime.database)).watchRecordings
    } catch {
      return false
    }
  }

  function focusClipora(): void {
    const win = runtime.getWindow()
    if (!win || win.isDestroyed()) return
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  }

  obsSession.onRecordingStarted = () => {
    void (async () => {
      if (!(await watchingRecordings())) return
      const source = await recordingSourceLabel()
      cliporaNotify(APP_NAME, `Recording started in ${source}. The file will open here when you stop.`, focusClipora)
    })()
  }

  obsSession.onRecordingStopping = () => {
    void (async () => {
      if (!(await watchingRecordings())) return
      cliporaNotify('Recording stopped', `The file is still saving. ${APP_NAME} will open it when saving finishes.`, focusClipora)
    })()
  }

  obsSession.onRecordingStopped = (filePath) => {
    void (async () => {
      if (!(await watchingRecordings())) return
      focusClipora()
      runtime.getWindow()?.webContents.send(IpcChannels.obsRecordingStopped, { path: filePath })
    })()
  }

  handleIpc(IpcChannels.obsStatus, emptyInputSchema, () => obsSession.snapshot)

  handleIpc(IpcChannels.obsConnect, obsConnectSchema, ({ host, port, password }) => obsSession.connect(host, port, password))

  handleIpc(IpcChannels.obsDisconnect, emptyInputSchema, () => obsSession.disconnect())

  handleIpc(IpcChannels.obsSetOptions, obsOptionsSchema, ({ openStudioOnStop }) => obsSession.setOpenStudioOnStop(openStudioOnStop))

  handleIpc(IpcChannels.obsChooseFolder, emptyInputSchema, async () => {
    const parent = runtime.getWindow()
    const options: OpenDialogOptions = { properties: ['openDirectory', 'createDirectory'] }
    const result = parent ? await dialog.showOpenDialog(parent, options) : await dialog.showOpenDialog(options)
    const path = result.filePaths[0] ?? null
    if (path) obsSession.setRecordDirectory(path)
    return { path }
  })

  handleIpc(IpcChannels.obsImportNewest, emptyInputSchema, () => {
    const path = obsSession.newestRecording()
    if (!path) throw new Error('No recording was found. Connect to OBS, or choose the folder where OBS saves recordings.')
    return { path }
  })

  handleIpc(IpcChannels.obsOpenApp, emptyInputSchema, async () => {
    const candidates = ['/Applications/OBS.app', join(homedir(), 'Applications/OBS.app')]
    const appPath = candidates.find((candidate) => existsSync(candidate))
    if (!appPath) throw new Error('OBS was not found in Applications.')
    const error = await shell.openPath(appPath)
    if (error) throw new Error(error)
    return { opened: true as const }
  })

  handleIpc(IpcChannels.socialList, emptyInputSchema, () => {
    if (!runtime.database) throw new Error('The local database is unavailable.')
    const store = createCredentialStore(process.platform, safeStorage)
    return listSocialAccounts(runtime.database, store)
  })

  handleIpc(IpcChannels.socialConnect, socialConnectSchema, async (input) => {
    if (!runtime.database) throw new Error('The local database is unavailable.')
    const store = createCredentialStore(process.platform, safeStorage)
    if (!store.isAvailable()) throw new Error('Secure storage is unavailable, so posting accounts cannot be connected.')
    const connected = await connectPlatformOAuth(input.platform)
    return saveSocialAccountTokens(runtime.database, store, {
      platform: input.platform,
      displayName: connected.displayName,
      externalUserId: connected.externalUserId,
      scopes: connected.scopes,
      expiresAt: connected.expiresAt,
      tokens: connected.tokens,
    })
  })

  handleIpc(IpcChannels.socialDisconnect, socialDisconnectSchema, ({ platform }) => {
    if (!runtime.database) throw new Error('The local database is unavailable.')
    return disconnectSocialAccount(runtime.database, platform)
  })

  handleIpc(IpcChannels.socialPublisherStatus, emptyInputSchema, () => listPublisherStatus())

  handleIpc(IpcChannels.socialSavePublisherApp, socialPublisherAppSchema, (input) => {
    savePublisherApp(input.platform, { clientId: input.clientId, clientSecret: input.clientSecret })
    return { platform: input.platform, configured: true as const }
  })

  handleIpc(IpcChannels.socialPublish, socialPublishSchema, async (input) => {
    if (!runtime.database) throw new Error('The local database is unavailable.')
    return publishToConnectedAccounts({
      db: runtime.database,
      destinations: input.destinations,
      mediaPath: input.mediaPath,
      caption: input.caption,
      title: input.title,
    })
  })

  handleIpc(IpcChannels.socialOpenUpload, socialOpenUploadSchema, async (input) => {
    const caption = input.caption?.trim() ?? ''
    let copied = false
    if (caption) {
      clipboard.writeText(caption)
      copied = true
    }

    let revealed = false
    if (input.mediaPath) {
      const target = resolve(input.mediaPath)
      if (existsSync(target)) {
        shell.showItemInFolder(target)
        revealed = true
      }
    }

    let opened = 0
    for (const destination of input.destinations) {
      if (!isScheduleDestination(destination)) continue
      await shell.openExternal(socialUploadUrl(destination))
      opened += 1
    }
    if (opened < 1) throw new Error('No upload page could be opened.')
    return { opened, copied, revealed }
  })
}

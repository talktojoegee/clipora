import type {
  Preferences,
  PreferencesPatch,
  LoginItemInput,
  PreparedMedia,
  ProjectListQuery,
  ProjectSummary,
  SelectedMediaFile,
  VideoSelection,
  IpcResult,
  YoutubeInspection,
  SpokenLine,
  ObsStatus,
  ObsConnectInput,
  SocialAccount,
  SocialConnectInput,
  SocialOpenUploadInput,
  SocialPlatformId,
  SocialPublishInput,
  SocialPublisherAppInput,
} from '../schemas/ipc'
import type { ProjectSessionDocument, ProjectSessionSaveInput } from '../schemas/project-session'

export type DesktopPlatform = 'darwin' | 'win32' | 'linux'

export type CredentialBackend = 'macos-keychain' | 'windows-dpapi' | 'linux-secret-service' | 'unavailable'

export interface WindowChrome {
  titleBarStyle: 'hiddenInset' | 'hidden' | 'default'
  contentInsetTop: number
  contentInsetLeft: number
}

export interface HardwareAcceleration {
  candidates: string[]
  probed: false
  active: null
}

export interface ToolStatus {
  status: 'found' | 'not-found' | 'not-configured' | 'configured-unverified' | 'not-connected'
  message: string
}

export interface AppInfo {
  name: string
  version: string
  tagline: string
  platform: DesktopPlatform
  arch: string
  electron: string
  chrome: string
  node: string
  chromeInsets: WindowChrome
  paths: {
    userData: string
    videos: string
    temp: string
    home: string
    logs: string
  }
  database: { status: 'ready'; path: string; schemaVersion: number } | { status: 'error'; message: string }
  ffmpeg: ToolStatus & { ffmpegPath: string | null; ffprobePath: string | null }
  pythonSidecar: ToolStatus
  obs: ToolStatus
  credentials: {
    backend: CredentialBackend
    encryptionAvailable: boolean
    message: string
  }
  hardware: HardwareAcceleration
}

export interface MachineIdentity {
  platform: 'mac' | 'windows' | 'other'
  serial: string | null
  hardwareId: string | null
  model: string | null
  computerName: string | null
}

export interface CliporaApi {
  app: {
    getInfo: () => Promise<IpcResult<AppInfo>>
    machine: () => Promise<IpcResult<MachineIdentity>>
    openSupport: (input: { apiBase: string }) => Promise<IpcResult<{ opened: true }>>
    revealInFolder: (input: { path: string }) => Promise<IpcResult<{ revealed: true }>>
    getLoginItem: () => Promise<IpcResult<{ openAtLogin: boolean }>>
    setLoginItem: (input: LoginItemInput) => Promise<IpcResult<{ openAtLogin: boolean }>>
    notify: (input: { title: string; body: string }) => Promise<IpcResult<{ shown: boolean; toast: true }>>
    onToast: (listener: (payload: { title: string; body: string }) => void) => () => void
  }
  preferences: {
    get: () => Promise<IpcResult<Preferences>>
    set: (patch: PreferencesPatch) => Promise<IpcResult<Preferences>>
  }
  settings: {
    getObsPassword: () => Promise<IpcResult<{ value: string; saved: boolean }>>
    setObsPassword: (input: { value: string }) => Promise<IpcResult<{ saved: true }>>
    getActivation: () => Promise<IpcResult<{ hint: string | null; saved: boolean }>>
    setActivation: (input: { value: string }) => Promise<IpcResult<{ hint: string | null; saved: boolean }>>
  }
  projects: {
    list: (query?: ProjectListQuery) => Promise<IpcResult<ProjectSummary[]>>
    create: (input: { name: string }) => Promise<IpcResult<ProjectSummary>>
    rename: (input: { id: string; name: string }) => Promise<IpcResult<ProjectSummary>>
    duplicate: (input: { id: string }) => Promise<IpcResult<ProjectSummary>>
    archive: (input: { id: string }) => Promise<IpcResult<ProjectSummary>>
    restore: (input: { id: string }) => Promise<IpcResult<ProjectSummary>>
    delete: (input: { id: string }) => Promise<IpcResult<{ id: string }>>
    saveSession: (input: ProjectSessionSaveInput) => Promise<IpcResult<ProjectSessionDocument>>
    loadSession: (input: { id: string }) => Promise<IpcResult<ProjectSessionDocument | null>>
  }
  dialog: {
    openVideos: (input?: { accept?: 'video' | 'media' }) => Promise<IpcResult<VideoSelection>>
  }
  media: {
    prepare: (input: { paths: string[] }) => Promise<IpcResult<PreparedMedia[]>>
    prepareCutUpload: (input: { path: string }) => Promise<IpcResult<{ path: string; name: string; url: string; converted: boolean }>>
    inspectUrl: (input: { url: string }) => Promise<IpcResult<YoutubeInspection>>
    generateCaptions: (input: { assetId: string; apiBase: string; token: string }) => Promise<IpcResult<SpokenLine[]>>
    saveBytes: (input: { suggestedName: string; dataBase64: string }) => Promise<IpcResult<{ path: string | null }>>
    exportCut: (input: { assetId: string; suggestedName: string; sourceStartMs: number; durationMs: number }) => Promise<IpcResult<{ path: string | null }>>
    composeCut: (input: {
      assetId: string
      suggestedName: string
      sourceStartMs: number
      durationMs: number
      width: number
      height: number
      muteDialogue: boolean
      overlays: Array<{ dataBase64: string; x: number; y: number; startMs: number; endMs: number }>
      music?: { assetId: string; delayMs: number; sourceStartMs: number; durationMs: number; volume: number }
    }) => Promise<IpcResult<{ path: string | null }>>
    writeLibrary: (input: { batchId: string; fileName: string; text?: string; dataBase64?: string }) => Promise<IpcResult<{ path: string }>>
    saveRemote: (input: { batchId: string; fileName: string; url: string }) => Promise<IpcResult<{ path: string }>>
    extractAudio: (input: { batchId: string; fileName: string; sourcePath: string }) => Promise<IpcResult<{ path: string }>>
    removeLibrary: (input: { path: string }) => Promise<IpcResult<{ removed: true }>>
  }
  obs: {
    status: () => Promise<IpcResult<ObsStatus>>
    connect: (input: ObsConnectInput) => Promise<IpcResult<ObsStatus>>
    disconnect: () => Promise<IpcResult<ObsStatus>>
    setOptions: (input: { openStudioOnStop: boolean }) => Promise<IpcResult<ObsStatus>>
    chooseFolder: () => Promise<IpcResult<{ path: string | null }>>
    importNewest: () => Promise<IpcResult<{ path: string }>>
    openApp: () => Promise<IpcResult<{ opened: true }>>
    onRecordingStopped: (listener: (event: { path: string }) => void) => () => void
  }
  social: {
    list: () => Promise<IpcResult<SocialAccount[]>>
    connect: (input: SocialConnectInput) => Promise<IpcResult<SocialAccount>>
    disconnect: (input: { platform: SocialPlatformId }) => Promise<IpcResult<{ platform: SocialPlatformId }>>
    openUpload: (input: SocialOpenUploadInput) => Promise<IpcResult<{ opened: number; copied: boolean; revealed: boolean }>>
    publish: (input: SocialPublishInput) => Promise<
      IpcResult<{
        results: Array<{ destination: string; platform: SocialPlatformId; ok: boolean; remoteId: string | null; detail: string }>
        published: number
        failed: number
      }>
    >
    publisherStatus: () => Promise<
      IpcResult<Record<SocialPlatformId, { configured: boolean; source: 'saved' | 'env' | 'missing' }>>
    >
    savePublisherApp: (input: SocialPublisherAppInput) => Promise<IpcResult<{ platform: SocialPlatformId; configured: true }>>
  }
}

export type { Preferences, PreferencesPatch, ProjectSummary, SelectedMediaFile, VideoSelection, IpcResult, YoutubeInspection, ObsStatus }

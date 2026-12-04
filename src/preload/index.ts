import { contextBridge, ipcRenderer } from 'electron'
import { IpcChannels } from '@shared/constants/ipc'
import type { IpcResult, PreferencesPatch, ProjectListQuery, SpokenLine } from '@shared/schemas/ipc'
import type { CliporaApi } from '@shared/types/desktop'

const api: CliporaApi = {
  app: {
    getInfo: () => ipcRenderer.invoke(IpcChannels.appGetInfo),
    machine: () => ipcRenderer.invoke(IpcChannels.appMachine),
    openSupport: (input) => ipcRenderer.invoke(IpcChannels.appOpenSupport, input),
    revealInFolder: (input) => ipcRenderer.invoke(IpcChannels.appRevealInFolder, input),
    getLoginItem: () => ipcRenderer.invoke(IpcChannels.appLoginItemGet),
    setLoginItem: (input) => ipcRenderer.invoke(IpcChannels.appLoginItemSet, input),
    notify: (input) => ipcRenderer.invoke(IpcChannels.appNotify, input),
    onToast: (listener) => {
      const wrapped = (_event: Electron.IpcRendererEvent, payload: { title: string; body: string }): void => listener(payload)
      ipcRenderer.on(IpcChannels.appToast, wrapped)
      return () => ipcRenderer.removeListener(IpcChannels.appToast, wrapped)
    },
  },
  preferences: {
    get: () => ipcRenderer.invoke(IpcChannels.preferencesGet),
    set: (patch: PreferencesPatch) => ipcRenderer.invoke(IpcChannels.preferencesSet, patch),
  },
  settings: {
    getObsPassword: () => ipcRenderer.invoke(IpcChannels.settingsObsPasswordGet),
    setObsPassword: (input) => ipcRenderer.invoke(IpcChannels.settingsObsPasswordSet, input),
    getActivation: () => ipcRenderer.invoke(IpcChannels.settingsActivationGet),
    setActivation: (input) => ipcRenderer.invoke(IpcChannels.settingsActivationSet, input),
  },
  projects: {
    list: (query?: ProjectListQuery) => ipcRenderer.invoke(IpcChannels.projectsList, query),
    create: (input) => ipcRenderer.invoke(IpcChannels.projectsCreate, input),
    rename: (input) => ipcRenderer.invoke(IpcChannels.projectsRename, input),
    duplicate: (input) => ipcRenderer.invoke(IpcChannels.projectsDuplicate, input),
    archive: (input) => ipcRenderer.invoke(IpcChannels.projectsArchive, input),
    restore: (input) => ipcRenderer.invoke(IpcChannels.projectsRestore, input),
    delete: (input) => ipcRenderer.invoke(IpcChannels.projectsDelete, input),
    saveSession: (input) => ipcRenderer.invoke(IpcChannels.projectsSaveSession, input),
    loadSession: (input) => ipcRenderer.invoke(IpcChannels.projectsLoadSession, input),
  },
  dialog: {
    openVideos: (input?: { accept?: 'video' | 'media' }) => ipcRenderer.invoke(IpcChannels.dialogOpenVideos, input ?? {}),
  },
  media: {
    prepare: (input) => ipcRenderer.invoke(IpcChannels.mediaPrepare, input),
    prepareCutUpload: (input: { path: string }) => ipcRenderer.invoke(IpcChannels.mediaPrepareCutUpload, input),
    inspectUrl: (input) => ipcRenderer.invoke(IpcChannels.mediaInspectUrl, input),
    generateCaptions: (input: { assetId: string; apiBase: string; token: string }): Promise<IpcResult<SpokenLine[]>> =>
      ipcRenderer.invoke(IpcChannels.mediaGenerateCaptions, input),
    saveBytes: (input) => ipcRenderer.invoke(IpcChannels.mediaSaveBytes, input),
    exportCut: (input) => ipcRenderer.invoke(IpcChannels.mediaExportCut, input),
    composeCut: (input) => ipcRenderer.invoke(IpcChannels.mediaComposeCut, input),
    writeLibrary: (input) => ipcRenderer.invoke(IpcChannels.mediaWriteLibrary, input),
    saveRemote: (input) => ipcRenderer.invoke(IpcChannels.mediaSaveRemote, input),
    extractAudio: (input) => ipcRenderer.invoke(IpcChannels.mediaExtractAudio, input),
    removeLibrary: (input) => ipcRenderer.invoke(IpcChannels.mediaRemoveLibrary, input),
  },
  obs: {
    status: () => ipcRenderer.invoke(IpcChannels.obsStatus),
    connect: (input) => ipcRenderer.invoke(IpcChannels.obsConnect, input),
    disconnect: () => ipcRenderer.invoke(IpcChannels.obsDisconnect),
    setOptions: (input) => ipcRenderer.invoke(IpcChannels.obsSetOptions, input),
    chooseFolder: () => ipcRenderer.invoke(IpcChannels.obsChooseFolder),
    importNewest: () => ipcRenderer.invoke(IpcChannels.obsImportNewest),
    openApp: () => ipcRenderer.invoke(IpcChannels.obsOpenApp),
    onRecordingStopped: (listener) => {
      const wrapped = (_event: Electron.IpcRendererEvent, payload: { path: string }): void => listener(payload)
      ipcRenderer.on(IpcChannels.obsRecordingStopped, wrapped)
      return () => ipcRenderer.removeListener(IpcChannels.obsRecordingStopped, wrapped)
    },
  },
  social: {
    list: () => ipcRenderer.invoke(IpcChannels.socialList),
    connect: (input) => ipcRenderer.invoke(IpcChannels.socialConnect, input),
    disconnect: (input) => ipcRenderer.invoke(IpcChannels.socialDisconnect, input),
    openUpload: (input) => ipcRenderer.invoke(IpcChannels.socialOpenUpload, input),
    publish: (input) => ipcRenderer.invoke(IpcChannels.socialPublish, input),
    publisherStatus: () => ipcRenderer.invoke(IpcChannels.socialPublisherStatus),
    savePublisherApp: (input) => ipcRenderer.invoke(IpcChannels.socialSavePublisherApp, input),
  },
}

contextBridge.exposeInMainWorld('clipora', api)

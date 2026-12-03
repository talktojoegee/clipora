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
  },
  preferences: {
    get: () => ipcRenderer.invoke(IpcChannels.preferencesGet),
    set: (patch: PreferencesPatch) => ipcRenderer.invoke(IpcChannels.preferencesSet, patch),
  },
  projects: {
    list: (query?: ProjectListQuery) => ipcRenderer.invoke(IpcChannels.projectsList, query),
    create: (input) => ipcRenderer.invoke(IpcChannels.projectsCreate, input),
    rename: (input) => ipcRenderer.invoke(IpcChannels.projectsRename, input),
    duplicate: (input) => ipcRenderer.invoke(IpcChannels.projectsDuplicate, input),
    archive: (input) => ipcRenderer.invoke(IpcChannels.projectsArchive, input),
    restore: (input) => ipcRenderer.invoke(IpcChannels.projectsRestore, input),
    delete: (input) => ipcRenderer.invoke(IpcChannels.projectsDelete, input),
  },
  dialog: {
    openVideos: (input?: { accept?: 'video' | 'media' }) => ipcRenderer.invoke(IpcChannels.dialogOpenVideos, input ?? {}),
  },
  media: {
    prepare: (input) => ipcRenderer.invoke(IpcChannels.mediaPrepare, input),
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
}

contextBridge.exposeInMainWorld('clipora', api)

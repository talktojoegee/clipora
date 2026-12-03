import { create } from 'zustand'
import type { SelectedMediaFile } from '@shared/schemas/ipc'

interface WorkspaceState {
  sidebarCollapsed: boolean
  selectedVideos: SelectedMediaFile[]
  setSidebarCollapsed: (value: boolean) => void
  setSelectedVideos: (files: SelectedMediaFile[]) => void
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  sidebarCollapsed: false,
  selectedVideos: [],
  setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
  setSelectedVideos: (selectedVideos) => set({ selectedVideos }),
}))

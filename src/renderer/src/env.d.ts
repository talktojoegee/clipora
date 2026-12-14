import type { CliporaApi } from '@shared/types/desktop'

interface ImportMetaEnv {
  readonly VITE_CLIPORA_SURFACE?: 'web' | 'desktop' | string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare global {
  interface Window {
    clipora?: CliporaApi
  }
}

export {}

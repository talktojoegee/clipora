import type { CliporaApi } from '@shared/types/desktop'

declare global {
  interface Window {
    clipora?: CliporaApi
  }
}

export {}

import type { ToolStatus } from '@shared/types/desktop'

export function inspectPythonSidecar(env: NodeJS.ProcessEnv = process.env): ToolStatus {
  const command = env.CLIPORA_PYTHON?.trim()

  if (!command) {
    return {
      status: 'not-configured',
      message: 'The Python AI sidecar is not configured. Set CLIPORA_PYTHON when that runtime is added.',
    }
  }

  return {
    status: 'configured-unverified',
    message: 'A sidecar command is set. Clipora does not launch it or report it as healthy yet.',
  }
}

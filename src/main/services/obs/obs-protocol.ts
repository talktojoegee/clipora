import { createHash } from 'node:crypto'

export interface ObsHello {
  rpcVersion: number
  authentication?: { challenge: string; salt: string }
}

export interface ObsEvent {
  eventType: string
  eventData: Record<string, unknown>
}

export function obsPassword(password: string, salt: string, challenge: string): string {
  const secret = createHash('sha256').update(password + salt).digest('base64')
  return createHash('sha256').update(secret + challenge).digest('base64')
}

export function readObsHello(message: unknown): ObsHello | null {
  if (!isRecord(message) || message.op !== 0 || !isRecord(message.d)) return null
  const auth = isRecord(message.d.authentication) ? message.d.authentication : null
  return {
    rpcVersion: typeof message.d.rpcVersion === 'number' ? message.d.rpcVersion : 1,
    authentication:
      auth && typeof auth.challenge === 'string' && typeof auth.salt === 'string'
        ? { challenge: auth.challenge, salt: auth.salt }
        : undefined,
  }
}

export function readObsEvent(message: unknown): ObsEvent | null {
  if (!isRecord(message) || message.op !== 5 || !isRecord(message.d)) return null
  if (typeof message.d.eventType !== 'string') return null
  return {
    eventType: message.d.eventType,
    eventData: isRecord(message.d.eventData) ? message.d.eventData : {},
  }
}

export function stoppedRecordingPath(event: ObsEvent): string | null {
  if (event.eventType !== 'RecordStateChanged') return null
  if (event.eventData.outputState !== 'OBS_WEBSOCKET_OUTPUT_STOPPED') return null
  return typeof event.eventData.outputPath === 'string' && event.eventData.outputPath.length > 0
    ? event.eventData.outputPath
    : null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

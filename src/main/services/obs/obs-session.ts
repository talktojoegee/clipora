import { readdirSync, statSync } from 'node:fs'
import { connect as tcpConnect } from 'node:net'
import { join } from 'node:path'
import { VIDEO_EXTENSIONS } from '@shared/constants/app'
import { obsPassword, readObsEvent, readObsHello, stoppedRecordingPath } from './obs-protocol'

export interface ObsSnapshot {
  connected: boolean
  obsVersion: string | null
  webSocketVersion: string | null
  recordDirectory: string | null
  recording: boolean
  scenes: string[]
  currentScene: string | null
  openStudioOnStop: boolean
  message: string | null
}

const empty: ObsSnapshot = {
  connected: false,
  obsVersion: null,
  webSocketVersion: null,
  recordDirectory: null,
  recording: false,
  scenes: [],
  currentScene: null,
  openStudioOnStop: true,
  message: null,
}

type Pending = { resolve: (data: Record<string, unknown>) => void; reject: (error: Error) => void }

export class ObsSession {
  private socket: WebSocket | null = null
  private pending = new Map<string, Pending>()
  private requestCount = 0
  snapshot: ObsSnapshot = { ...empty }

  onRecordingStarted: (() => void) | null = null
  onRecordingStopping: (() => void) | null = null
  onRecordingStopped: ((filePath: string) => void) | null = null

  setOpenStudioOnStop(openStudioOnStop: boolean): ObsSnapshot {
    this.snapshot = { ...this.snapshot, openStudioOnStop }
    return this.snapshot
  }

  setRecordDirectory(recordDirectory: string): ObsSnapshot {
    this.snapshot = { ...this.snapshot, recordDirectory }
    return this.snapshot
  }

  disconnect(): ObsSnapshot {
    this.socket?.close()
    this.socket = null
    this.rejectPending(new Error('OBS disconnected.'))
    this.snapshot = { ...empty, openStudioOnStop: this.snapshot.openStudioOnStop, recordDirectory: this.snapshot.recordDirectory }
    return this.snapshot
  }

  async connect(host: string, port: number, password: string): Promise<ObsSnapshot> {
    if (!/^[A-Za-z0-9.-]+$/.test(host)) throw new Error('Use a host such as 127.0.0.1.')
    this.disconnect()
    const reachable = await probeTcp(host, port)
    if (!reachable) {
      throw new Error(
        `Nothing is listening on ${host}:${port}. In OBS open Tools → WebSocket Server Settings, turn on Enable WebSocket server, set that port, click Apply, then try again. On this Mac use 127.0.0.1.`,
      )
    }
    const url = `ws://${host}:${port}`
    const socket = new WebSocket(url)
    this.socket = socket
    let settled = false
    let identified = false
    await new Promise<void>((resolve, reject) => {
      const finishRef: { current: (error?: Error) => void } = { current: () => undefined }
      const timer = setTimeout(
        () =>
          finishRef.current(
            new Error('OBS did not finish the WebSocket handshake. Confirm Enable WebSocket server is on, click Apply, and check the password.'),
          ),
        8000,
      )
      const finish = (error?: Error): void => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        if (error) reject(error)
        else resolve()
      }
      finishRef.current = finish
      socket.addEventListener('error', () =>
        finish(new Error(`OBS closed the socket at ${host}:${port}. Confirm the WebSocket server is enabled and Apply was clicked.`)),
      )
      socket.addEventListener('close', () => {
        if (!identified) {
          finish(new Error('OBS closed the connection before login finished. Check the password in Show Connect Info, or turn authentication off and leave the password blank.'))
        }
        if (this.socket === socket) this.disconnect()
      })
      socket.addEventListener('message', (event) => {
        const message = parseMessage(event.data)
        const hello = readObsHello(message)
        if (hello) {
          const authentication = hello.authentication
            ? obsPassword(password, hello.authentication.salt, hello.authentication.challenge)
            : undefined
          socket.send(
            JSON.stringify({
              op: 1,
              d: { rpcVersion: hello.rpcVersion, authentication, eventSubscriptions: (1 << 0) | (1 << 2) | (1 << 6) },
            }),
          )
          return
        }
        if (!isRecord(message)) return
        if (message.op === 2) {
          identified = true
          finish()
        }
        if (message.op === 7 && isRecord(message.d)) this.finishRequest(message.d)
        const obsEvent = readObsEvent(message)
        if (obsEvent?.eventType === 'RecordStateChanged') {
          const wasRecording = this.snapshot.recording
          const nowRecording = obsEvent.eventData.outputActive === true
          this.snapshot = { ...this.snapshot, recording: nowRecording }
          if (!wasRecording && nowRecording) this.onRecordingStarted?.()
          const stopped = stoppedRecordingPath(obsEvent)
          if (stopped) {
            this.onRecordingStopping?.()
            if (this.snapshot.openStudioOnStop) this.onRecordingStopped?.(stopped)
          } else if (wasRecording && !nowRecording) {
            this.onRecordingStopping?.()
          }
        }
      })
    })

    let version: Record<string, unknown>
    try {
      version = await this.request('GetVersion')
    } catch (error) {
      this.disconnect()
      throw error
    }
    const directory = await this.request('GetRecordDirectory').catch((): Record<string, unknown> => ({}))
    const recordStatus = await this.request('GetRecordStatus').catch((): Record<string, unknown> => ({}))
    const scenes = await this.request('GetSceneList').catch((): Record<string, unknown> => ({}))
    const sceneNames = Array.isArray(scenes.scenes)
      ? scenes.scenes.flatMap((scene) => (isRecord(scene) && typeof scene.sceneName === 'string' ? [scene.sceneName] : []))
      : []
    this.snapshot = {
      ...this.snapshot,
      connected: true,
      obsVersion: typeof version.obsVersion === 'string' ? version.obsVersion : null,
      webSocketVersion: typeof version.obsWebSocketVersion === 'string' ? version.obsWebSocketVersion : null,
      recordDirectory: typeof directory.recordDirectory === 'string' ? directory.recordDirectory : this.snapshot.recordDirectory,
      recording: recordStatus.outputActive === true,
      scenes: sceneNames,
      currentScene: typeof scenes.currentProgramSceneName === 'string' ? scenes.currentProgramSceneName : null,
      message: null,
    }
    return this.snapshot
  }

  newestRecording(): string | null {
    const directory = this.snapshot.recordDirectory
    if (!directory) return null
    let files: string[]
    try {
      files = readdirSync(directory)
    } catch {
      return null
    }
    const ranked = files
      .filter((name) => VIDEO_EXTENSIONS.some((extension) => name.toLowerCase().endsWith(`.${extension}`)))
      .flatMap((name) => {
        try {
          return [{ name, mtimeMs: statSync(join(directory, name)).mtimeMs }]
        } catch {
          return []
        }
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs)
    const newest = ranked[0]
    return newest ? join(directory, newest.name) : null
  }

  private request(requestType: string): Promise<Record<string, unknown>> {
    const socket = this.socket
    if (!socket || socket.readyState !== WebSocket.OPEN) return Promise.reject(new Error('OBS is not connected.'))
    const requestId = `clipora-${++this.requestCount}`
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId)
        reject(new Error(`OBS did not answer ${requestType}.`))
      }, 8000)
      this.pending.set(requestId, {
        resolve: (data) => {
          clearTimeout(timer)
          resolve(data)
        },
        reject: (error) => {
          clearTimeout(timer)
          reject(error)
        },
      })
      socket.send(JSON.stringify({ op: 6, d: { requestType, requestId } }))
    })
  }

  private finishRequest(data: Record<string, unknown>): void {
    const requestId = typeof data.requestId === 'string' ? data.requestId : ''
    const pending = this.pending.get(requestId)
    if (!pending) return
    this.pending.delete(requestId)
    const status = isRecord(data.requestStatus) ? data.requestStatus : {}
    if (status.result === false) {
      pending.reject(new Error(typeof status.comment === 'string' ? status.comment : 'OBS refused the request.'))
      return
    }
    pending.resolve(isRecord(data.responseData) ? data.responseData : {})
  }

  private rejectPending(error: Error): void {
    for (const pending of this.pending.values()) pending.reject(error)
    this.pending.clear()
  }
}

export const obsSession = new ObsSession()

function parseMessage(data: unknown): unknown {
  if (typeof data !== 'string') return null
  try {
    return JSON.parse(data) as unknown
  } catch {
    return null
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function probeTcp(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = tcpConnect({ host, port })
    const done = (ok: boolean): void => {
      socket.removeAllListeners()
      socket.destroy()
      resolve(ok)
    }
    socket.setTimeout(2_000)
    socket.once('connect', () => done(true))
    socket.once('timeout', () => done(false))
    socket.once('error', () => done(false))
  })
}

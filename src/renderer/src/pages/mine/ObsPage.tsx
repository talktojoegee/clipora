import { useEffect, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'
import type { ObsStatus } from '@shared/schemas/ipc'
import { placePreparedMedia } from '@renderer/services/import-videos'
import { MineCard } from '@renderer/pages/mine/MineShell'

const disconnected: ObsStatus = {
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

export function ObsPage(): ReactElement {
  const navigate = useNavigate()
  const [host, setHost] = useState('127.0.0.1')
  const [port, setPort] = useState('4455')
  const [password, setPassword] = useState('')
  const [status, setStatus] = useState<ObsStatus>(disconnected)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const desktop = typeof window !== 'undefined' ? window.clipora : undefined

  useEffect(() => {
    if (!desktop) return
    void desktop.obs.status().then((result) => {
      if (result.ok) setStatus(result.data)
    })
  }, [desktop])

  useEffect(() => {
    if (!desktop || !status.connected) return
    const timer = window.setInterval(() => {
      void desktop.obs.status().then((result) => {
        if (result.ok) setStatus(result.data)
      })
    }, 2000)
    return () => window.clearInterval(timer)
  }, [desktop, status.connected])

  async function run(action: () => Promise<void>): Promise<void> {
    if (!desktop) {
      setError('Connect to OBS from the Clipora desktop window.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'OBS could not complete that.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-5 p-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      <MineCard>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold">Connect to OBS</h1>
            <p className="mt-1 text-sm leading-6 text-[#9aa3b8]">
              Clipora talks to OBS on this Mac through the WebSocket server. A green status appears only after OBS accepts the connection.
            </p>
          </div>
          <span className={status.connected ? 'rounded-full bg-success/15 px-3 py-1 text-xs font-medium text-success' : 'rounded-full bg-white/6 px-3 py-1 text-xs text-[#9aa3b8]'}>
            {status.connected ? 'Connected' : 'Not connected'}
          </span>
        </div>

        <form
          className="mt-5 grid gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            const parsedPort = Number(port)
            void run(async () => {
              const result = await desktop!.obs.connect({ host: host.trim(), port: parsedPort, password })
              if (!result.ok) throw new Error(result.error.message)
              setStatus(result.data)
              setPassword('')
            })
          }}
        >
          <label className="grid gap-1 text-xs text-[#9aa3b8]">
            Host
            <input value={host} onChange={(event) => setHost(event.target.value)} className="h-10 rounded-lg border border-white/10 bg-[#0c101a] px-3 text-sm text-white outline-none focus:border-primary" />
          </label>
          <label className="grid gap-1 text-xs text-[#9aa3b8]">
            Port
            <input value={port} inputMode="numeric" onChange={(event) => setPort(event.target.value)} className="h-10 rounded-lg border border-white/10 bg-[#0c101a] px-3 text-sm text-white outline-none focus:border-primary" />
          </label>
          <label className="grid gap-1 text-xs text-[#9aa3b8]">
            Password
            <input type="password" value={password} autoComplete="off" onChange={(event) => setPassword(event.target.value)} placeholder="Leave blank if OBS has none" className="h-10 rounded-lg border border-white/10 bg-[#0c101a] px-3 text-sm text-white outline-none focus:border-primary" />
          </label>
          <div className="mt-1 flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className="h-10 rounded-lg bg-primary px-4 text-sm font-medium text-white disabled:opacity-50">
              {status.connected ? 'Reconnect' : 'Connect'}
            </button>
            <button
              type="button"
              disabled={busy || !status.connected}
              className="h-10 rounded-lg border border-white/10 px-4 text-sm disabled:opacity-40"
              onClick={() => void run(async () => {
                const result = await desktop!.obs.disconnect()
                if (!result.ok) throw new Error(result.error.message)
                setStatus(result.data)
              })}
            >
              Disconnect
            </button>
            <button
              type="button"
              disabled={busy}
              className="h-10 rounded-lg border border-white/10 px-4 text-sm disabled:opacity-40"
              onClick={() => void run(async () => {
                const result = await desktop!.obs.openApp()
                if (!result.ok) throw new Error(result.error.message)
              })}
            >
              Open OBS
            </button>
          </div>
        </form>
        {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
        {status.connected ? (
          <p className="mt-4 text-sm text-[#c5ccda]">
            OBS {status.obsVersion ?? 'unknown'} · WebSocket {status.webSocketVersion ?? 'unknown'} · {status.recording ? 'Recording' : 'Not recording'}
          </p>
        ) : (
          <p className="mt-4 text-sm text-[#9aa3b8]">In OBS, open Tools, then WebSocket Server Settings, and enable the server. The usual address is 127.0.0.1:4455.</p>
        )}
      </MineCard>

      <div className="grid content-start gap-5">
        <MineCard>
          <h2 className="text-base font-semibold">When recording stops</h2>
          <label className="mt-3 flex items-start gap-3 text-sm leading-6 text-[#c5ccda]">
            <input
              type="checkbox"
              className="mt-1 accent-primary"
              checked={status.openStudioOnStop}
              onChange={(event) => {
                const openStudioOnStop = event.target.checked
                setStatus((current) => ({ ...current, openStudioOnStop }))
                void run(async () => {
                  const result = await desktop!.obs.setOptions({ openStudioOnStop })
                  if (!result.ok) throw new Error(result.error.message)
                  setStatus(result.data)
                })
              }}
            />
            Open the finished file in Studio as soon as OBS stops recording.
          </label>
          <p className="mt-3 text-sm leading-6 text-[#9aa3b8]">
            Clipora brings its window forward and places that recording on the Studio timeline. The OBS canvas itself is not shown here.
          </p>
          <p className="mt-3 truncate text-xs text-[#8b93a7]">{status.recordDirectory ?? 'Record folder not set yet'}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              className="h-10 rounded-lg bg-primary px-4 text-sm font-medium text-white disabled:opacity-50"
              onClick={() => void run(async () => {
                const found = await desktop!.obs.importNewest()
                if (!found.ok) throw new Error(found.error.message)
                const prepared = await desktop!.media.prepare({ paths: [found.data.path] })
                if (!prepared.ok) throw new Error(prepared.error.message)
                const file = prepared.data[0]
                if (!file) throw new Error('The recording could not be prepared.')
                await placePreparedMedia(file)
                navigate('/studio')
              })}
            >
              Import newest recording
            </button>
            <button
              type="button"
              disabled={busy}
              className="h-10 rounded-lg border border-white/10 px-4 text-sm disabled:opacity-40"
              onClick={() => void run(async () => {
                const result = await desktop!.obs.chooseFolder()
                if (!result.ok) throw new Error(result.error.message)
                if (result.data.path) setStatus((current) => ({ ...current, recordDirectory: result.data.path }))
              })}
            >
              Choose recording folder
            </button>
          </div>
        </MineCard>

        <MineCard>
          <h2 className="text-base font-semibold">Scenes</h2>
          {status.scenes.length === 0 ? (
            <p className="mt-2 text-sm text-[#9aa3b8]">Scene names appear after OBS accepts the connection.</p>
          ) : (
            <ul className="mt-3 grid gap-2">
              {status.scenes.map((scene) => (
                <li key={scene} className="flex items-center justify-between rounded-lg border border-white/8 px-3 py-2 text-sm">
                  <span>{scene}</span>
                  {scene === status.currentScene ? <span className="text-xs text-primary">Program</span> : null}
                </li>
              ))}
            </ul>
          )}
        </MineCard>
      </div>
    </div>
  )
}

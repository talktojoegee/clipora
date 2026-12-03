import type { ReactElement } from 'react'
import { useMineStore } from '@renderer/stores/mine-store'
import { MineCard } from '@renderer/pages/mine/MineShell'

export function MineSettingsPage(): ReactElement {
  const clipCount = useMineStore((state) => state.clipCount)
  const minSec = useMineStore((state) => state.minSec)
  const maxSec = useMineStore((state) => state.maxSec)
  const language = useMineStore((state) => state.language)
  const setClipCount = useMineStore((state) => state.setClipCount)
  const setMinSec = useMineStore((state) => state.setMinSec)
  const setMaxSec = useMineStore((state) => state.setMaxSec)
  const setLanguage = useMineStore((state) => state.setLanguage)

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-8 py-10">
      <h1 className="text-center text-2xl font-semibold">Settings</h1>
      <MineCard>
        <h2 className="text-sm font-medium">Clip defaults</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <label>
            Clips
            <input type="number" inputMode="numeric" value={clipCount} className="mt-1 block h-11 w-full px-3 outline-none" onChange={(event) => setClipCount(Math.min(12, Math.max(1, Number(event.target.value) || 1)))} />
          </label>
          <label>
            Language
            <input value={language} className="mt-1 block h-11 w-full px-3 outline-none" onChange={(event) => setLanguage(event.target.value)} />
          </label>
          <label>
            Shortest seconds
            <input type="number" inputMode="numeric" value={minSec} className="mt-1 block h-11 w-full px-3 outline-none" onChange={(event) => setMinSec(Math.max(1, Number(event.target.value) || 1))} />
          </label>
          <label>
            Longest seconds
            <input type="number" inputMode="numeric" value={maxSec} className="mt-1 block h-11 w-full px-3 outline-none" onChange={(event) => setMaxSec(Math.max(1, Number(event.target.value) || 1))} />
          </label>
        </div>
      </MineCard>
      <MineCard>
        <h2 className="text-sm font-medium">Transcription</h2>
        <p className="mt-2 text-sm leading-6 text-[#b7b7c4]">
          Generate captions in Studio sends the audio from a video on this Mac to your account server, and only adds the words that come back. The key stays on that server. Start the cut sends a video link, then brings back the finished cuts, titles, and scores.
        </p>
      </MineCard>
    </div>
  )
}

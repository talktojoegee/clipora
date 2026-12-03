import { useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatClock } from '@renderer/lib/time'
import { chooseLocalVideos } from '@renderer/services/import-videos'
import { useMineStore, type MineSource } from '@renderer/stores/mine-store'
import { MineCard } from '@renderer/pages/mine/MineShell'
import { SelectMenu } from '@renderer/components/SelectMenu'

export function DownloaderPage(): ReactElement {
  const navigate = useNavigate()
  const library = useMineStore((state) => state.library)
  const linkDraft = useMineStore((state) => state.linkDraft)
  const setLinkDraft = useMineStore((state) => state.setLinkDraft)
  const rememberSource = useMineStore((state) => state.rememberSource)
  const selectSource = useMineStore((state) => state.selectSource)
  const [quality, setQuality] = useState('1080p')
  const [format, setFormat] = useState('MP4')
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function addLocal(): Promise<void> {
    if (!window.clipora) {
      setError('Add a video from the Clipora desktop window.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const files = await chooseLocalVideos()
      if (!files) return
      for (const file of files) {
        if (file.durationMs == null) continue
        const source: MineSource = {
          id: file.id,
          name: file.name,
          path: file.path,
          url: file.url,
          durationMs: file.durationMs,
          peaks: file.peaks,
        }
        rememberSource(source)
      }
      setNotice(files.length === 1 ? `Added ${files[0]?.name}.` : `Added ${files.length} videos.`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The video could not be opened.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-8 py-10">
      <h1 className="text-center text-2xl font-semibold">Downloader</h1>
      <MineCard>
        <label className="block text-xs text-[#a3a3b5]">
          Video link
          <input
            value={linkDraft}
            placeholder="https://"
            className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e14] px-3 py-2 text-sm text-white outline-none"
            onChange={(event) => setLinkDraft(event.target.value)}
          />
        </label>
        <div className="mt-3 flex gap-3">
          <label className="text-xs text-[#a3a3b5]">
            Quality
            <SelectMenu label="Quality" value={quality} options={['1080p', '720p', '360p']} onChange={setQuality} className="mt-1 h-9 min-w-28 px-2 text-sm text-white" />
          </label>
          <label className="text-xs text-[#a3a3b5]">
            Format
            <SelectMenu label="Format" value={format} options={['MP4', 'Audio only']} onChange={setFormat} className="mt-1 h-9 min-w-32 px-2 text-sm text-white" />
          </label>
        </div>
        <button
          type="button"
          className="mt-4 w-full rounded-lg bg-primary py-3 text-sm font-semibold text-white"
          onClick={() => setNotice(`Downloading ${quality} ${format} from a link is not connected. Choose the file on this Mac.`)}
        >
          Download
        </button>
        <button type="button" className="mt-2 w-full rounded-lg border border-white/10 py-2 text-sm" disabled={busy} onClick={() => void addLocal()}>
          {busy ? 'Reading…' : 'Choose a video on this Mac'}
        </button>
      </MineCard>
      {notice ? <p className="text-sm text-primary">{notice}</p> : null}
      {error ? <p className="text-sm text-[#f87171]">{error}</p> : null}
      <section>
        <h2 className="mb-3 text-sm font-medium">Library</h2>
        {library.length === 0 ? <p className="text-sm text-[#9a9aa8]">Videos you choose show up here.</p> : null}
        <ul className="space-y-2">
          {library.map((item) => (
            <li key={item.path} className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#12141c] px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-sm">{item.name}</p>
                <p className="text-xs text-[#9a9aa8]">{formatClock(item.durationMs)}</p>
              </div>
              <button
                type="button"
                className="shrink-0 rounded-lg bg-white/10 px-3 py-1.5 text-xs"
                onClick={() => {
                  selectSource(item)
                  navigate('/')
                }}
              >
                Mine this
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

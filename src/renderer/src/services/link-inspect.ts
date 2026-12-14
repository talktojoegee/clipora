import { youtubeVideoId } from '@renderer/data/thumbnail-design'
import type { LinkInspection } from '@renderer/stores/mine-store'

/** Desktop uses local YouTube HTML inspect; web uses oEmbed (title only). */
export async function inspectVideoLink(url: string): Promise<LinkInspection> {
  const id = youtubeVideoId(url)
  if (!id) throw new Error('Paste a YouTube link Clipora can read.')

  const desktop = window.clipora
  if (desktop?.media.inspectUrl) {
    const result = await desktop.media.inspectUrl({ url })
    if (!result.ok) throw new Error(result.error.message)
    return result.data
  }

  const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`
  const response = await fetch(endpoint)
  if (!response.ok) throw new Error('That link could not be read. Check the URL and try again.')
  const payload = (await response.json()) as { title?: string }
  return {
    id,
    title: typeof payload.title === 'string' && payload.title.trim() ? payload.title.trim() : 'YouTube video',
    durationMs: 0,
    captions: false,
  }
}

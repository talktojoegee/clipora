import { execFile } from 'node:child_process'

export interface YoutubeInspection {
  id: string
  title: string
  durationMs: number
  captions: boolean
}

export function youtubeVideoId(input: string): string | null {
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    return null
  }
  const host = url.hostname.replace(/^www\./, '')
  if (host === 'youtu.be') {
    const id = url.pathname.split('/').filter(Boolean)[0]
    return id && /^[\w-]{6,}$/.test(id) ? id : null
  }
  if (host !== 'youtube.com' && host !== 'm.youtube.com' && host !== 'music.youtube.com') return null
  const fromQuery = url.searchParams.get('v')
  if (fromQuery && /^[\w-]{6,}$/.test(fromQuery)) return fromQuery
  const match = url.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{6,})/)
  return match?.[1] ?? null
}

function readOnce(html: string): { durationMs: number | null; captions: boolean; title: string | null } {
  const length = html.match(/"lengthSeconds":"(\d+)"/)
  const title = html.match(/"videoDetails":\{.*?"title":"((?:\\.|[^"\\])*)"/)
  let decoded: string | null = null
  if (title?.[1]) {
    try {
      decoded = JSON.parse(`"${title[1]}"`) as string
    } catch {
      decoded = title[1]
    }
  }
  const seconds = length ? Number(length[1]) : 0
  return {
    durationMs: seconds > 0 ? seconds * 1000 : null,
    captions: /"captionTracks"\s*:/.test(html),
    title: decoded,
  }
}

export function readWatchDetails(html: string): { durationMs: number | null; captions: boolean; title: string | null } {
  const direct = readOnce(html)
  if (direct.durationMs) return direct
  return readOnce(html.replace(/\\"/g, '"'))
}

function fetchText(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      'curl',
      ['-fsL', '--max-time', '20', '-A', 'Mozilla/5.0', url],
      { maxBuffer: 8 * 1024 * 1024, encoding: 'utf8' },
      (error, stdout) => {
        if (error || !stdout) reject(new Error('YouTube did not return this video.'))
        else resolve(stdout)
      },
    )
  })
}

export async function inspectYoutubeUrl(input: string): Promise<YoutubeInspection> {
  const id = youtubeVideoId(input)
  if (!id) throw new Error('Enter a YouTube link.')
  const watchUrl = `https://www.youtube.com/watch?v=${id}`
  const html = await fetchText(watchUrl)
  const details = readWatchDetails(html)
  if (!details.durationMs) throw new Error('The video length could not be read from that link.')
  let title = details.title
  if (!title) {
    try {
      const body = JSON.parse(await fetchText(`https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`)) as { title?: string }
      title = body.title ?? null
    } catch {
      title = null
    }
  }
  return {
    id,
    title: title ?? 'YouTube video',
    durationMs: details.durationMs,
    captions: details.captions,
  }
}

import { readFileSync, statSync } from 'node:fs'
import type { SocialTokenBundle } from '../tokens'

export async function publishYoutubeVideo(input: {
  tokens: SocialTokenBundle
  mediaPath: string
  title: string
  description: string
}): Promise<{ remoteId: string; detail: string }> {
  const size = statSync(input.mediaPath).size
  const init = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${input.tokens.accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Length': String(size),
      'X-Upload-Content-Type': 'video/mp4',
    },
    body: JSON.stringify({
      snippet: {
        title: input.title.slice(0, 100),
        description: input.description.slice(0, 5_000),
        categoryId: '22',
      },
      status: {
        privacyStatus: 'public',
        selfDeclaredMadeForKids: false,
      },
    }),
  })
  if (!init.ok) {
    const text = await init.text()
    throw new Error(text.slice(0, 240) || `YouTube upload init failed (${init.status}).`)
  }
  const uploadUrl = init.headers.get('location')
  if (!uploadUrl) throw new Error('YouTube did not return an upload URL.')

  const bytes = readFileSync(input.mediaPath)
  const upload = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${input.tokens.accessToken}`,
      'Content-Length': String(size),
      'Content-Type': 'video/mp4',
    },
    body: bytes,
  })

  const json = (await upload.json().catch(() => null)) as { id?: string; error?: { message?: string } } | null
  if (!upload.ok || !json?.id) {
    throw new Error(json?.error?.message || `YouTube upload failed (${upload.status}).`)
  }
  return {
    remoteId: json.id,
    detail: `Published to YouTube (${json.id}).`,
  }
}

import { readFileSync, statSync } from 'node:fs'
import { basename } from 'node:path'
import type { SocialTokenBundle } from '../tokens'

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text()
  try {
    return JSON.parse(text) as Record<string, unknown>
  } catch {
    throw new Error(text.slice(0, 200) || `HTTP ${response.status}`)
  }
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

export async function publishFacebookVideo(input: {
  tokens: SocialTokenBundle
  mediaPath: string
  caption: string
}): Promise<{ remoteId: string; detail: string }> {
  const pageId = input.tokens.pageId
  const pageToken = input.tokens.pageAccessToken
  if (!pageId || !pageToken) throw new Error('Reconnect Facebook so Clipora has a Page token.')

  const size = statSync(input.mediaPath).size
  const start = await fetch(`https://graph.facebook.com/v21.0/${pageId}/videos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      upload_phase: 'start',
      file_size: size,
      access_token: pageToken,
    }),
  })
  const startJson = await readJson(start)
  const uploadSessionId = asString(startJson.upload_session_id)
  const videoId = asString(startJson.video_id)
  if (!start.ok || !uploadSessionId) {
    throw new Error(asString((startJson.error as { message?: string } | undefined)?.message) || 'Facebook upload could not be started.')
  }

  const bytes = readFileSync(input.mediaPath)
  const form = new FormData()
  form.set('upload_phase', 'transfer')
  form.set('upload_session_id', uploadSessionId)
  form.set('start_offset', '0')
  form.set('access_token', pageToken)
  form.set('video_file_chunk', new Blob([bytes], { type: 'video/mp4' }), basename(input.mediaPath))
  const transfer = await fetch(`https://graph.facebook.com/v21.0/${pageId}/videos`, { method: 'POST', body: form })
  const transferJson = await readJson(transfer)
  if (!transfer.ok) {
    throw new Error(asString((transferJson.error as { message?: string } | undefined)?.message) || 'Facebook media upload failed.')
  }

  const finish = await fetch(`https://graph.facebook.com/v21.0/${pageId}/videos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      upload_phase: 'finish',
      upload_session_id: uploadSessionId,
      access_token: pageToken,
      description: input.caption,
      title: input.caption.slice(0, 100) || 'Clipora clip',
    }),
  })
  const finishJson = await readJson(finish)
  const id = asString(finishJson.id) ?? videoId
  if (!finish.ok || !id) {
    throw new Error(asString((finishJson.error as { message?: string } | undefined)?.message) || 'Facebook publish failed.')
  }
  return { remoteId: id, detail: `Published to Facebook (${id}).` }
}

export async function publishInstagramReel(input: {
  tokens: SocialTokenBundle
  mediaPath: string
  caption: string
}): Promise<{ remoteId: string; detail: string }> {
  const igUserId = input.tokens.igUserId
  const pageToken = input.tokens.pageAccessToken
  if (!igUserId || !pageToken) throw new Error('Reconnect Instagram so Clipora has a professional account token.')

  const size = statSync(input.mediaPath).size
  const fileName = basename(input.mediaPath)
  const session = await fetch(`https://rupload.facebook.com/ig-api-upload/v21.0/${igUserId}`, {
    method: 'POST',
    headers: {
      Authorization: `OAuth ${pageToken}`,
      offset: '0',
      file_size: String(size),
      file_name: fileName,
    },
  })
  const sessionJson = await readJson(session)
  const videoUri = asString(sessionJson.uri) ?? asString(sessionJson.video_id)
  if (!session.ok || !videoUri) {
    // Instagram Graph publishing needs a public video URL when resumable upload is unavailable.
    throw new Error(
      asString((sessionJson.error as { message?: string } | undefined)?.message) ||
        'Instagram could not accept a local upload. Confirm the Meta app has Instagram content publishing, then reconnect.',
    )
  }

  const bytes = readFileSync(input.mediaPath)
  const upload = await fetch(`https://rupload.facebook.com/ig-api-upload/v21.0/${videoUri.replace(/^\//, '')}`, {
    method: 'POST',
    headers: {
      Authorization: `OAuth ${pageToken}`,
      offset: '0',
      file_size: String(size),
      'Content-Type': 'application/octet-stream',
    },
    body: bytes,
  })
  if (!upload.ok) {
    const text = await upload.text()
    throw new Error(text.slice(0, 240) || 'Instagram media upload failed.')
  }

  const container = await fetch(`https://graph.facebook.com/v21.0/${igUserId}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      media_type: 'REELS',
      upload_type: 'resumable',
      video_id: videoUri,
      caption: input.caption,
      share_to_feed: true,
      access_token: pageToken,
    }),
  })
  const containerJson = await readJson(container)
  const creationId = asString(containerJson.id)
  if (!container.ok || !creationId) {
    throw new Error(asString((containerJson.error as { message?: string } | undefined)?.message) || 'Instagram container create failed.')
  }

  for (let attempt = 0; attempt < 20; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 3_000))
    const status = await fetch(
      `https://graph.facebook.com/v21.0/${creationId}?fields=status_code&access_token=${encodeURIComponent(pageToken)}`,
    )
    const statusJson = await readJson(status)
    const code = asString(statusJson.status_code)
    if (code === 'FINISHED') break
    if (code === 'ERROR' || code === 'EXPIRED') {
      throw new Error('Instagram finished processing with an error.')
    }
  }

  const publish = await fetch(`https://graph.facebook.com/v21.0/${igUserId}/media_publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      creation_id: creationId,
      access_token: pageToken,
    }),
  })
  const publishJson = await readJson(publish)
  const id = asString(publishJson.id)
  if (!publish.ok || !id) {
    throw new Error(asString((publishJson.error as { message?: string } | undefined)?.message) || 'Instagram publish failed.')
  }
  return { remoteId: id, detail: `Published Instagram Reel (${id}).` }
}

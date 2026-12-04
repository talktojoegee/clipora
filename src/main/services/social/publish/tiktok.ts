import { readFileSync, statSync } from 'node:fs'
import type { SocialTokenBundle } from '../tokens'

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text()
  try {
    return JSON.parse(text) as Record<string, unknown>
  } catch {
    throw new Error(text.slice(0, 200) || `HTTP ${response.status}`)
  }
}

export async function publishTikTokVideo(input: {
  tokens: SocialTokenBundle
  mediaPath: string
  caption: string
}): Promise<{ remoteId: string; detail: string }> {
  const size = statSync(input.mediaPath).size
  const chunkSize = size
  const canDirect = (input.tokens.scope ?? '').includes('video.publish')

  const initUrl = canDirect
    ? 'https://open.tiktokapis.com/v2/post/publish/video/init/'
    : 'https://open.tiktokapis.com/v2/post/publish/inbox/video/init/'

  const body = canDirect
    ? {
        post_info: {
          title: input.caption.slice(0, 2200),
          privacy_level: 'PUBLIC_TO_EVERYONE',
          disable_duet: false,
          disable_comment: false,
          disable_stitch: false,
        },
        source_info: {
          source: 'FILE_UPLOAD',
          video_size: size,
          chunk_size: chunkSize,
          total_chunk_count: 1,
        },
      }
    : {
        source_info: {
          source: 'FILE_UPLOAD',
          video_size: size,
          chunk_size: chunkSize,
          total_chunk_count: 1,
        },
      }

  const init = await fetch(initUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${input.tokens.accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify(body),
  })
  const initJson = await readJson(init)
  const data = initJson.data as { publish_id?: string; upload_url?: string } | undefined
  const error = initJson.error as { code?: string; message?: string } | undefined
  if (!init.ok || error?.code !== 'ok' || !data?.upload_url || !data.publish_id) {
    throw new Error(error?.message || 'TikTok upload could not be started.')
  }

  const bytes = readFileSync(input.mediaPath)
  const upload = await fetch(data.upload_url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'video/mp4',
      'Content-Length': String(size),
      'Content-Range': `bytes 0-${size - 1}/${size}`,
    },
    body: bytes,
  })
  if (!upload.ok && upload.status !== 201) {
    const text = await upload.text()
    throw new Error(text.slice(0, 240) || `TikTok media upload failed (${upload.status}).`)
  }

  return {
    remoteId: data.publish_id,
    detail: canDirect
      ? `Posted to TikTok (${data.publish_id}).`
      : `Sent to TikTok inbox (${data.publish_id}). Open TikTok to finish the post.`,
  }
}

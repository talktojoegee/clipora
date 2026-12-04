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

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

export async function publishLinkedInVideo(input: {
  tokens: SocialTokenBundle
  mediaPath: string
  caption: string
}): Promise<{ remoteId: string; detail: string }> {
  const personUrn = input.tokens.personUrn
  if (!personUrn) throw new Error('Reconnect LinkedIn so Clipora has a member id.')

  const size = statSync(input.mediaPath).size
  const register = await fetch('https://api.linkedin.com/v2/assets?action=registerUpload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${input.tokens.accessToken}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
    },
    body: JSON.stringify({
      registerUploadRequest: {
        recipes: ['urn:li:digitalmediaRecipe:feedshare-video'],
        owner: personUrn,
        serviceRelationships: [
          {
            relationshipType: 'OWNER',
            identifier: 'urn:li:userGeneratedContent',
          },
        ],
      },
    }),
  })
  const registerJson = await readJson(register)
  if (!register.ok) {
    throw new Error(asString((registerJson.message as string | undefined)) || 'LinkedIn upload registration failed.')
  }

  const value = registerJson.value as
    | {
        asset?: string
        uploadMechanism?: {
          'com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest'?: {
            uploadUrl?: string
            headers?: Record<string, string>
          }
        }
      }
    | undefined
  const asset = value?.asset
  const uploadMeta = value?.uploadMechanism?.['com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest']
  const uploadUrl = uploadMeta?.uploadUrl
  if (!asset || !uploadUrl) throw new Error('LinkedIn did not return an upload URL.')

  const bytes = readFileSync(input.mediaPath)
  const uploadHeaders: Record<string, string> = {
    Authorization: `Bearer ${input.tokens.accessToken}`,
    'Content-Type': 'application/octet-stream',
    ...(uploadMeta?.headers ?? {}),
  }
  const upload = await fetch(uploadUrl, {
    method: 'PUT',
    headers: uploadHeaders,
    body: bytes,
  })
  if (!upload.ok) {
    const text = await upload.text()
    throw new Error(text.slice(0, 240) || `LinkedIn media upload failed (${upload.status}).`)
  }

  // Wait briefly for asset processing
  await new Promise((resolve) => setTimeout(resolve, 2_000))

  const post = await fetch('https://api.linkedin.com/v2/ugcPosts', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${input.tokens.accessToken}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
    },
    body: JSON.stringify({
      author: personUrn,
      lifecycleState: 'PUBLISHED',
      specificContent: {
        'com.linkedin.ugc.ShareContent': {
          shareCommentary: {
            text: input.caption.slice(0, 3000),
          },
          shareMediaCategory: 'VIDEO',
          media: [
            {
              status: 'READY',
              description: { text: input.caption.slice(0, 200) },
              media: asset,
              title: { text: input.caption.slice(0, 100) || 'Clipora clip' },
            },
          ],
        },
      },
      visibility: {
        'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC',
      },
    }),
  })
  const postJson = await readJson(post)
  const id = asString(postJson.id)
  if (!post.ok || !id) {
    throw new Error(asString(postJson.message as string | undefined) || `LinkedIn publish failed (${post.status}). Size was ${size}.`)
  }
  return { remoteId: id, detail: `Published to LinkedIn (${id}).` }
}

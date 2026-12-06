import { AccountError, accountRequest } from '@renderer/services/account-api'

export interface ThumbnailGenerateInput {
  prompt: string
  size: '16:9' | '9:16' | '1:1'
  count: number
  model: 'auto' | 'pro' | 'standard'
  images?: string[]
}

export interface ThumbnailGenerateResult {
  urls: string[]
  note: string
}

export function generateThumbnails(input: ThumbnailGenerateInput): Promise<ThumbnailGenerateResult> {
  if (!input.prompt.trim()) throw new AccountError('Describe the thumbnail first.', 400)
  return accountRequest<ThumbnailGenerateResult>('/api/me/thumbnails', {
    method: 'POST',
    body: {
      prompt: input.prompt.trim().slice(0, 4000),
      size: input.size,
      count: Math.min(4, Math.max(1, Math.round(input.count) || 1)),
      model: input.model,
      images: (input.images ?? []).slice(0, 4),
    },
  })
}

export function thumbnailPrompt(input: {
  topic: string
  style: string
  emotion: string
  designIntent: string
  compositionBias: string
  finishing: string
  hasSubject?: boolean
  hasReference?: boolean
  subjectRoles?: string[]
}): string {
  const lines = [
    'Professional YouTube thumbnail still photograph.',
    `${input.style} style. ${input.designIntent}`,
    `Emotion: ${input.emotion}.`,
    `Scene / topic: ${input.topic}.`,
    `Composition: ${input.compositionBias}.`,
    `Finish: ${input.finishing}.`,
  ]
  if (input.hasSubject) {
    const roles = (input.subjectRoles ?? []).filter(Boolean)
    lines.push(
      roles.length > 0
        ? `Use the provided photo(s) as the real subject (${roles.join(', ')}). Keep the same face, identity, skin tone, hair, age, and clothing. Do not invent a different person.`
        : 'Use the provided subject photo. Keep the same face, identity, skin tone, hair, age, and clothing. Do not invent a different person.',
    )
  }
  if (input.hasReference) {
    lines.push('Match the energy, color grade, and framing cues from the reference thumbnail. Do not copy any text from it.')
  }
  lines.push(
    'CRITICAL: the entire image must contain no text, letters, numbers, captions, logos, watermarks, subtitles, or UI. Typography is added later in Clipora.',
  )
  lines.push('High contrast, clickable, photorealistic lighting, sharp focus on the subject.')
  return lines.join(' ')
}

/** Resize local/blob/data images to a compact JPEG data URL for the API. Public https URLs pass through. */
export async function prepareReferenceImages(urls: Array<string | null | undefined>): Promise<string[]> {
  const unique: string[] = []
  for (const raw of urls) {
    const url = raw?.trim()
    if (!url || unique.includes(url)) continue
    unique.push(url)
  }
  const out: string[] = []
  for (const url of unique.slice(0, 4)) {
    if (/^https:\/\//i.test(url)) {
      out.push(url)
      continue
    }
    const prepared = await resizeToDataUrl(url)
    if (prepared) out.push(prepared)
  }
  return out
}

async function resizeToDataUrl(url: string, maxEdge = 1280): Promise<string | null> {
  try {
    const image = await loadImage(url)
    if (!image) return null
    const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth || image.width, image.naturalHeight || image.height))
    const width = Math.max(1, Math.round((image.naturalWidth || image.width) * scale))
    const height = Math.max(1, Math.round((image.naturalHeight || image.height) * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(image, 0, 0, width, height)
    return canvas.toDataURL('image/jpeg', 0.88)
  } catch {
    return null
  }
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = url
  })
}

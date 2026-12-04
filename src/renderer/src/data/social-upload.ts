import type { CreatorDestinationId } from '@renderer/data/social-platforms'

const uploadUrls: Record<CreatorDestinationId, string> = {
  tiktok: 'https://www.tiktok.com/tiktokstudio/upload',
  instagram: 'https://www.instagram.com/',
  shorts: 'https://www.youtube.com/upload',
  youtube: 'https://studio.youtube.com/',
  facebook: 'https://www.facebook.com/',
  linkedin: 'https://www.linkedin.com/feed/',
}

export function uploadUrlFor(destination: CreatorDestinationId): string {
  return uploadUrls[destination]
}

export function captionForUpload(caption: string, hashtags: string[]): string {
  const body = caption.trim()
  const tags = hashtags.map((tag) => tag.trim()).filter(Boolean).join(' ')
  return [body, tags].filter(Boolean).join('\n\n')
}

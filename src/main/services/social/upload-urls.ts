import type { SocialPlatformId } from '@shared/schemas/ipc'

export type ScheduleDestinationId = SocialPlatformId | 'shorts'

const uploadUrls: Record<ScheduleDestinationId, string> = {
  tiktok: 'https://www.tiktok.com/tiktokstudio/upload',
  instagram: 'https://www.instagram.com/',
  shorts: 'https://www.youtube.com/upload',
  youtube: 'https://studio.youtube.com/',
  facebook: 'https://www.facebook.com/',
  linkedin: 'https://www.linkedin.com/feed/',
}

export function socialUploadUrl(destination: ScheduleDestinationId): string {
  return uploadUrls[destination]
}

export function isScheduleDestination(value: string): value is ScheduleDestinationId {
  return value === 'tiktok' || value === 'instagram' || value === 'shorts' || value === 'youtube' || value === 'facebook' || value === 'linkedin'
}

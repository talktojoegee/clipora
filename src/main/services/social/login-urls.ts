import type { SocialPlatformId } from '@shared/schemas/ipc'

const urls: Record<SocialPlatformId, string> = {
  tiktok: 'https://www.tiktok.com/login',
  instagram: 'https://www.instagram.com/accounts/login/',
  youtube: 'https://studio.youtube.com/',
  facebook: 'https://www.facebook.com/login',
  linkedin: 'https://www.linkedin.com/login',
}

export function socialLoginUrl(platform: SocialPlatformId): string {
  return urls[platform]
}

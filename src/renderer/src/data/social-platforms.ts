import type { SocialPlatformId } from '@shared/schemas/ipc'

export const socialPlatforms = [
  { id: 'tiktok', name: 'TikTok', window: '6–9 PM' },
  { id: 'instagram', name: 'Instagram Reels', window: '9–11 AM' },
  { id: 'youtube', name: 'YouTube', window: '7–9 PM', also: 'YouTube Shorts' },
  { id: 'facebook', name: 'Facebook', window: '1–3 PM' },
  { id: 'linkedin', name: 'LinkedIn', window: '8–10 AM' },
] as const satisfies ReadonlyArray<{ id: SocialPlatformId; name: string; window: string; also?: string }>

export type CreatorDestinationId = SocialPlatformId | 'shorts'

export function accountPlatformFor(destination: string): SocialPlatformId | null {
  if (destination === 'shorts') return 'youtube'
  if (destination === 'tiktok' || destination === 'instagram' || destination === 'youtube' || destination === 'facebook' || destination === 'linkedin') {
    return destination
  }
  return null
}

export function platformLabel(id: SocialPlatformId): string {
  return socialPlatforms.find((item) => item.id === id)?.name ?? id
}

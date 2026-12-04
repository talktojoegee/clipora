import { mediaAssetId } from '@renderer/data/share-cut'
import { captionForUpload } from '@renderer/data/social-upload'
import type { CreatorDestinationId } from '@renderer/data/social-platforms'
import { getDesktop, unwrap } from '@renderer/services/desktop'
import type { CreatorPost } from '@renderer/stores/creator-store'
import type { MineSource, Nugget } from '@renderer/stores/mine-store'

export async function resolveScheduleMedia(nugget: Nugget, source: MineSource | null): Promise<string | null> {
  if (nugget.localVideoPath) return nugget.localVideoPath

  const assetId = source ? mediaAssetId(source.url) : null
  if (!assetId || !source || !window.clipora?.media.exportCut) return null

  try {
    const saved = await unwrap(
      await getDesktop().media.exportCut({
        assetId,
        suggestedName: `${nugget.title || 'Clipora cut'}.mp4`,
        sourceStartMs: nugget.startMs,
        durationMs: Math.max(1_000, nugget.endMs - nugget.startMs),
      }),
    )
    return saved.path
  } catch {
    return null
  }
}

export async function runScheduleDelivery(input: {
  post: CreatorPost
  nugget: Nugget | null
  source: MineSource | null
}): Promise<Pick<CreatorPost, 'status' | 'detail' | 'mediaPath' | 'openedAt'>> {
  const mediaPath = input.post.mediaPath ?? (input.nugget ? await resolveScheduleMedia(input.nugget, input.source) : null)
  if (!mediaPath) {
    return {
      status: 'failed',
      detail: 'No cut file on this Mac yet — save the batch from Home, then retry.',
      mediaPath: null,
      openedAt: null,
    }
  }

  try {
    const caption = captionForUpload(input.post.caption, input.post.hashtags)
    const result = await unwrap(
      await getDesktop().social.publish({
        destinations: input.post.destinations,
        caption,
        mediaPath,
        title: input.post.clipTitles[0] ?? undefined,
      }),
    )

    if (result.published > 0 && result.failed === 0) {
      return {
        status: 'published',
        detail: result.results.map((item) => item.detail).join(' · '),
        mediaPath,
        openedAt: Date.now(),
      }
    }

    if (result.published > 0) {
      const failed = result.results.filter((item) => !item.ok).map((item) => item.detail)
      return {
        status: 'published',
        detail: `Posted ${result.published}. ${failed.join(' · ')}`,
        mediaPath,
        openedAt: Date.now(),
      }
    }

    return {
      status: 'failed',
      detail: result.results.map((item) => item.detail).join(' · ') || 'Nothing was posted.',
      mediaPath,
      openedAt: null,
    }
  } catch (cause) {
    return {
      status: 'failed',
      detail: cause instanceof Error ? cause.message : 'Publish failed.',
      mediaPath,
      openedAt: null,
    }
  }
}

/** Kept for manual “open upload page” actions if needed later. */
export async function openScheduleUpload(input: {
  destinations: CreatorDestinationId[]
  caption: string
  hashtags: string[]
  mediaPath: string | null
}): Promise<{ opened: number; copied: boolean; revealed: boolean }> {
  return unwrap(
    await getDesktop().social.openUpload({
      destinations: input.destinations,
      caption: captionForUpload(input.caption, input.hashtags),
      mediaPath: input.mediaPath,
    }),
  )
}

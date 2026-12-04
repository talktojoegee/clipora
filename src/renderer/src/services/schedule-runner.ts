import { runScheduleDelivery } from '@renderer/services/prepare-schedule'
import { useCreatorStore, type CreatorPost } from '@renderer/stores/creator-store'
import { useMineStore } from '@renderer/stores/mine-store'

const dueSkewMs = 2_000

export function dueSchedulePosts(now = Date.now()): CreatorPost[] {
  return useCreatorStore.getState().posts.filter((post) => {
    if (post.kind !== 'queued') return false
    if (post.status !== 'waiting' && post.status !== 'ready') return false
    if (post.whenAt == null) return false
    return post.whenAt <= now + dueSkewMs
  })
}

export async function deliverSchedulePost(post: CreatorPost): Promise<void> {
  const store = useCreatorStore.getState()
  store.updatePost(post.id, {
    status: 'ready',
    detail: 'Posting to connected accounts…',
  })
  const nugget = useMineStore.getState().nuggets.find((item) => item.id === post.clipId) ?? null
  const source = useMineStore.getState().source
  const next = await runScheduleDelivery({ post, nugget, source })
  store.updatePost(post.id, next)
}

export async function deliverDueSchedulePosts(now = Date.now()): Promise<number> {
  const due = dueSchedulePosts(now)
  for (const post of due) {
    await deliverSchedulePost(post)
  }
  return due.length
}

export function startScheduleRunner(): () => void {
  let alive = true
  const tick = (): void => {
    if (!alive) return
    void deliverDueSchedulePosts().catch(() => undefined)
  }
  tick()
  const timer = window.setInterval(tick, 15_000)
  return () => {
    alive = false
    window.clearInterval(timer)
  }
}

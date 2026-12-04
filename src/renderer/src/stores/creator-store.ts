import { create } from 'zustand'
import type { CreatorDestinationId } from '@renderer/data/social-platforms'

export type CreatorPostStatus = 'draft' | 'waiting' | 'ready' | 'opened' | 'published' | 'failed'

export interface CreatorPost {
  id: string
  savedAt: number
  kind: 'draft' | 'queued'
  status: CreatorPostStatus
  clipId: string
  clipTitles: string[]
  destinations: CreatorDestinationId[]
  platforms: string[]
  caption: string
  hashtags: string[]
  whenAt: number | null
  whenLabel: string
  repeat: 'none' | 'daily' | 'weekly'
  detail: string
  mediaPath: string | null
  openedAt: number | null
}

interface CreatorState {
  posts: CreatorPost[]
  addPosts: (posts: CreatorPost[]) => void
  updatePost: (id: string, patch: Partial<CreatorPost>) => void
  removePost: (id: string) => void
}

const storageKey = 'clipora-creator-queue'

function readPosts(): CreatorPost[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey) ?? '[]') as unknown
    return Array.isArray(parsed) ? parsed.map(normalizePost).filter((post): post is CreatorPost => post != null) : []
  } catch {
    return []
  }
}

function writePosts(posts: CreatorPost[]): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(storageKey, JSON.stringify(posts))
}

function normalizePost(value: unknown): CreatorPost | null {
  if (!value || typeof value !== 'object' || !('id' in value) || !('kind' in value)) return null
  const row = value as Partial<CreatorPost> & { id: string; kind: 'draft' | 'queued' }
  const destinations = Array.isArray(row.destinations)
    ? row.destinations.filter((item): item is CreatorDestinationId => typeof item === 'string')
    : []
  return {
    id: row.id,
    savedAt: typeof row.savedAt === 'number' ? row.savedAt : Date.now(),
    kind: row.kind,
    status: row.status ?? (row.kind === 'draft' ? 'draft' : 'waiting'),
    clipId: typeof row.clipId === 'string' ? row.clipId : row.id,
    clipTitles: Array.isArray(row.clipTitles) ? row.clipTitles.filter((item): item is string => typeof item === 'string') : [],
    destinations,
    platforms: Array.isArray(row.platforms) ? row.platforms.filter((item): item is string => typeof item === 'string') : [],
    caption: typeof row.caption === 'string' ? row.caption : '',
    hashtags: Array.isArray(row.hashtags) ? row.hashtags.filter((item): item is string => typeof item === 'string') : [],
    whenAt: typeof row.whenAt === 'number' ? row.whenAt : null,
    whenLabel: typeof row.whenLabel === 'string' ? row.whenLabel : 'Draft',
    repeat: row.repeat === 'daily' || row.repeat === 'weekly' ? row.repeat : 'none',
    detail: typeof row.detail === 'string' ? row.detail : row.kind === 'draft' ? 'Draft on this Mac.' : 'Waiting on this Mac.',
    mediaPath: typeof row.mediaPath === 'string' ? row.mediaPath : null,
    openedAt: typeof row.openedAt === 'number' ? row.openedAt : null,
  }
}

export const useCreatorStore = create<CreatorState>((set, get) => ({
  posts: readPosts(),
  addPosts: (posts) => {
    const next = [...posts, ...get().posts].slice(0, 80)
    writePosts(next)
    set({ posts: next })
  },
  updatePost: (id, patch) => {
    const next = get().posts.map((post) => (post.id === id ? { ...post, ...patch } : post))
    writePosts(next)
    set({ posts: next })
  },
  removePost: (id) => {
    const next = get().posts.filter((post) => post.id !== id)
    writePosts(next)
    set({ posts: next })
  },
}))

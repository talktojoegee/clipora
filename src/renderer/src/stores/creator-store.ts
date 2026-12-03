import { create } from 'zustand'

export interface CreatorPost {
  id: string
  savedAt: number
  kind: 'draft' | 'queued'
  clipTitles: string[]
  platforms: string[]
  caption: string
  hashtags: string[]
  whenAt: number | null
  whenLabel: string
  repeat: 'none' | 'daily' | 'weekly'
}

interface CreatorState {
  posts: CreatorPost[]
  addPosts: (posts: CreatorPost[]) => void
  removePost: (id: string) => void
}

const storageKey = 'clipora-creator-queue'

function readPosts(): CreatorPost[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey) ?? '[]') as unknown
    return Array.isArray(parsed) ? parsed.filter(isPost) : []
  } catch {
    return []
  }
}

function writePosts(posts: CreatorPost[]): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(storageKey, JSON.stringify(posts))
}

function isPost(value: unknown): value is CreatorPost {
  return typeof value === 'object' && value !== null && 'id' in value && 'kind' in value
}

export const useCreatorStore = create<CreatorState>((set, get) => ({
  posts: readPosts(),
  addPosts: (posts) => {
    const next = [...posts, ...get().posts].slice(0, 80)
    writePosts(next)
    set({ posts: next })
  },
  removePost: (id) => {
    const next = get().posts.filter((post) => post.id !== id)
    writePosts(next)
    set({ posts: next })
  },
}))

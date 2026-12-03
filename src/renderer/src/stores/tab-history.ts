import { create } from 'zustand'

interface TabHistoryState {
  stack: string[]
  record: (path: string) => void
  pop: () => string | null
}

export const useTabHistory = create<TabHistoryState>((set, get) => ({
  stack: [],
  record: (path) =>
    set((state) => (state.stack.at(-1) === path ? state : { stack: [...state.stack, path].slice(-40) })),
  pop: () => {
    const stack = get().stack
    const previous = stack.at(-2)
    if (!previous) return null
    set({ stack: stack.slice(0, -1) })
    return previous
  },
}))

export function tabLabel(path: string): string {
  if (path === '/') return 'Home'
  if (path === '/creator') return 'Content Creator'
  if (path === '/downloader') return 'Downloader'
  if (path === '/account') return 'Profile'
  if (path === '/subscription') return 'Subscription'
  if (path === '/tutorial') return 'Tutorial'
  if (path === '/settings') return 'Settings'
  if (path === '/studio' || path === '/editor') return 'Studio'
  if (path === '/obs') return 'OBS'
  if (path === '/projects') return 'Projects'
  if (path === '/runtime') return 'Runtime'
  return 'Previous'
}

import { create } from 'zustand'

export interface AppToast {
  id: string
  title: string
  body: string
  createdAt: number
}

interface ToastState {
  toasts: AppToast[]
  push: (title: string, body: string) => void
  dismiss: (id: string) => void
}

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  push: (title, body) => {
    const toast: AppToast = {
      id: crypto.randomUUID(),
      title: title.trim() || 'Clipora',
      body: body.trim(),
      createdAt: Date.now(),
    }
    set({ toasts: [...get().toasts, toast].slice(-4) })
    window.setTimeout(() => {
      get().dismiss(toast.id)
    }, 8_000)
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((toast) => toast.id !== id) }),
}))

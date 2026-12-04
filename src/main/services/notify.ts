import { Notification } from 'electron'
import { APP_NAME } from '@shared/constants/app'
import { resolveAppIconPath } from '../app-icon'

type ToastPayload = { title: string; body: string }

let broadcastToast: ((payload: ToastPayload) => void) | null = null

export function setNotifyBroadcast(broadcast: ((payload: ToastPayload) => void) | null): void {
  broadcastToast = broadcast
}

export function showDesktopNotification(input: {
  title: string
  body: string
  onClick?: () => void
}): { os: boolean; toast: boolean } {
  const title = input.title.trim() || APP_NAME
  const body = input.body.trim()
  let toast = false
  if (broadcastToast && body) {
    broadcastToast({ title, body })
    toast = true
  }

  if (!Notification.isSupported()) return { os: false, toast }

  try {
    const icon = resolveAppIconPath() ?? undefined
    const note = new Notification({
      title,
      body,
      silent: false,
      ...(icon ? { icon } : {}),
    })
    if (input.onClick) note.on('click', () => input.onClick?.())
    note.on('failed', () => {
      // Unsigned Mac builds often fail OS delivery; in-app toast still shows.
    })
    note.show()
    return { os: true, toast }
  } catch {
    return { os: false, toast }
  }
}

export function cliporaNotify(title: string, body: string, onClick?: () => void): boolean {
  const result = showDesktopNotification({ title, body, onClick })
  return result.os || result.toast
}

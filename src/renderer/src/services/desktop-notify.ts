import { getDesktop } from '@renderer/services/desktop'
import { useToastStore } from '@renderer/stores/toast-store'

export async function desktopNotify(title: string, body: string): Promise<void> {
  try {
    await getDesktop().app.notify({ title, body })
  } catch {
    useToastStore.getState().push(title, body)
  }
}

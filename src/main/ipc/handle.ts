import type { IpcError, IpcResult } from '@shared/schemas/ipc'
import type { ZodType } from 'zod'
import { ipcMain } from 'electron'

export function handleIpc<TSchema extends ZodType, TResult>(
  channel: string,
  schema: TSchema,
  handler: (input: TSchema['_output']) => Promise<TResult> | TResult,
): void {
  ipcMain.handle(channel, async (_event, payload): Promise<IpcResult<TResult>> => {
    const parsed = schema.safeParse(payload)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      const path = issue?.path?.length ? issue.path.join('.') : 'request'
      const detail = issue?.message ? `${path}: ${issue.message}` : 'The request was rejected.'
      return {
        ok: false,
        error: { code: 'invalid-payload', message: detail.includes('rejected') ? detail : `The request was rejected (${detail}).` },
      }
    }

    try {
      const data = await handler(parsed.data)
      return { ok: true, data }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The request failed.'
      const result: IpcError = { code: 'handler-failed', message }
      return { ok: false, error: result }
    }
  })
}

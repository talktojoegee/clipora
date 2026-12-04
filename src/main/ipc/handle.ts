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
      const friendly =
        issue?.code === 'invalid_type' && issue.expected === 'integer'
          ? 'This project could not be saved because a timeline value was not a whole number. Try Save again.'
          : detail.includes('rejected')
            ? detail
            : `The request was rejected (${detail}).`
      return {
        ok: false,
        error: { code: 'invalid-payload', message: friendly },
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

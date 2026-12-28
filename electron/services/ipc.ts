import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { IpcMain, IpcMainInvokeEvent, WebContents } from 'electron'
import type { IpcChannel, IpcContract } from '@shared/types'

export interface AppPage {
  /** Адрес dev-сервера; в установленном приложении не задаётся. */
  devUrl?: string
  indexFile: string
}

/** Это страница самого приложения, а не любая другая, оказавшаяся в окне. */
export function isAppUrl(value: string, page: AppPage, platform: NodeJS.Platform = process.platform): boolean {
  try {
    const url = new URL(value)
    if (page.devUrl) return url.origin === new URL(page.devUrl).origin
    if (url.protocol !== 'file:') return false
    const norm = (path: string) => (platform === 'win32' ? resolve(path).toLowerCase() : resolve(path))
    return norm(fileURLToPath(url)) === norm(page.indexFile)
  } catch {
    return false
  }
}

export function isTrustedSender(event: IpcMainInvokeEvent, contents: WebContents | undefined, page: AppPage): boolean {
  const frame = event.senderFrame
  return Boolean(contents && event.sender === contents && frame && frame.parent === null && isAppUrl(frame.url, page))
}

/** Регистрация обработчиков: сначала отправитель, потом разбор входа, и только затем действие. */
export function createIpcHandle(ipc: Pick<IpcMain, 'handle'>, trusted: (event: IpcMainInvokeEvent) => boolean) {
  return <C extends IpcChannel, Input>(
    channel: C,
    parse: (value: unknown) => Input,
    run: (input: Input, event: IpcMainInvokeEvent) => IpcContract[C]['result'] | Promise<IpcContract[C]['result']>
  ): void => {
    ipc.handle(channel, (event, value: unknown) => {
      if (!trusted(event)) throw new Error('Запрос от неизвестного отправителя')
      return run(parse(value), event)
    })
  }
}

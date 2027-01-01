import { clipboard, Menu, type BrowserWindow, type MenuItemConstructorOptions, type WebContents } from 'electron'
import { isWebUrl, toAddress } from './browser-data'

/** Контекстное меню страницы. Системное: только оно рисуется поверх WebContentsView, не трогая страницу. */
export function showPageMenu(host: BrowserWindow, page: WebContents, info: Electron.ContextMenuParams, ru: boolean, open: (url: string) => void): void {
  const t = (rus: string, eng: string) => (ru ? rus : eng)
  const history = page.navigationHistory
  const groups: MenuItemConstructorOptions[][] = []
  const { linkURL, srcURL, mediaType, editFlags, isEditable } = info
  const text = info.selectionText.trim()
  if (isWebUrl(linkURL)) groups.push([
    { label: t('Открыть ссылку в новой вкладке', 'Open link in new tab'), click: () => open(linkURL) },
    { label: t('Копировать адрес ссылки', 'Copy link address'), click: () => clipboard.writeText(linkURL) }
  ])
  if (mediaType === 'image' && isWebUrl(srcURL)) groups.push([
    { label: t('Открыть картинку в новой вкладке', 'Open image in new tab'), click: () => open(srcURL) },
    { label: t('Сохранить картинку', 'Save image'), click: () => page.downloadURL(srcURL) },
    { label: t('Копировать картинку', 'Copy image'), click: () => page.copyImageAt(info.x, info.y) }
  ])
  if (isEditable) groups.push([
    { label: t('Отменить', 'Undo'), enabled: editFlags.canUndo, click: () => page.undo() },
    { label: t('Вырезать', 'Cut'), enabled: editFlags.canCut, click: () => page.cut() },
    { label: t('Копировать', 'Copy'), enabled: editFlags.canCopy, click: () => page.copy() },
    { label: t('Вставить', 'Paste'), enabled: editFlags.canPaste, click: () => page.paste() },
    { label: t('Выделить всё', 'Select all'), click: () => page.selectAll() }
  ])
  else if (text) {
    const search = toAddress(text)
    groups.push([
      { label: t('Копировать', 'Copy'), click: () => page.copy() },
      { label: t('Найти в новой вкладке', 'Search in new tab'), enabled: Boolean(search), click: () => search && open(search) }
    ])
  }
  if (!groups.length) groups.push([
    { label: t('Назад', 'Back'), enabled: history.canGoBack(), click: () => history.goBack() },
    { label: t('Вперёд', 'Forward'), enabled: history.canGoForward(), click: () => history.goForward() },
    { label: t('Обновить', 'Reload'), click: () => page.reload() },
    { label: t('Копировать адрес страницы', 'Copy page address'), click: () => clipboard.writeText(page.getURL()) }
  ])
  Menu.buildFromTemplate(groups.flatMap((group, at) => (at ? [{ type: 'separator' as const }, ...group] : group))).popup({ window: host })
}

const ERRORS: [RegExp, string, string][] = [
  [/NAME_NOT_RESOLVED/, 'Сайт не найден. Проверьте адрес.', 'Site not found. Check the address.'],
  [/INTERNET_DISCONNECTED/, 'Нет подключения к интернету.', 'No internet connection.'],
  [/TIMED_OUT/, 'Сайт слишком долго не отвечает.', 'The site took too long to respond.'],
  [/CONNECTION_/, 'Не удалось соединиться с сайтом.', 'Could not connect to the site.'],
  [/CERT_|SSL_/, 'Соединение с сайтом небезопасно.', 'The connection is not secure.']
]

export function errorText(code: string, ru: boolean): string {
  const found = ERRORS.find(([pattern]) => pattern.test(code))
  return found ? `${found[ru ? 1 : 2]} (${code})` : code
}

import { linkAt, safeUrl } from '@shared/links'

function linkFrom(event: MouseEvent): string | null {
  const target = event.target instanceof Element ? event.target : null
  const anchor = target?.closest('a[href]')
  if (anchor) return safeUrl(anchor.getAttribute('href'))
  // обычный текст и поля: только с Ctrl (⌘), чтобы клик по-прежнему ставил курсор и нажимал кнопки
  if (event.button !== 0 || !(event.ctrlKey || event.metaKey)) return null
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    return target.selectionStart === null ? null : linkAt(target.value, target.selectionStart)
  }
  const range = document.caretRangeFromPoint(event.clientX, event.clientY)
  const node = range?.startContainer
  return node instanceof Text ? linkAt(node.data, range!.startOffset) : null
}

/** Один обработчик на всё окно: работает и в диалогах, и в уведомлениях. */
export function installLinkPolicy(): () => void {
  const open = (event: MouseEvent) => {
    if (event.button > 1) return
    const url = linkFrom(event)
    // якорь никогда не уводит само окно приложения, даже с неподходящим адресом
    if (url || (event.target instanceof Element && event.target.closest('a[href]:not([href^="#"])'))) event.preventDefault()
    if (!url) return
    event.stopPropagation()
    void window.appApi.openLink(url)
  }
  document.addEventListener('click', open, true)
  document.addEventListener('auxclick', open, true)
  return () => {
    document.removeEventListener('click', open, true)
    document.removeEventListener('auxclick', open, true)
  }
}

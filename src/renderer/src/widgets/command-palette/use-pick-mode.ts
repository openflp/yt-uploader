import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { cancelQuickPick, commitQuickPick, useQuickPick, type QuickPickItem } from './quick-pick'

/** Режим выбора (quick pick): состояние, предпросмотр и клавиатура. */
export function usePickMode(open: boolean, onClose: () => void) {
  const livePick = useQuickPick()
  const [heldPick, setHeldPick] = useState(livePick)
  useEffect(() => {
    if (livePick) setHeldPick(livePick)
  }, [livePick])
  const pick = livePick ?? (open ? null : heldPick)
  const [pickCursor, setPickCursor] = useState(0)
  const pickSerial = livePick?.serial
  // Строки поиска нет, поэтому клавиатуру принимает сам контейнер списка: фокус ставится на него при открытии режима.
  const commandRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open || !livePick) return
    let inner = 0
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => commandRef.current?.focus({ preventScroll: true }))
    })
    return () => {
      cancelAnimationFrame(outer)
      cancelAnimationFrame(inner)
    }
  }, [open, pickSerial])
  useEffect(() => {
    if (!livePick) return
    setPickCursor(Math.max(0, livePick.items.findIndex((item) => item.picked)))
    // обновление списка (updateQuickPick) не сбрасывает поиск и курсор: сброс только при новом открытии
  }, [pickSerial])
  // Поиска в режиме выбора нет: вариантов мало, показываются все.
  const pickRows = pick?.items ?? []
  const pickIndex = pickRows.length ? Math.min(pickCursor, pickRows.length - 1) : -1
  const pickActive = pickIndex >= 0 ? pickRows[pickIndex] : null
  // Предпросмотр: курсор встал на вариант (в том числе при открытии на текущем значении).
  useEffect(() => {
    if (livePick && pickActive) livePick.onActive?.(pickActive)
  }, [pickSerial, pickActive?.id])
  // Любое закрытие палитры (Esc, клик мимо, сочетание клавиш) отменяет режим выбора.
  useEffect(() => {
    if (!open) cancelQuickPick()
  }, [open])

  const choosePick = (item: QuickPickItem | undefined) => {
    if (!item) return
    const stay = pick?.stay === true
    commitQuickPick(item)
    if (!stay) onClose()
  }

  const onPickKey = (event: KeyboardEvent) => {
    const count = pickRows.length
    const at = pickIndex < 0 ? 0 : pickIndex
    if (event.key === 'ArrowDown' && count) setPickCursor(Math.min(count - 1, pickIndex < 0 ? 0 : at + 1))
    else if (event.key === 'ArrowUp' && count) setPickCursor(Math.max(0, at - 1))
    else if (event.key === 'Home' && count) setPickCursor(0)
    else if (event.key === 'End' && count) setPickCursor(count - 1)
    else if (event.key === 'Enter') choosePick(pickActive ?? undefined)
    // Как в VS Code: Backspace возвращает к списку команд.
    else if (event.key === 'Backspace' && pick?.back) cancelQuickPick()
    else return
    event.preventDefault()
  }

  const clearHeld = () => setHeldPick(null)
  return { pick, pickSerial, pickRows, pickIndex, commandRef, setPickCursor, choosePick, onPickKey, clearHeld }
}

export type PickMode = ReturnType<typeof usePickMode>

// Раскладка заголовка окна: оверлей меню, подавление лишних перерисовок.
import { useEffect } from 'react'
import { getAppSettings, subscribeAppSettings } from '@/features/settings/app-settings'
import { isFullScreen, subscribeFullScreen } from '@/shared/lib/fullscreen'
import { whenTitlebar } from './titlebar-host'

const OVERLAY_FLOOR_PX = 138

const OVERLAY_MAX_PX = 400

type OverlayApi = {
  visible: boolean
  getTitlebarAreaRect: () => { x: number; width: number }
  addEventListener: (type: 'geometrychange', listener: () => void) => void
  removeEventListener: (type: 'geometrychange', listener: () => void) => void
}

// Ширину системных кнопок справа считаем один раз и обновляем только при реальном изменении геометрии окна
// (resize / geometrychange). Раньше CSS брал её из env(titlebar-area-*) на каждом пересчёте стилей, а при
// потере и возврате фокуса Chromium на мгновение отдаёт другие значения, и правая группа
// (sidebar / player / настройки) дёргалась. Явная --tpl-overlay-width перекрывает env() в styles.css.
export function useStableOverlay(): void {
  useEffect(() => whenTitlebar((bar) => {
    const overlay = (navigator as Navigator & { windowControlsOverlay?: OverlayApi }).windowControlsOverlay
    let last = -1
    let frame = 0
    const apply = (value: number) => {
      if (value === last) return
      last = value
      bar.style.setProperty('--tpl-overlay-width', `${value}px`)
    }
    // null — значение сейчас ненадёжно (нет фокуса, выброс): ничего не меняем.
    const read = (force: boolean): number | null => {
      // во время смены фокуса значения ненадёжны: пропускаем, пока окно не в фокусе
      if (!force && !document.hasFocus()) return null
      // В полноэкранном режиме системных кнопок справа нет: место под них не резервируем.
      if (isFullScreen()) return 0
      // Системные кнопки не масштабируются: в CSS-пикселях их ширина обратна масштабу. Без деления
      // при 150% под них резервировалось в полтора раза больше места, и правая группа съезжала влево.
      const zoom = getAppSettings().settings.uiScale / 100
      const floor = bar.classList.contains('cet-windows') ? OVERLAY_FLOOR_PX / zoom : 0
      let value = floor
      if (overlay?.visible) {
        const rect = overlay.getTitlebarAreaRect()
        const width = window.innerWidth - rect.x - rect.width
        if (!(rect.width > 0) || width < 0 || width > OVERLAY_MAX_PX) return null
        value = Math.max(width, floor)
      }
      return Math.round(value)
    }
    // Разворот окна и диалог дают промежуточные прямоугольники overlay. Значение принимается,
    // только если оно совпало в двух кадрах подряд при неизменной ширине окна.
    const schedule = () => {
      cancelAnimationFrame(frame)
      const width = window.innerWidth
      frame = requestAnimationFrame(() => {
        const first = read(false)
        if (first === null) return
        frame = requestAnimationFrame(() => {
          if (window.innerWidth !== width) return
          const second = read(false)
          if (second !== null && second === first) apply(second)
        })
      })
    }
    const initial = read(true)
    if (initial !== null) apply(initial)
    window.addEventListener('resize', schedule)
    overlay?.addEventListener('geometrychange', schedule)
    const offSettings = subscribeAppSettings(schedule)
    // Вход и выход из fullscreen: при входе резерв снимается сразу, не дожидаясь двух устоявшихся кадров;
    // при выходе значение придёт обычным путём (geometrychange / resize).
    const offFullScreen = subscribeFullScreen(() => {
      if (isFullScreen()) {
        cancelAnimationFrame(frame)
        apply(0)
        return
      }
      schedule()
    })
    return () => {
      cancelAnimationFrame(frame)
      offFullScreen()
      offSettings()
      window.removeEventListener('resize', schedule)
      overlay?.removeEventListener('geometrychange', schedule)
    }
  }), [])
}

// При потере фокуса окна cet-titlebar вешает на заголовок класс .inactive, а Chromium заново считает :focus-visible
// у последней нажатой кнопки: кнопки окна и правая группа мигают. Вид заголовка не должен зависеть от фокуса окна:
// гасим .inactive сразу при появлении (MutationObserver срабатывает до отрисовки кадра) и снимаем фокус с
// кнопки заголовка, когда окно его теряет.
export function useCalmTitlebar(): void {
  useEffect(() => whenTitlebar((bar) => {
    const calm = () => {
      if (bar.classList.contains('inactive')) bar.classList.remove('inactive')
    }
    calm()
    const observer = new MutationObserver(calm)
    observer.observe(bar, { attributes: true, attributeFilter: ['class'] })
    const onBlur = () => {
      const active = document.activeElement
      if (active instanceof HTMLElement && bar.contains(active)) active.blur()
    }
    window.addEventListener('blur', onBlur)
    return () => {
      observer.disconnect()
      window.removeEventListener('blur', onBlur)
    }
  }), [])
}

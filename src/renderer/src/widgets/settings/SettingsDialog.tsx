import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/shared/ui/dialog'
import { Hint } from '@/shared/ui/tooltip'
import { AxisScroll } from '@/shared/ui/axis-scroll'
import { SHORTCUTS, EDITABLE_SHORTCUTS, shortcutOf, usePrefs, type ShortcutId } from '@/features/settings'
import { languagePacks, useI18n } from '@/shared/i18n'
import { HeadCloseIcon, ExpandIcon, RestoreIcon, ShrinkIcon } from './settings-icons'
import { AppearancePage } from './appearance-page'
import { LanguagePage } from './language-page'
import { LABEL, SEARCH_DELAY, SIDE_MAX, SIDE_MIN, readStoredSection, sectionItems, writeStoredSection, type SettingsSection } from './settings-model'
import { SettingsNav } from './settings-nav'
import { FindContext, Hl, SettleContext } from './settings-ui'
import { ShortcutDialogs } from './shortcut-dialogs'
import { ShortcutsPage } from './shortcuts-page'
import { SystemPage } from './system-page'
import { UpdatePage } from './update-page'
import { useShortcutCapture, type Conflict } from './use-shortcut-capture'
import { useSideWidth } from './use-side-width'

export type { SettingsSection }

function keepSelect(event: { preventDefault: () => void; target: EventTarget | null }) {
  const target = event.target
  if (!(target instanceof Element)) return
  if (target.closest('[data-slot="select-content"], [data-slot="dropdown-menu-content"], .hist-menu')) event.preventDefault()
}

export function SettingsDialog({ open, onClose, section: requested }: { open: boolean; onClose: () => void; section?: SettingsSection }) {
  const { pack } = useI18n()
  usePrefs()
  const shortcutsChanged = SHORTCUTS.some((item) => shortcutOf(item.id) !== item.def)
  const [query, setQuery] = useState('')
  const [applied, setApplied] = useState('')
  const [section, setSection] = useState<SettingsSection>(() => requested ?? readStoredSection())
  const [capture, setCapture] = useState<ShortcutId | null>(null)
  const [conflict, setConflict] = useState<Conflict>(null)
  const [confirmShortcutReset, setConfirmShortcutReset] = useState(false)
  const [settle, setSettle] = useState(0)
  const bumpSettle = useCallback(() => setSettle((count) => count + 1), [])
  const [maximized, setMaximized] = useState(false)
  // иконка «развернуть/вернуть» анимируется только после первого переключения, а не при открытии окна
  const [toggled, setToggled] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const { side, onResize, onResizeKey } = useSideWidth()
  const packs = languagePacks()

  const toggleMax = () => {
    setToggled(true)
    setMaximized((prev) => !prev)
  }

  const typed = query.trim().toLowerCase()
  const needle = applied
  const shortcutWords = EDITABLE_SHORTCUTS.map((item) => `${String(pack[LABEL[item.id]])} ${shortcutOf(item.id)}`).join('\n')
  const sections = useMemo(() => {
    const rows: { id: SettingsSection; title: string; items: string[] }[] = [
      { id: 'system', title: pack.settingsSystem, items: sectionItems('system', pack, []) },
      { id: 'appearance', title: pack.settingsAppearance, items: sectionItems('appearance', pack, []) },
      { id: 'language', title: pack.language, items: sectionItems('language', pack, packs.map((item) => item.name)) },
      { id: 'shortcuts', title: pack.settingsShortcuts, items: sectionItems('shortcuts', pack, shortcutWords.split('\n')) },
      { id: 'updates', title: pack.settingsUpdates, items: sectionItems('updates', pack, []) }
    ]
    const counted = rows.map((row) => ({ id: row.id, title: row.title, count: needle ? row.items.filter((item) => item.toLowerCase().includes(needle)).length : 0 }))
    if (!needle) return counted
    return counted.filter((row) => row.count > 0)
  }, [needle, pack, packs, shortcutWords])

  // Поиск запускается с небольшой задержкой после ввода.
  // Очистка поля применяется сразу.
  useEffect(() => {
    if (!typed) {
      setApplied('')
      return
    }
    const timer = window.setTimeout(() => setApplied(typed), SEARCH_DELAY)
    return () => window.clearTimeout(timer)
  }, [typed])

  useEffect(() => {
    if (!open) {
      setCapture(null)
      setConflict(null)
      return
    }
    setQuery('')
    setApplied('')
    // Явно запрошенная секция (справка, сочетание клавиш) побеждает; иначе — последняя открытая.
    setSection(requested ?? readStoredSection())
  }, [open, requested])

  // Запоминаем вкладку только при обычном выборе: поиск временно подменяет секцию и память не трогает.
  useEffect(() => {
    if (open && !needle) writeStoredSection(section)
  }, [open, section, needle])

  useEffect(() => {
    if (!sections.length) return
    if (!sections.some((item) => item.id === section)) setSection(sections[0].id)
  }, [section, sections])

  useShortcutCapture(capture, setCapture, setConflict, pack)

  useEffect(() => {
    if (!open || capture) return
    const onFind = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.shiftKey || !(event.ctrlKey || event.metaKey)) return
      if (event.code !== 'KeyF') return
      event.preventDefault()
      event.stopPropagation()
      searchRef.current?.focus()
      searchRef.current?.select()
    }
    window.addEventListener('keydown', onFind, true)
    return () => window.removeEventListener('keydown', onFind, true)
  }, [open, capture])

  const title = sections.length > 0 ? sections.find((item) => item.id === section)?.title ?? '' : pack.settings

  return (
    <FindContext.Provider value={needle}>
    <SettleContext.Provider value={bumpSettle}>
    <Dialog open={open} onOpenChange={(next) => { if (!next && !conflict && !confirmShortcutReset) onClose() }}>
      <DialogContent
        className={maximized ? 'settings-window is-max' : 'settings-window'}
        overlayClassName="scrim-settings"
        data-no-track-nav=""
        showCloseButton={false}
        onPointerDownOutside={keepSelect}
        onFocusOutside={keepSelect}
      >
        <DialogDescription className="sr-only">{pack.settingsNote}</DialogDescription>
        <div className="st-shell">
          <SettingsNav {...{ searchRef, query, setQuery, sections, section, setSection, needle }} />
          <div
            className="st-resizer"
            role="separator"
            aria-orientation="vertical"
            aria-label={pack.listWidth}
            aria-valuemin={SIDE_MIN}
            aria-valuemax={SIDE_MAX}
            aria-valuenow={side}
            tabIndex={0}
            onPointerDown={onResize}
            onKeyDown={onResizeKey}
          />
          <div className="st-main" id="settings-panel" role="tabpanel" aria-labelledby={`settings-tab-${section}`}>
            <header
              className="st-head"
              onDoubleClick={(event) => {
                if (event.target instanceof Element && event.target.closest('button')) return
                toggleMax()
              }}
            >
              <DialogTitle asChild>
                <h3 className="st-head-title">
                  <Hl text={title} />
                  {needle && sections.length > 0 ? ` · ${pack.settingsResults}` : ''}
                </h3>
              </DialogTitle>
              <span className="st-head-actions">
                {section === 'shortcuts' && sections.length > 0 ? (
                  <Hint label={pack.settingsShortcutReset}>
                    <button type="button" className="icon-btn" aria-label={pack.settingsShortcutReset} disabled={!shortcutsChanged} onClick={() => setConfirmShortcutReset(true)}>
                      <RestoreIcon />
                    </button>
                  </Hint>
                ) : null}
                <Hint label={maximized ? pack.settingsMaximizeBack : pack.settingsMaximize}>
                  <button
                    type="button"
                    className="icon-btn st-max"
                    aria-label={maximized ? pack.settingsMaximizeBack : pack.settingsMaximize}
                    aria-pressed={maximized}
                    data-toggled={toggled || undefined}
                    onClick={toggleMax}
                  >
                    {maximized ? <ShrinkIcon key="back" /> : <ExpandIcon key="max" />}
                  </button>
                </Hint>
                <Hint label={`${pack.close} · Esc`} align="end">
                  <button type="button" className="icon-btn" aria-label={pack.close} onClick={onClose}>
                    <HeadCloseIcon />
                  </button>
                </Hint>
              </span>
            </header>
            {sections.length === 0 ? (
              <div className="st-empty">
                <span className="cmd-empty-title">{pack.noResults}</span>
                <span className="cmd-empty-hint">{pack.noResultsHint}</span>
              </div>
            ) : (
              <AxisScroll className="st-scroll" shade watch={`${section}:${settle}`}>
                {(ref) => (
                  <div ref={ref} className="cmd-scroll-body st-body">
                    {section === 'language' ? <LanguagePage /> : null}
                    {section === 'shortcuts' ? <ShortcutsPage capture={capture} onCapture={setCapture} /> : null}
                    {section === 'appearance' ? <AppearancePage /> : null}
                    {section === 'system' ? <SystemPage /> : null}
                    {section === 'updates' ? <UpdatePage /> : null}
                  </div>
                )}
              </AxisScroll>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
    <ShortcutDialogs {...{ conflict, setConflict, confirmShortcutReset, setConfirmShortcutReset }} />
    </SettleContext.Provider>
    </FindContext.Provider>
  )
}

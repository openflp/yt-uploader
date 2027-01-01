// Окна, открываемые из заголовка: настройки и «О программе».
import { useEffect, useState } from 'react'
import { GithubIcon } from '@/shared/ui/icons'
import { shortcutMatches } from '@/features/settings'
import { SettingsDialog, type SettingsSection } from '@/widgets/settings'
import { useI18n } from '@/shared/i18n'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'

function isSettingsSection(value: unknown): value is SettingsSection {
  return value === 'account' || value === 'uploads' || value === 'appearance' || value === 'language' || value === 'shortcuts' || value === 'system' || value === 'updates'
}

/** Диалог настроек: открывается кнопкой в заголовке, из меню, палитры и по сочетанию клавиш. */
export function SettingsHost() {
  const [open, setOpen] = useState(false)
  const [section, setSection] = useState<SettingsSection | undefined>(undefined)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!shortcutMatches('settings', event)) return
      event.preventDefault()
      setSection(undefined)
      setOpen((value) => !value)
    }
    const onOpen = (event: Event) => {
      const detail = event instanceof CustomEvent ? event.detail : undefined
      setSection(isSettingsSection(detail) ? detail : undefined)
      setOpen(true)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('tpl-open-settings', onOpen)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('tpl-open-settings', onOpen)
    }
  }, [])
  return <SettingsDialog open={open} section={section} onClose={() => setOpen(false)} />
}

// Окно «О программе»: имя и версия. Открывается из меню «Справка» и по команде нативного меню (macOS).
export function AboutHost() {
  const { pack } = useI18n()
  const [open, setOpen] = useState(false)
  const [version, setVersion] = useState('')
  useEffect(() => {
    const show = () => setOpen(true)
    window.addEventListener('tpl-open-about', show)
    const off = window.appApi?.onMenu((command) => {
      if (command === 'about') show()
    })
    return () => {
      window.removeEventListener('tpl-open-about', show)
      off?.()
    }
  }, [])
  useEffect(() => {
    if (!open || version) return
    void window.appApi?.appVersion().then(setVersion).catch(() => undefined)
  }, [open, version])
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="ask-dialog" size="sm" closeLabel={pack.close} data-no-track-nav="" onOpenAutoFocus={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>YT Uploader</DialogTitle>
          <DialogDescription>{pack.aboutVersion} {version || '—'}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <button type="button" className="btn" onClick={() => void window.appApi?.openRepository()}>
            <GithubIcon />
            <span>{pack.github}</span>
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

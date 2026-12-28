import { Fragment, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react'
import { AxisScroll } from '@/shared/ui/axis-scroll'
import { FadeText } from '@/shared/ui/fade-text'
import { Input } from '@/shared/ui/input'
import { useI18n } from '@/shared/i18n'
import { SearchIcon } from './settings-icons'
import { NAV_META, type SettingsSection } from './settings-model'
import { Hl } from './settings-ui'

export function SettingsNav({ searchRef, query, setQuery, sections, section, setSection, needle }: {
  searchRef: RefObject<HTMLInputElement | null>; query: string; setQuery: (value: string) => void; needle: string
  sections: { id: SettingsSection; title: string; count: number }[]; section: SettingsSection; setSection: (id: SettingsSection) => void
}) {
  const { pack } = useI18n()
  const onNavKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End']
    if (!keys.includes(event.key) || sections.length === 0) return
    event.preventDefault()
    const index = Math.max(0, sections.findIndex((item) => item.id === section))
    let next = index
    if (event.key === 'ArrowDown') next = (index + 1) % sections.length
    else if (event.key === 'ArrowUp') next = (index - 1 + sections.length) % sections.length
    else if (event.key === 'Home') next = 0
    else next = sections.length - 1
    const id = sections[next].id
    setSection(id)
    requestAnimationFrame(() => document.getElementById(`settings-tab-${id}`)?.focus())
  }

  return (
          <aside className="st-side">
            <span className="st-side-title">{pack.settings}</span>
            <label className="st-search">
              <SearchIcon />
              <Input variant="bare" ref={searchRef} value={query} placeholder={pack.settingsSearch} aria-label={pack.settingsSearch} onChange={(event) => setQuery(event.target.value)} />
            </label>
            <AxisScroll className="st-nav-scroll" shade watch={sections.map((item) => item.id).join(' ')}>
              {(ref) => (
                <div ref={ref} className="cmd-scroll-body st-nav" role="tablist" aria-orientation="vertical" aria-label={pack.settings} onKeyDown={onNavKey}>
                  {sections.map((item, index) => {
                    const { icon: NavIcon, group } = NAV_META[item.id]
                    const split = index > 0 && NAV_META[sections[index - 1].id].group !== group
                    return (
                      <Fragment key={item.id}>
                        {split ? <div className="st-nav-sep" role="presentation" /> : null}
                        <button
                          id={`settings-tab-${item.id}`}
                          type="button"
                          role="tab"
                          aria-selected={section === item.id}
                          aria-controls="settings-panel"
                          tabIndex={section === item.id ? 0 : -1}
                          className={section === item.id ? 'st-tab on' : 'st-tab'}
                          onClick={() => setSection(item.id)}
                        >
                          <NavIcon className="st-tab-icon" />
                          <FadeText className="st-tab-title"><Hl text={item.title} /></FadeText>
                          {needle ? <span className="st-count">{item.count}</span> : null}
                        </button>
                      </Fragment>
                    )
                  })}
                </div>
              )}
            </AxisScroll>
          </aside>
  )
}

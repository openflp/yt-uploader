import { AxisScroll } from '@/shared/ui/axis-scroll'
import { CommandInput } from '@/shared/ui/command'
import { ArrowLeftIcon, ArrowRightIcon } from '@/shared/ui/icons'
import { useI18n } from '@/shared/i18n'
import { cancelQuickPick } from './quick-pick'
import type { PickMode } from './use-pick-mode'

export type PaletteTab = 'all' | 'files' | 'commands'

export function PaletteHeader({ pick, query, setQuery, tabs, tab, setTab, stepTab }: {
  pick: PickMode['pick']; query: string; setQuery: (value: string) => void
  tabs: { id: PaletteTab; label: string }[]; tab: PaletteTab; setTab: (tab: PaletteTab) => void; stepTab: (dir: -1 | 1) => void
}) {
  const { pack } = useI18n()
  return (
    <>
        {pick ? null : (
        <div className="cmd-search">
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder={pack.searchLong}
            aria-label={pack.searchLong}
            onKeyDown={(event) => {
              if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
              const input = event.currentTarget
              const start = input.selectionStart ?? 0
              const end = input.selectionEnd ?? 0
              if (start !== end) return
              if (event.key === 'ArrowLeft' && start !== 0) return
              if (event.key === 'ArrowRight' && start !== input.value.length) return
              event.preventDefault()
              stepTab(event.key === 'ArrowLeft' ? -1 : 1)
            }}
          />
        </div>
        )}
        {pick ? (
          pick.title || pick.back ? (
            <div className="cmd-pick-head">
              {pick.back ? (
                <button type="button" className="cmd-tab-arrow" aria-label={pack.pickBack} onMouseDown={(event) => event.preventDefault()} onClick={() => cancelQuickPick()}>
                  <ArrowLeftIcon />
                </button>
              ) : null}
              {pick.title ? <span className="cmd-pick-title">{pick.title}</span> : null}
            </div>
          ) : null
        ) : null}
        {pick ? null : (
        <div className="cmd-tabs">
          <AxisScroll className="cmd-tabs-scroll" watch={tab}>
            {(ref) => (
              <div ref={ref} className="cmd-scroll-body cmd-tabs-body" role="tablist" aria-label={pack.sections}>
                {tabs.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    id={`cmd-tab-${item.id}`}
                    className={item.id === tab ? 'cmd-tab on' : 'cmd-tab'}
                    aria-selected={item.id === tab}
                    tabIndex={-1}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => setTab(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </AxisScroll>
          <span className="cmd-tab-keys">
            <button type="button" className="cmd-tab-arrow" aria-label={pack.prevSection} onMouseDown={(event) => event.preventDefault()} onClick={() => stepTab(-1)}>
              <ArrowLeftIcon />
            </button>
            <button type="button" className="cmd-tab-arrow" aria-label={pack.nextSection} onMouseDown={(event) => event.preventDefault()} onClick={() => stepTab(1)}>
              <ArrowRightIcon />
            </button>
          </span>
        </div>
        )}
    </>
  )
}

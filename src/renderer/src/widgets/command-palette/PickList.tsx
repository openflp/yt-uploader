import { AxisScroll } from '@/shared/ui/axis-scroll'
import { CommandList } from '@/shared/ui/command'
import { FadeText } from '@/shared/ui/fade-text'
import { ShortcutKeys } from '@/shared/ui/kbd'
import { useI18n } from '@/shared/i18n'
import { CheckIcon } from '@/shared/ui/icons'
import type { PickMode } from './use-pick-mode'

export function PickList({ mode }: { mode: PickMode & { pick: NonNullable<PickMode['pick']> } }) {
  const { pack } = useI18n()
  const { pick, pickSerial, pickRows, pickIndex, setPickCursor, choosePick } = mode
  return (
          <AxisScroll className="cmd-results" shade watch={`pick:${pickSerial}`}>
            {(ref) => (
              <CommandList ref={ref} className="cmd-scroll-body">
                {pickRows.length === 0 ? (
                  <div data-slot="command-empty">
                    <span className="cmd-empty-title">{pack.noResults}</span>
                    <span className="cmd-empty-hint">{pack.noResultsHint}</span>
                  </div>
                ) : (
                  <div className="cmd-pick" role="listbox" aria-label={pick.title ?? pick.placeholder}>
                    {pickRows.map((item, index) => {
                      const on = index === pickIndex
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className="cmd-row"
                          role="option"
                          aria-selected={on}
                          data-selected={on ? 'true' : 'false'}
                          ref={on ? (node) => node?.scrollIntoView({ block: 'nearest' }) : undefined}
                          onMouseDown={(event) => event.preventDefault()}
                          onMouseEnter={() => setPickCursor(index)}
                          onClick={() => choosePick(item)}
                        >
                          {item.icon ? (
                            <span className="cmd-glyph" aria-hidden="true">
                              {item.icon}
                            </span>
                          ) : null}
                          <FadeText className="cmd-label">{item.label}</FadeText>
                          {item.description ? <span className="cmd-desc">{item.description}</span> : null}
                          {item.shortcut ? (
                            <span className="cmd-keys">
                              <ShortcutKeys shortcut={item.shortcut} />
                            </span>
                          ) : null}
                          {item.picked ? (
                            <span className="cmd-mark" aria-label="✓">
                              <CheckIcon />
                            </span>
                          ) : null}
                        </button>
                      )
                    })}
                  </div>
                )}
              </CommandList>
            )}
          </AxisScroll>
  )
}

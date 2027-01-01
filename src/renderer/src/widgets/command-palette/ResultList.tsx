import { AxisScroll } from '@/shared/ui/axis-scroll'
import { CommandList } from '@/shared/ui/command'
import { FadeText } from '@/shared/ui/fade-text'
import { ShortcutKeys } from '@/shared/ui/kbd'
import { useI18n } from '@/shared/i18n'
import { FileIcon } from '@/shared/ui/icons'
import type { PaletteItem } from './channel-items'
import type { PaletteCommand } from './palette-commands'
import type { useVirtualList } from './use-virtual-list'

type Props = ReturnType<typeof useVirtualList> & {
  tab: string; total: number; fileCount: number; cmdCount: number; activeIndex: number
  rankedFiles: { video: PaletteItem }[]; rankedCommands: PaletteCommand[]
  fileCursor: (index: number) => number; commandCursor: (index: number) => number
  setCursor: (index: number) => void; choose: (index: number) => void
}

export function ResultList({ tab, total, fileCount, cmdCount, activeIndex, rankedFiles, rankedCommands, fileCursor, commandCursor, setCursor, choose, span, held, bindList, revealRef }: Props) {
  const { pack } = useI18n()
  const windowRows = rankedFiles.slice(span.start, span.end)
  return (
        <AxisScroll className="cmd-results" shade watch={tab} extent={total}>
          {(ref) => {
            held.current = ref
            return (
            <CommandList ref={bindList} className="cmd-scroll-body">
              {total === 0 ? (
                <div data-slot="command-empty">
                  <span className="cmd-empty-title">{pack.noResults}</span>
                  <span className="cmd-empty-hint">{pack.noResultsHint}</span>
                </div>
              ) : (
                <div className="cmd-virtual" role="listbox" aria-label={pack.uiVideo}>
                  {fileCount ? (
                    <div className="cmd-vsec cmd-vsec-files">
                    <div className="cmd-vhead">
                      <span className="cmd-heading-label">
                        {pack.uiVideo}
                      </span>
                    </div>
                  <div className="cmd-vrows">
                    {windowRows.map((row, offset) => {
                      const index = span.start + offset
                                      const on = fileCursor(index) === activeIndex
                      return (
                        <button
                          key={row.video.id}
                          type="button"
                          className="cmd-row"
                          role="option"
                          aria-selected={on}
                          data-selected={on ? 'true' : 'false'}
                          onMouseDown={(event) => event.preventDefault()}
                          onMouseEnter={() => {
                            revealRef.current = false
                            setCursor(fileCursor(index))
                          }}
                          onClick={() => choose(fileCursor(index))}
                        >
                          <span className="cmd-glyph" aria-hidden="true">
                            <FileIcon />
                          </span>
                          <FadeText className="cmd-label">
                            {row.video.title} — {row.video.kind}
                          </FadeText>
                        </button>
                      )
                    })}
                  </div>
                    </div>
                  ) : null}
                  {cmdCount ? (
                    <div className="cmd-vsec cmd-vsec-cmds">
                    <div className="cmd-vhead">{pack.commands}</div>
                    <div className="cmd-vcmds">
                      {rankedCommands.map((command, index) => {
                        const on = commandCursor(index) === activeIndex
                        return (
                          <button
                            key={command.id}
                            type="button"
                            className="cmd-row"
                            role="option"
                            aria-selected={on}
                            data-selected={on ? 'true' : 'false'}
                            onMouseDown={(event) => event.preventDefault()}
                            onMouseEnter={() => {
                              revealRef.current = false
                              setCursor(commandCursor(index))
                            }}
                            onClick={() => choose(commandCursor(index))}
                          >
                            <span className="cmd-glyph" aria-hidden="true">
                              {command.icon}
                            </span>
                            <FadeText className="cmd-label">{command.label}</FadeText>
                            {command.shortcut ? (
                              <span className="cmd-keys">
                                <ShortcutKeys shortcut={command.shortcut} />
                              </span>
                            ) : null}
                          </button>
                        )
                      })}
                    </div>
                    </div>
                  ) : null}
                </div>
              )}
            </CommandList>
            )
          }}
        </AxisScroll>
  )
}

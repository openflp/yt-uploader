import { useState } from 'react'
import { useBrowser } from '@/features/browser'
import { useI18n } from '@/shared/i18n'
import { AxisScroll } from '@/shared/ui/axis-scroll'
import { Button } from '@/shared/ui/button'
import { FadeText } from '@/shared/ui/fade-text'
import { CloseIcon, FileIcon } from '@/shared/ui/icons'
import { Input } from '@/shared/ui/input'
import { Progress } from '@/shared/ui/progress'

export type PanelKind = 'bookmarks' | 'history' | 'downloads'

const size = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`

/** Боковой список: закладки, история или загрузки. Стоит рядом со страницей, а не поверх неё. */
export function BrowserPanel({ kind, onOpen }: { kind: PanelKind; onOpen: (url: string) => void }) {
  const { pack } = useI18n()
  const data = useBrowser((state) => state.data)
  const [query, setQuery] = useState('')
  const edit = window.appApi.browserEdit
  const [renaming, setRenaming] = useState<{ url: string; title: string } | null>(null)
  const rename = () => {
    if (renaming) void edit({ type: 'rename', ...renaming })
    setRenaming(null)
  }
  const title = { bookmarks: pack.browserBookmarks, history: pack.browserHistory, downloads: pack.browserDownloads }[kind]
  const links = kind === 'downloads' ? [] : data[kind].filter((item) => `${item.title} ${item.url}`.toLowerCase().includes(query.toLowerCase()))
  const states = { progress: '', done: pack.browserDone, cancelled: pack.browserCancelled, failed: pack.browserFailed }

  return (
    <aside className="browser-panel" aria-label={title}>
      <h2>{title}</h2>
      {kind !== 'downloads' && <div className="fld browser-search"><Input variant="bare" placeholder={pack.uiSearch} aria-label={pack.uiSearch} value={query} onChange={(event) => setQuery(event.target.value)} /></div>}
      <AxisScroll className="browser-scroll" shade watch={`${kind}:${links.length}:${data.downloads.length}`}>
        {(ref) => (
      <div ref={ref} className="browser-scroll-body">
      <ul>
        {links.map((item, index) => (
          <li key={`${item.url}-${index}`}>
            {renaming?.url === item.url ? (
              <div className="fld browser-search" data-rename="">
                <Input variant="bare" autoFocus aria-label={item.url} maxLength={500} value={renaming.title} onChange={(event) => setRenaming({ url: item.url, title: event.target.value })} onBlur={rename}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') rename()
                    else if (event.key === 'Escape') {
                      event.stopPropagation()
                      setRenaming(null)
                    }
                  }} />
              </div>
            ) : <button type="button" className="browser-item" title={item.url} onClick={() => onOpen(item.url)}>
              <FadeText>{item.icon && <img className="browser-mark-icon" src={item.icon} alt="" />}{item.title || item.url}</FadeText>
              <small><FadeText>{item.url}</FadeText></small>
            </button>}
            {kind === 'bookmarks' && <Button variant="ghost" size="icon-sm" aria-label="✎" onClick={() => setRenaming({ url: item.url, title: item.title })}>✎</Button>}
            <Button variant="ghost" size="icon-sm" aria-label={pack.browserRemove} title={pack.browserRemove} onClick={() => void edit(kind === 'bookmarks' ? { type: 'bookmark', url: item.url, title: item.title } : { type: 'forget', url: item.url })}><CloseIcon /></Button>
          </li>
        ))}
        {kind === 'downloads' && data.downloads.map((item) => (
          <li key={item.id}>
            <div className="browser-item">
              <FadeText>{item.name}</FadeText>
              <small>{item.state === 'progress' ? `${size(item.received)}${item.total ? ` / ${size(item.total)}` : ''}` : states[item.state]}</small>
              {item.state === 'progress' && item.total > 0 && <Progress aria-label={item.name} value={Math.min(100, (item.received / item.total) * 100)} />}
            </div>
            {item.state === 'progress' ? (
              <Button variant="ghost" size="icon-sm" aria-label={pack.authCancel} title={pack.authCancel} onClick={() => void edit({ type: 'cancel', id: item.id })}><CloseIcon /></Button>
            ) : item.state === 'done' ? (
              <Button variant="ghost" size="icon-sm" aria-label={pack.browserShowFile} title={pack.browserShowFile} onClick={() => void edit({ type: 'reveal', id: item.id })}><FileIcon /></Button>
            ) : null}
          </li>
        ))}
      </ul>
      </div>
        )}
      </AxisScroll>
      {(kind === 'downloads' ? data.downloads : data[kind]).length === 0 && <p>{pack.browserEmpty}</p>}
      {kind === 'history' && (
        <>
          <Button variant="outline" size="sm" onClick={() => void edit({ type: 'clearHistory' })}>{pack.browserClearHistory}</Button>
          <Button variant="outline" size="sm" onClick={() => void edit({ type: 'clearSiteData' })}>{pack.browserClearData}</Button>
        </>
      )}
      {kind === 'downloads' && <Button variant="outline" size="sm" onClick={() => void edit({ type: 'clearDownloads' })}>{pack.browserClearList}</Button>}
    </aside>
  )
}

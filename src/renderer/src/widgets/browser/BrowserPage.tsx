import { Popover } from 'radix-ui'
import { useEffect, useRef, useState } from 'react'
import { SEARCH_ENGINES, type SearchEngine } from '@shared/browser'
import { useBrowser } from '@/features/browser'
import { useI18n } from '@/shared/i18n'
import { Button } from '@/shared/ui/button'
import { FadeText } from '@/shared/ui/fade-text'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu'
import { ArrowLeftIcon, ArrowRightIcon, BookmarkIcon, CloseIcon, DownloadsIcon, MoreIcon, OpenExternalIcon, RefreshIcon, RestoreIcon, StarIcon, StarOnIcon } from '@/shared/ui/icons'
import { Hint } from '@/shared/ui/tooltip'
import { AuthForm } from './AuthForm'
import { AddressField } from './AddressField'
import { LoadProgress } from './LoadProgress'
import { BrowserPanel, type PanelKind } from './BrowserPanel'
import { useViewBounds } from './use-view-bounds'
import './browser.css'

const ENGINE_NAMES: Record<SearchEngine, string> = { google: 'Google', duckduckgo: 'DuckDuckGo', yandex: 'Яндекс', bing: 'Bing' }

/** Вкладка браузера: адресная строка, страница и боковые списки. */
export function BrowserPage({ tabId, active }: { tabId: number; active: boolean }) {
  const { pack } = useI18n()
  const page = useBrowser((state) => state.pages[tabId])
  const data = useBrowser((state) => state.data)
  const [text, setText] = useState('')
  const [panel, setPanel] = useState<PanelKind | null>(null)
  const area = useRef<HTMLDivElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const url = page?.url ?? ''
  const starred = data.bookmarks.some((item) => item.url === url)
  const running = data.downloads.filter((item) => item.state === 'progress').length
  const shot = useViewBounds(tabId, area, active && Boolean(url) && !page?.error && !page?.auth)

  useEffect(() => {
    if (!active) setPanel(null)
  }, [active])

  // клик по самой странице до DOM не доходит, но окно интерфейса теряет фокус
  useEffect(() => {
    const close = () => setPanel(null)
    window.addEventListener('blur', close)
    return () => window.removeEventListener('blur', close)
  }, [])

  // Ctrl+D, Ctrl+H, Ctrl+J: с самой страницы приходят через main, из интерфейса — с клавиатуры
  useEffect(() => {
    if (!active) return
    const run = (name: string) => {
      if (name === 'find') return setFind((now) => now ?? '')
      if (name === 'history' || name === 'downloads') return setPanel(name)
      const now = useBrowser.getState().pages[tabId]
      if (now?.url) void window.appApi.browserEdit({ type: 'bookmark', url: now.url, title: now.title })
    }
    const fromPage = (event: Event) => run((event as CustomEvent<string>).detail)
    const key = (event: KeyboardEvent) => {
      const name = (event.ctrlKey || event.metaKey) && ({ KeyD: 'bookmark', KeyH: 'history', KeyJ: 'downloads', KeyF: 'find' } as Record<string, string>)[event.code]
      if (!name) return
      event.preventDefault()
      event.stopImmediatePropagation()
      run(name)
    }
    window.addEventListener('yt-browser-key', fromPage)
    window.addEventListener('keydown', key, true)
    return () => {
      window.removeEventListener('yt-browser-key', fromPage)
      window.removeEventListener('keydown', key, true)
    }
  }, [active, tabId])

  const [marksShown, setMarksShown] = useState(() => localStorage.getItem('yt-bookmarks-bar') === '1')
  const toggleMarks = () => {
    localStorage.setItem('yt-bookmarks-bar', marksShown ? '0' : '1')
    setMarksShown(!marksShown)
  }
  const [find, setFind] = useState<string | null>(null)
  const search = (value: string, forward = true, next = false) => void window.appApi.browserFind(tabId, value, forward, next)
  const closeFind = () => {
    setFind(null)
    search('')
  }

  const address = () => form.current?.querySelector('input')
  useEffect(() => {
    if (!active) return
    if (!useBrowser.getState().pages[tabId]) address()?.focus()
    const focus = () => {
      address()?.focus()
      address()?.select()
    }
    const key = (event: KeyboardEvent) => {
      const main = event.ctrlKey || event.metaKey
      if (main && event.code === 'KeyL') focus()
      // здесь обновляется страница, а не окно приложения
      else if (event.key === 'F5' || (main && event.code === 'KeyR')) void window.appApi.browserAct(tabId, 'reload')
      else return
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    window.addEventListener('yt-browser-address', focus)
    window.addEventListener('keydown', key, true)
    return () => {
      window.removeEventListener('yt-browser-address', focus)
      window.removeEventListener('keydown', key, true)
    }
  }, [active, tabId])

  const go = (input: string) => {
    void window.appApi.browserGo(tabId, input)
  }
  const act = window.appApi.browserAct
  const tool = (label: string, icon: React.ReactNode, onClick: () => void, disabled = false, pressed?: boolean) => (
    // подсказка сверху: снизу её закрыла бы страница
    <Hint label={label} side="top">
      <Button type="button" variant="ghost" size="icon-sm" aria-label={label} aria-pressed={pressed} disabled={disabled} onClick={onClick}>{icon}</Button>
    </Hint>
  )
  const lists: [PanelKind, string, React.ReactNode][] = [['bookmarks', pack.browserBookmarks, <BookmarkIcon />], ['history', pack.browserHistory, <RestoreIcon />], ['downloads', pack.browserDownloads, <DownloadsIcon />]]

  return (
    <div className="browser">
      <form ref={form} className="browser-bar" onSubmit={(event) => { event.preventDefault(); go(text); address()?.blur() }}>
        {tool(pack.navBack, <ArrowLeftIcon />, () => void act(tabId, 'back'), !page?.canGoBack)}
        {tool(pack.navForward, <ArrowRightIcon />, () => void act(tabId, 'forward'), !page?.canGoForward)}
        {page?.loading ? tool(pack.browserStop, <CloseIcon />, () => void act(tabId, 'stop')) : tool(pack.browserReload, <RefreshIcon />, () => void act(tabId, 'reload'), !url)}
        <AddressField id={`browser-hints-${tabId}`} label={pack.browserAddress} value={text} marks={[...data.bookmarks, ...data.history]} onChange={setText} onPick={(picked) => { setText(picked); go(picked); address()?.blur() }} end={url ? (<>
          {url.startsWith('http://') && <small className="browser-unsafe">HTTP ⚠</small>}
          <Button type="button" variant="ghost" size="icon-sm" className="browser-star" aria-label={pack.browserStar} title={pack.browserStar} aria-pressed={starred} onClick={() => void window.appApi.browserEdit({ type: 'bookmark', url, title: page?.title ?? '' })}>{starred ? <StarOnIcon /> : <StarIcon />}</Button>
        </>) : null} />
        {find !== null && (
          <div className="fld browser-find">
            <Input variant="bare" autoFocus aria-label="Ctrl+F" value={find} onChange={(event) => { setFind(event.target.value); search(event.target.value) }}
              onKeyDown={(event) => {
                if (event.key === 'Escape') closeFind()
                else if (event.key === 'Enter') {
                  event.preventDefault()
                  search(find, !event.shiftKey, true)
                }
              }} />
            <small>{find && page?.found}</small>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Esc" onClick={closeFind}><CloseIcon /></Button>
          </div>
        )}
        {page && page.zoom !== 100 && <Button type="button" variant="ghost" size="sm" onClick={() => void act(tabId, 'zoomReset')}>{page.zoom}%</Button>}
        <Popover.Root open={panel !== null} onOpenChange={(open) => { if (!open) setPanel(null) }}>
          <Popover.Anchor asChild>
            <span className="browser-more">
              {running > 0 && <span className="browser-downloads">{tool(pack.browserDownloads, <DownloadsIcon />, () => setPanel('downloads'))}<i>{running}</i></span>}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="ghost" size="icon-sm" aria-label="…"><MoreIcon /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="browser-menu" align="end" onCloseAutoFocus={(event) => event.preventDefault()}>
                  {lists.map(([kind, label, icon]) => <DropdownMenuItem key={kind} onSelect={() => setPanel(kind)}>{icon}{label}</DropdownMenuItem>)}
                  {(Object.keys(SEARCH_ENGINES) as SearchEngine[]).map((engine) => (
                    <DropdownMenuItem key={engine} onSelect={() => void window.appApi.browserEdit({ type: 'engine', engine })}>
                      {(data.engine ?? 'google') === engine ? '✓ ' : ''}{ENGINE_NAMES[engine]}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem disabled={!url} onSelect={() => void window.appApi.browserEdit({ type: 'home', url: data.home === url ? '' : url })}>{data.home && data.home === url ? '✓ ' : ''}{pack.browserSetHome}</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void window.appApi.browserEdit({ type: 'downloadsDir' })}>{pack.browserFolder}</DropdownMenuItem>
                  <DropdownMenuItem onSelect={toggleMarks}>{marksShown ? '✓ ' : ''}{pack.browserBookmarks}</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem disabled={!url} onSelect={() => setFind('')}>{pack.uiSearch}<small>Ctrl+F</small></DropdownMenuItem>
                  <DropdownMenuItem disabled={!url} onSelect={() => void act(tabId, 'zoomIn')}>+ {page?.zoom ?? 100}%<small>Ctrl +</small></DropdownMenuItem>
                  <DropdownMenuItem disabled={!url} onSelect={() => void act(tabId, 'zoomOut')}>−<small>Ctrl −</small></DropdownMenuItem>
                  <DropdownMenuItem disabled={!url} onSelect={() => void act(tabId, 'print')}>PDF / Print<small>Ctrl+P</small></DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem disabled={!url} onSelect={() => void act(tabId, 'external')}><OpenExternalIcon />{pack.browserExternal}</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </span>
          </Popover.Anchor>
          <Popover.Portal>
            <Popover.Content className="browser-pop" align="end" sideOffset={6} collisionPadding={8} onEscapeKeyDown={(event) => { if ((event.target as Element).closest('[data-rename]')) event.preventDefault() }} onFocusOutside={(event) => event.preventDefault()}>
              {panel && <BrowserPanel key={panel} kind={panel} onOpen={(next) => { setPanel(null); go(next) }} />}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </form>
      {marksShown && data.bookmarks.length > 0 && (
        <nav className="browser-marks" aria-label={pack.browserBookmarks}>
          {data.bookmarks.map((item) => <Button key={item.url} type="button" variant="ghost" size="sm" title={item.url} onClick={() => go(item.url)}>{item.icon && <img className="browser-mark-icon" src={item.icon} alt="" />}<FadeText>{item.title || item.url}</FadeText></Button>)}
        </nav>
      )}
      <LoadProgress loading={Boolean(page?.loading)} label={pack.browserLoading} />
      <div className="browser-body">
        <div ref={area} className="browser-view">
          {shot && <img className="browser-shot" src={shot} alt="" />}
          {!url && <p>{pack.browserHint}</p>}
          {page?.auth && <AuthForm tab={tabId} host={page.auth} />}
          {page?.error && (
            <div role="alert">
              <p>{pack.browserError}</p>
              <p>{page.error}</p>
              <Button variant="outline" onClick={() => go(url)}>{pack.browserReload}</Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

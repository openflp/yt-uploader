import { useI18n } from '@/shared/i18n'
import { Field } from '@/shared/ui/page-layout'
import { CommonFields, PrivacyField } from './CommonFields'
import { EditorFrame } from './EditorFrame'
import { PlaylistItems } from './PlaylistItems'

/** Создание, изменение и удаление своего плейлиста во вкладке. */
export function PlaylistEditor({ tabId }: { tabId: number }) {
  const { pack } = useI18n()
  return (
    <EditorFrame
      tabId={tabId}
      load={({ accountId, itemId }) => window.appApi.getPlaylist({ accountId, id: itemId })}
      save={async ({ accountId }, { id, title, description, privacy }) => {
        const playlist = { id, title, description, privacy }
        return { ...playlist, id: await window.appApi.savePlaylist({ accountId, playlist }) }
      }}
      remove={({ accountId, itemId }) => window.appApi.deletePlaylist({ accountId, id: itemId })}
      url={(id) => `https://www.youtube.com/playlist?list=${id}`}
      deleteTitle={pack.playlistDeleteTitle}
      deleteText={pack.playlistDeleteText}
      fields={(form, busy) => ({
        main: <CommonFields tabId={tabId} form={form} busy={busy} titleLimit={150} />,
        side: <PrivacyField tabId={tabId} form={form} busy={busy} />
      })}
      extra={({ accountId, itemId }) => <Field label={pack.channelVideos}><PlaylistItems key={itemId} accountId={accountId} id={itemId} /></Field>}
    />
  )
}

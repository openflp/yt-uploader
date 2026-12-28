import { useI18n } from '@/shared/i18n'

export function HomePage() {
  const { pack } = useI18n()
  return (
    <main className="home-page">
      <h1>{pack.tabHome}</h1>
    </main>
  )
}

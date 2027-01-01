import type { ReactNode } from 'react'
import { Button } from '@/shared/ui/button'

export interface HomeItem { id: string; label: string; icon: ReactNode; open: () => void }

/** Новая вкладка: действия по центру; выбранное превращает вкладку в свою. */
export function HomePage({ items }: { items: HomeItem[] }) {
  return (
    <main className="home-page flex min-h-full flex-col">
      <div className="m-auto flex w-full max-w-xs flex-col items-center gap-2 p-4">
        {items.map((item) => (
          <Button key={item.id} variant="outline" size="lg" className="home-item px-5" onClick={item.open}>
            {item.icon}
            <span>{item.label}</span>
          </Button>
        ))}
      </div>
    </main>
  )
}

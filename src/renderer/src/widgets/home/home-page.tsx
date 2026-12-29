import type { ReactNode } from 'react'
import { Button } from '@/shared/ui/button'

export interface HomeItem { id: string; label: string; icon: ReactNode; open: () => void }

/** Новая вкладка: действия по центру; выбранное превращает вкладку в свою. */
export function HomePage({ items }: { items: HomeItem[] }) {
  return (
    <main className="home-page flex min-h-0 flex-1 flex-col">
      <div className="m-auto flex w-full max-w-xs flex-col gap-2 p-4">
        {items.map((item) => (
          <Button key={item.id} variant="ghost" size="lg" onClick={item.open}>
            {item.icon}
            <span>{item.label}</span>
          </Button>
        ))}
      </div>
    </main>
  )
}

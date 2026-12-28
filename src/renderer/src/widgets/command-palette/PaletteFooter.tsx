import { Kbd, KbdGroup } from '@/shared/ui/kbd'
import { useI18n } from '@/shared/i18n'
import type { PickMode } from './use-pick-mode'

export function PaletteFooter({ pick }: { pick: PickMode['pick'] }) {
  const { pack } = useI18n()
  return (
        <div className="cmd-foot" aria-hidden="true">
          <span>
            <KbdGroup><Kbd>↑</Kbd><Kbd>↓</Kbd></KbdGroup>
            {pack.footSelect}
          </span>
          <span>
            <Kbd>Enter</Kbd>
            {pack.footOpen}
          </span>
          {pick ? null : (
            <span>
              <Kbd>Tab</Kbd>
              {pack.tabHint}
            </span>
          )}
          {pick?.back ? (
            <span>
              <Kbd>Backspace</Kbd>
              {pack.footBack}
            </span>
          ) : null}
          <span>
            <Kbd>Esc</Kbd>
            {pack.footClose}
          </span>
        </div>
  )
}

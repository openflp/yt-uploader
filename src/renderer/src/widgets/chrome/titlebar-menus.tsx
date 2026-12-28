import { Menubar, MenubarContent, MenubarItem, MenubarMenu, MenubarTrigger } from '@/components/ui/menubar'
import { AboutIcon, MenuIcon, QuitIcon, SearchIcon, SettingsIcon, SidebarIcon } from '@/shared/ui/icons'
import { useI18n } from '@/shared/i18n'

export function IconMenu({ onPalette, onToggleSidebar }: { onPalette: () => void; onToggleSidebar: () => void }) {
  const { pack } = useI18n()
  return (
    <Menubar className="tpl-titlebar-menubar is-icon" aria-label={pack.menuApp}>
      <MenubarMenu value="overflow">
        <MenubarTrigger className="tpl-menu-overflow is-menu" data-menu="overflow" aria-label={pack.menuOverflow}>
          <MenuIcon />
        </MenubarTrigger>
        <MenubarContent className="tpl-menubar-content" alignOffset={0} sideOffset={4}>
          <MenubarItem onSelect={onPalette}><SearchIcon />Поиск</MenubarItem>
          <MenubarItem onSelect={onToggleSidebar}><SidebarIcon />Боковая панель</MenubarItem>
          <MenubarItem onSelect={() => window.dispatchEvent(new CustomEvent('tpl-open-settings'))}><SettingsIcon />{pack.settings}</MenubarItem>
          <MenubarItem onSelect={() => window.dispatchEvent(new CustomEvent('tpl-open-about'))}><AboutIcon />О программе</MenubarItem>
          <MenubarItem onSelect={() => window.close()}><QuitIcon />{pack.nativeQuit}</MenubarItem>
        </MenubarContent>
      </MenubarMenu>
    </Menubar>
  )
}

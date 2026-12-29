import { forwardRef, type ComponentPropsWithoutRef } from 'react'
import {
  ArrowLeftIcon as RxArrowLeftIcon,
  ArrowRightIcon as RxArrowRightIcon,
  BellIcon as RxBellIcon,
  CaretSortIcon as RxCaretSortIcon,
  CheckIcon as RxCheckIcon,
  ChevronDownIcon as RxChevronDownIcon,
  ClipboardIcon as RxClipboardIcon,
  ColorWheelIcon as RxColorWheelIcon,
  CopyIcon as RxCopyIcon,
  CounterClockwiseClockIcon as RxCounterClockwiseClockIcon,
  Cross2Icon as RxCross2Icon,
  CubeIcon as RxCubeIcon,
  DesktopIcon as RxDesktopIcon,
  DotsHorizontalIcon as RxDotsHorizontalIcon,
  DownloadIcon as RxDownloadIcon,
  EnterFullScreenIcon as RxEnterFullScreenIcon,
  ExclamationTriangleIcon as RxExclamationTriangleIcon,
  ExitFullScreenIcon as RxExitFullScreenIcon,
  ExternalLinkIcon as RxExternalLinkIcon,
  FileIcon as RxFileIcon,
  FilePlusIcon as RxFilePlusIcon,
  GearIcon as RxGearIcon,
  GitHubLogoIcon as RxGitHubLogoIcon,
  GlobeIcon as RxGlobeIcon,
  GroupIcon as RxGroupIcon,
  HamburgerMenuIcon as RxHamburgerMenuIcon,
  HomeIcon as RxHomeIcon,
  KeyboardIcon as RxKeyboardIcon,
  MagnifyingGlassIcon as RxMagnifyingGlassIcon,
  PlusIcon as RxPlusIcon,
  QuestionMarkCircledIcon as RxQuestionMarkCircledIcon,
  ReloadIcon as RxReloadIcon,
  ResetIcon as RxResetIcon,
  ScissorsIcon as RxScissorsIcon,
  TrashIcon as RxTrashIcon,
  UploadIcon as RxUploadIcon,
  ExitIcon as RxExitIcon,
  InfoCircledIcon as RxInfoCircledIcon
} from '@radix-ui/react-icons'

/**
 * Единственный источник иконок приложения: Radix Icons.
 * Набор нарисован в сетке 15×15, поэтому размер по умолчанию 15px: так контуры остаются чёткими.
 */
type AppIconProps = ComponentPropsWithoutRef<typeof RxFileIcon> & { size?: number | string }

function icon(Glyph: typeof RxFileIcon) {
  return forwardRef<SVGSVGElement, AppIconProps>(function AppIcon({ size = 15, className, ...props }, ref) {
    return <Glyph ref={ref} width={size} height={size} className={className ? `app-icon ${className}` : 'app-icon'} aria-hidden="true" {...props} />
  })
}

export const FileIcon = icon(RxFileIcon)
export const FilePlusIcon = icon(RxFilePlusIcon)
export const OpenExternalIcon = icon(RxExternalLinkIcon)
export const PlusIcon = icon(RxPlusIcon)
export const SearchIcon = icon(RxMagnifyingGlassIcon)
export const TrashIcon = icon(RxTrashIcon)
export const CopyIcon = icon(RxCopyIcon)
export const CutIcon = icon(RxScissorsIcon)
export const PasteIcon = icon(RxClipboardIcon)
export const SelectAllIcon = icon(RxGroupIcon)
export const UndoIcon = icon(RxResetIcon)
export const RestoreIcon = icon(RxCounterClockwiseClockIcon)
export const ExpandIcon = icon(RxEnterFullScreenIcon)
export const ShrinkIcon = icon(RxExitFullScreenIcon)
export const MenuIcon = icon(RxHamburgerMenuIcon)
export const ChevronDownIcon = icon(RxChevronDownIcon)
export const HomeIcon = icon(RxHomeIcon)
export const ArrowLeftIcon = icon(RxArrowLeftIcon)
export const ArrowRightIcon = icon(RxArrowRightIcon)
export const CheckIcon = icon(RxCheckIcon)
export const AlertIcon = icon(RxExclamationTriangleIcon)
export const HelpIcon = icon(RxQuestionMarkCircledIcon)
export const CloseIcon = icon(RxCross2Icon)
export const SettingsIcon = icon(RxGearIcon)
export const KeyboardIcon = icon(RxKeyboardIcon)
export const GithubIcon = icon(RxGitHubLogoIcon)
export const DesktopIcon = icon(RxDesktopIcon)
export const ImportIcon = icon(RxUploadIcon)
export const LanguageIcon = icon(RxGlobeIcon)
export const MoreIcon = icon(RxDotsHorizontalIcon)
export const PaletteIcon = icon(RxColorWheelIcon)
export const RefreshIcon = icon(RxReloadIcon)
export const SampleIcon = icon(RxDownloadIcon)
export const BellIcon = icon(RxBellIcon)
export const PluginsIcon = icon(RxCubeIcon)
export const AccountSwitchIcon = icon(RxCaretSortIcon)
export const XIcon = CloseIcon
export const HeadCloseIcon = CloseIcon

/** В Radix нет «повторить»: это отражённая «отменить». */
export const RedoIcon = forwardRef<SVGSVGElement, AppIconProps>(function RedoIcon({ style, ...props }, ref) {
  return <UndoIcon ref={ref} style={{ transform: 'scaleX(-1)', ...style }} {...props} />
})

/**
 * Переключатель боковой панели в сетке Radix 15×15 (в самом наборе такого глифа нет).
 * Panel Left: колонка залита. Panel Left Minimized (off): узкая полоска у края. Правая панель — зеркальное отражение.
 */
export function SidebarIcon({ off = false, side = 'left', size = 15, className }: { off?: boolean; side?: 'left' | 'right'; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 15 15" fill="none" stroke="currentColor" className={className ? `app-icon ${className}` : 'app-icon'} style={side === 'right' ? { transform: 'scaleX(-1)' } : undefined} aria-hidden="true">
      <rect x="1.5" y="2.5" width="12" height="10" rx="1.5" />
      {off ? <path d="M4 5v5" strokeLinecap="round" /> : (
        <>
          <path d="M5.5 2.5v10" />
          <path d="M3 2.5h2.5v10H3A1.5 1.5 0 0 1 1.5 11V4A1.5 1.5 0 0 1 3 2.5Z" fill="currentColor" stroke="none" />
        </>
      )}
    </svg>
  )
}

export const AboutIcon = icon(RxInfoCircledIcon)
export const QuitIcon = icon(RxExitIcon)

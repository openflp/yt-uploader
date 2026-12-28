; Дополнения установщика NSIS (electron-builder: nsis.include).
;
;  1. Шаг «Язык приложения»: выбор записывается в install-locale.txt рядом с exe, main читает его при запуске
;     (electron/main/index.ts, readInstallerLocale). Без выбора установщика язык английский.
;  2. Страница «Дополнительные задачи» с галочками: ярлыки на рабочем столе и в меню «Пуск».
;     При обновлении и тихой установке страницы нет: берутся прежние значения из реестра.
;
; Файл в UTF-8 с BOM: русские строки читает Unicode-сборка NSIS. Папка build/ должна попадать в репозиторий.

!ifndef BUILD_UNINSTALLER
  Var MteLocale
  Var MteRadioRu
  Var MteRadioEn
  Var MteChkDesktop
  Var MteChkStart
  Var MteOptDesktop
  Var MteOptStart
  Var MteUsePage
!endif

!include LogicLib.nsh
!include nsDialogs.nsh

; --- язык по умолчанию: прежний выбор при обновлении, иначе английский ---

!macro customInit
  StrCpy $MteLocale "en"
  StrCpy $MteOptDesktop 1
  StrCpy $MteOptStart 1
  StrCpy $MteUsePage 0
  ClearErrors
  FileOpen $0 "$INSTDIR\install-locale.txt" r
  ${IfNot} ${Errors}
    FileRead $0 $1 2
    FileClose $0
    ${If} $1 == "ru"
    ${OrIf} $1 == "en"
      StrCpy $MteLocale $1
    ${EndIf}
  ${EndIf}
!macroend

; --- страница выбора языка (на месте приветствия: в мастере оно не нужно) ---

!macro customWelcomePage
  Page custom MteLangPageCreate MteLangPageLeave

  Function MteLangPageCreate
    !insertmacro MUI_HEADER_TEXT "Язык приложения / Application language" "Язык можно сменить позже в настройках. / You can change it later in Settings."
    nsDialogs::Create 1018
    Pop $0
    ${If} $0 == error
      Abort
    ${EndIf}
    ${NSD_CreateLabel} 0 0 100% 20u "Выберите язык YT Uploader.$\r$\nChoose the language of YT Uploader."
    Pop $0
    ${NSD_CreateRadioButton} 12u 34u 100% 12u "Русский"
    Pop $MteRadioRu
    ${NSD_AddStyle} $MteRadioRu ${WS_GROUP}
    ${NSD_CreateRadioButton} 12u 52u 100% 12u "English"
    Pop $MteRadioEn
    ${If} $MteLocale == "ru"
      ${NSD_Check} $MteRadioRu
    ${Else}
      ${NSD_Check} $MteRadioEn
    ${EndIf}
    nsDialogs::Show
  FunctionEnd

  Function MteLangPageLeave
    ${NSD_GetState} $MteRadioRu $0
    ${If} $0 == ${BST_CHECKED}
      StrCpy $MteLocale "ru"
    ${Else}
      StrCpy $MteLocale "en"
    ${EndIf}
  FunctionEnd
!macroend

; --- страница «Дополнительные задачи»: галочки (после выбора папки, перед установкой) ---

!macro customPageAfterChangeDir
  Page custom MteTasksPageCreate MteTasksPageLeave

  Function MteTasksPageCreate
    ; обновление и тихая установка идут без вопросов, значения берутся из реестра (customInstall)
    ${If} ${isUpdated}
    ${OrIf} ${Silent}
      Abort
    ${EndIf}
    ${If} $MteLocale == "ru"
      !insertmacro MUI_HEADER_TEXT "Дополнительные задачи" "Отметьте, что нужно добавить."
    ${Else}
      !insertmacro MUI_HEADER_TEXT "Additional tasks" "Select what to add."
    ${EndIf}
    nsDialogs::Create 1018
    Pop $0
    ${If} $0 == error
      Abort
    ${EndIf}
    ${If} $MteLocale == "ru"
      ${NSD_CreateLabel} 0 0 100% 20u "Выберите дополнительные действия установщика."
      Pop $0
      ${NSD_CreateCheckbox} 12u 28u 100% 12u "Ярлык на рабочем столе"
      Pop $MteChkDesktop
      ${NSD_CreateCheckbox} 12u 46u 100% 12u "Ярлык в меню «Пуск»"
      Pop $MteChkStart
    ${Else}
      ${NSD_CreateLabel} 0 0 100% 20u "Choose what the installer should add."
      Pop $0
      ${NSD_CreateCheckbox} 12u 28u 100% 12u "Desktop shortcut"
      Pop $MteChkDesktop
      ${NSD_CreateCheckbox} 12u 46u 100% 12u "Start menu shortcut"
      Pop $MteChkStart
    ${EndIf}
    ${If} $MteOptDesktop == 1
      ${NSD_Check} $MteChkDesktop
    ${EndIf}
    ${If} $MteOptStart == 1
      ${NSD_Check} $MteChkStart
    ${EndIf}
    StrCpy $MteUsePage 1
    nsDialogs::Show
  FunctionEnd

  Function MteTasksPageLeave
    ${NSD_GetState} $MteChkDesktop $0
    ${If} $0 == ${BST_CHECKED}
      StrCpy $MteOptDesktop 1
    ${Else}
      StrCpy $MteOptDesktop 0
    ${EndIf}
    ${NSD_GetState} $MteChkStart $0
    ${If} $0 == ${BST_CHECKED}
      StrCpy $MteOptStart 1
    ${Else}
      StrCpy $MteOptStart 0
    ${EndIf}
  FunctionEnd
!macroend

!macro mteLoadOpt VAR NAME
  ClearErrors
  ReadRegDWORD $0 SHELL_CONTEXT "${INSTALL_REGISTRY_KEY}" "${NAME}"
  ${If} ${Errors}
    StrCpy ${VAR} 1
  ${Else}
    StrCpy ${VAR} $0
  ${EndIf}
!macroend

!macro mteSaveOpt VAR NAME
  ${If} ${VAR} == 1
    WriteRegDWORD SHELL_CONTEXT "${INSTALL_REGISTRY_KEY}" "${NAME}" 1
  ${Else}
    WriteRegDWORD SHELL_CONTEXT "${INSTALL_REGISTRY_KEY}" "${NAME}" 0
  ${EndIf}
!macroend

!macro customInstall
  Push $0

  FileOpen $0 "$INSTDIR\install-locale.txt" w
  FileWrite $0 "$MteLocale"
  FileClose $0

  ; страницы не было (обновление, тихая установка): прежние значения из реестра, по умолчанию всё включено
  ${If} $MteUsePage != 1
    !insertmacro mteLoadOpt $MteOptDesktop "MteShortcutDesktop"
    !insertmacro mteLoadOpt $MteOptStart "MteShortcutStart"
  ${EndIf}
  !insertmacro mteSaveOpt $MteOptDesktop "MteShortcutDesktop"
  !insertmacro mteSaveOpt $MteOptStart "MteShortcutStart"

  ; ярлыки создаёт electron-builder; снятые с галочки удаляются сразу после него
  ${If} $MteOptDesktop != 1
    WinShell::UninstShortcut "$newDesktopLink"
    Delete "$newDesktopLink"
  ${EndIf}
  ${If} $MteOptStart != 1
    WinShell::UninstShortcut "$newStartMenuLink"
    Delete "$newStartMenuLink"
    StrCpy $launchLink "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  ${EndIf}

  Pop $0
!macroend

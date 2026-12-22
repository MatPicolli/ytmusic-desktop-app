; If the app is already installed, start again in Tauri's update mode. It asks nothing, closes the running app,
; replaces it in the same folder and opens the new version. Shortcuts and the login are kept.
!define MUI_CUSTOMFUNCTION_GUIINIT ReplaceOldVersion
Function ReplaceOldVersion
  ; "YTM Tray" is productName in tauri.conf.json. Tauri's own constants for it are defined after this file.
  ReadRegStr $0 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\YTM Tray" "UninstallString"
  ${If} $0 != ""
    ClearErrors
    ${GetOptions} $CMDLINE "/UPDATE" $1
    ${If} ${Errors}
      Exec '"$EXEPATH" /P /UPDATE /R'
      Quit
    ${EndIf}
  ${EndIf}
FunctionEnd

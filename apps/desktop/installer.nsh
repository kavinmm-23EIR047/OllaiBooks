; OlaiBooks additions to the electron-builder NSIS installer (package.json build.nsis.include).

; The app's .exe was renamed with the brand (ollaiBooks Universal POS, OllaiBooks,
; OolaiBooks, OlaiBooks). The stock check closes only the current name, so a copy
; still running under an old name kept its files locked, and an auto-update removed
; part of the app and then stopped. Close every name, and never go on while one runs.
!define OB_ALL_EXES `/im "${APP_EXECUTABLE_FILENAME}" /im "OolaiBooks.exe" /im "OllaiBooks.exe" /im "ollaiBooks Universal POS.exe"`

; Sets $R9 to 1 when any OlaiBooks window of this user is still running.
!macro obFindApp
  StrCpy $R9 0
  !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
  ${if} $R0 == 0
    StrCpy $R9 1
  ${endIf}
  !insertmacro FIND_PROCESS "OolaiBooks.exe" $R0
  ${if} $R0 == 0
    StrCpy $R9 1
  ${endIf}
  !insertmacro FIND_PROCESS "OllaiBooks.exe" $R0
  ${if} $R0 == 0
    StrCpy $R9 1
  ${endIf}
  !insertmacro FIND_PROCESS "ollaiBooks Universal POS.exe" $R0
  ${if} $R0 == 0
    StrCpy $R9 1
  ${endIf}
!macroend

; The old version is removed before the new one is unpacked. On a full drive that left
; no app at all, so check the space first and leave everything as it was.
; This also protects updates started by older versions of the app.
!include "FileFunc.nsh"
!define OB_FREE_MB 1500
!macro obCheckSpace FOLDER
  ${GetRoot} "${FOLDER}" $R7
  ClearErrors
  ${DriveSpace} "$R7\" "/D=F /S=M" $R8
  ${ifNot} ${Errors}
  ${andIf} $R8 < ${OB_FREE_MB}
    MessageBox MB_OK|MB_ICONEXCLAMATION "Drive $R7 is almost full ($R8 MB free).$\r$\n$\r$\n${PRODUCT_NAME} needs ${OB_FREE_MB} MB free to install. Nothing was changed. Free some space and try again."
    ${if} ${isUpdated}
    ${andIf} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
      Exec '"$INSTDIR\${APP_EXECUTABLE_FILENAME}"'
    ${endIf}
    SetErrorLevel 2
    Quit
  ${endIf}
  ClearErrors
!macroend

!macro customCheckAppRunning
  !ifndef BUILD_UNINSTALLER
    !insertmacro obCheckSpace "$INSTDIR"
    !insertmacro obCheckSpace "$TEMP"
  !endif

  ${if} ${isUpdated}
    ; The app quits by itself before an update: give it a moment.
    Sleep 1500
  ${endIf}

  !insertmacro obFindApp
  ${if} $R9 == 1
    ${ifNot} ${isUpdated}
      MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION "$(appRunning)" /SD IDOK IDOK +2
      Quit
    ${endIf}

    DetailPrint `Closing running "${PRODUCT_NAME}"...`
    nsExec::Exec `%SYSTEMROOT%\System32\cmd.exe /c taskkill ${OB_ALL_EXES} /fi "USERNAME eq %USERNAME%"`
    Sleep 1500

    StrCpy $R8 0
    ${Do}
      !insertmacro obFindApp
      ${if} $R9 == 0
        ${ExitDo}
      ${endIf}
      IntOp $R8 $R8 + 1
      nsExec::Exec `%SYSTEMROOT%\System32\cmd.exe /c taskkill /f /t ${OB_ALL_EXES} /fi "USERNAME eq %USERNAME%"`
      Sleep 2000
      ${if} $R8 >= 5
        ; Still running: stop here so the installed app is left untouched.
        MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(appCannotBeClosed)" /SD IDCANCEL IDRETRY +2
        Quit
        StrCpy $R8 0
      ${endIf}
    ${Loop}
    ; Let Windows release the closed files.
    Sleep 500
  ${endIf}
!macroend

; New installs are always "Only for me", so updates never need an admin prompt
; and install over the same copy. A computer that already has an "all users"
; copy keeps updating that one, so it never ends up with two.
!macro customInstallMode
  !ifndef BUILD_UNINSTALLER
    ReadRegStr $R0 HKLM "${INSTALL_REGISTRY_KEY}" InstallLocation
    ${if} $R0 != ""
      StrCpy $isForceMachineInstall "1"
    ${else}
      StrCpy $isForceCurrentInstall "1"
    ${endIf}
  !endif
!macroend

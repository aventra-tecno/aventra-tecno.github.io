; Installer Aventra Agenda (NSIS) — compile: makensis installer.nsi
Unicode true
!define APPNAME "Aventra Agenda"
!define VERSION "1.10.0"
!define EXE "Aventra Agenda.exe"
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\AventraAgenda"
!define RUNKEY "Software\Microsoft\Windows\CurrentVersion\Run"

Name "${APPNAME}"
OutFile "dist\Aventra-Agenda-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\Aventra Agenda"
RequestExecutionLevel user
SetCompressor /SOLID lzma
BrandingText "Aventra Agenda ${VERSION}"

!include "MUI2.nsh"
!define MUI_ICON "assets\icon.ico"
!define MUI_UNICON "assets\icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Jalankan Aventra Agenda sekarang"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Indonesian"

VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=${LANG_INDONESIAN} "ProductName" "Aventra Agenda"
VIAddVersionKey /LANG=${LANG_INDONESIAN} "FileDescription" "Installer Aventra Agenda"
VIAddVersionKey /LANG=${LANG_INDONESIAN} "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=${LANG_INDONESIAN} "LegalCopyright" "PT. Klinhome Indonesia"

Section "Install"
  ; tutup versi lama yang sedang berjalan (untuk update). Tanpa /T supaya installer ini tidak ikut tertutup.
  Sleep 800
  nsExec::Exec 'taskkill /F /IM "${EXE}"'
  Sleep 1200
  SetOutPath "$INSTDIR"
  File /r "dist\win-unpacked\*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  CreateShortcut "$SMPROGRAMS\Aventra Agenda.lnk" "$INSTDIR\${EXE}"

  ; jalan otomatis saat Windows menyala, langsung ke tray
  WriteRegStr HKCU "${RUNKEY}" "AventraAgenda" '"$INSTDIR\${EXE}" --hidden'

  WriteRegStr HKCU "${UNKEY}" "DisplayName" "Aventra Agenda"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNKEY}" "Publisher" "Aventra · PT. Klinhome Indonesia"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${UNKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UNKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNKEY}" "NoRepair" 1

  ; dipasang diam-diam oleh update otomatis -> buka lagi aplikasinya di tray
  IfSilent 0 +2
    Exec '"$INSTDIR\${EXE}" --hidden --updated'
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /F /IM "${EXE}"'
  Sleep 1000
  DeleteRegValue HKCU "${RUNKEY}" "AventraAgenda"
  DeleteRegKey HKCU "${UNKEY}"
  Delete "$SMPROGRAMS\Aventra Agenda.lnk"
  RMDir /r "$INSTDIR"
SectionEnd

; ============================================================
;  Instalador do NEXCODE — personalizações
;  - página "Opções de instalação": atalho na área de trabalho e
;    "Abrir com NEXCODE" no menu do botão direito do Explorador
;  - as escolhas ficam salvas e são respeitadas nas atualizações automáticas
;  - textos em português, inglês e espanhol (pelo idioma do Windows)
; ============================================================

!include nsDialogs.nsh
!include LogicLib.nsh

; Local da instalação: ao escolher uma pasta em "Procurar", o NSIS acrescenta
; sozinho "\NEXCODE" (a última parte do InstallDir). Assim a pessoa só escolhe
; onde quer e a pasta do NEXCODE é criada automaticamente na instalação.
; (o caminho padrão continua sendo definido pelo electron-builder no início)
InstallDir "$LOCALAPPDATA\Programs\NEXCODE"

!ifndef BUILD_UNINSTALLER
  LangString nexDirTop 1046 "Escolha onde instalar. Não precisa criar pasta: o NEXCODE cria a pasta $\"NEXCODE$\" sozinho dentro do local escolhido."
  LangString nexDirTop 1033 "Choose where to install. No need to create a folder: NEXCODE creates its own $\"NEXCODE$\" folder inside the location you pick."
  LangString nexDirTop 3082 "Elige dónde instalar. No hace falta crear una carpeta: NEXCODE crea su propia carpeta $\"NEXCODE$\" dentro del lugar elegido."
  !define MUI_DIRECTORYPAGE_TEXT_TOP "$(nexDirTop)"
!endif

!ifndef BUILD_UNINSTALLER
  Var nexDesktop
  Var nexContext
  Var nexDesktopBox
  Var nexContextBox
!endif

!macro customInit
  !ifndef BUILD_UNINSTALLER
    StrCpy $nexDesktop "1"
    StrCpy $nexContext "1"
  !endif
!macroend

; textos conforme o idioma escolhido pelo instalador
!macro nexText OUT PT EN ES
  ${If} $LANGUAGE == 1046
    StrCpy ${OUT} "${PT}"
  ${ElseIf} $LANGUAGE == 1034
  ${OrIf} $LANGUAGE == 3082
    StrCpy ${OUT} "${ES}"
  ${Else}
    StrCpy ${OUT} "${EN}"
  ${EndIf}
!macroend

!macro customPageAfterChangeDir
  Page custom nexOptionsPage nexOptionsLeave

  Function nexOptionsPage
    ${If} ${isUpdated}
      Abort
    ${EndIf}
    !insertmacro nexText $R1 "Opções de instalação" "Installation options" "Opciones de instalación"
    !insertmacro nexText $R2 "Escolha como o NEXCODE vai aparecer no seu computador." "Choose how NEXCODE appears on your computer." "Elige cómo aparecerá NEXCODE en tu equipo."
    !insertmacro MUI_HEADER_TEXT "$R1" "$R2"
    nsDialogs::Create 1018
    Pop $0
    ${If} $0 == error
      Abort
    ${EndIf}

    !insertmacro nexText $R1 "Criar atalho na área de trabalho" "Create a desktop shortcut" "Crear acceso directo en el escritorio"
    ${NSD_CreateCheckbox} 0 6u 100% 12u "$R1"
    Pop $nexDesktopBox
    ${If} $nexDesktop == "1"
      ${NSD_Check} $nexDesktopBox
    ${EndIf}

    !insertmacro nexText $R1 "Adicionar $\"Abrir com NEXCODE$\" ao clicar com o botão direito em pastas e arquivos" "Add $\"Open with NEXCODE$\" to the right-click menu of folders and files" "Añadir $\"Abrir con NEXCODE$\" al menú del clic derecho en carpetas y archivos"
    ${NSD_CreateCheckbox} 0 26u 100% 20u "$R1"
    Pop $nexContextBox
    ${If} $nexContext == "1"
      ${NSD_Check} $nexContextBox
    ${EndIf}

    !insertmacro nexText $R1 "O atalho no menu Iniciar é sempre criado. Você pode mudar estas opções reinstalando o NEXCODE." "A Start menu shortcut is always created. You can change these options by reinstalling NEXCODE." "El acceso directo en el menú Inicio siempre se crea. Puedes cambiar estas opciones reinstalando NEXCODE."
    ${NSD_CreateLabel} 0 58u 100% 24u "$R1"
    Pop $0

    nsDialogs::Show
  FunctionEnd

  Function nexOptionsLeave
    ${NSD_GetState} $nexDesktopBox $0
    ${If} $0 == ${BST_CHECKED}
      StrCpy $nexDesktop "1"
    ${Else}
      StrCpy $nexDesktop "0"
    ${EndIf}
    ${NSD_GetState} $nexContextBox $0
    ${If} $0 == ${BST_CHECKED}
      StrCpy $nexContext "1"
    ${Else}
      StrCpy $nexContext "0"
    ${EndIf}
  FunctionEnd
!macroend

!macro customInstall
  ; atualização automática (silenciosa): usa as escolhas feitas na primeira instalação
  ${If} ${isUpdated}
    ReadRegStr $0 SHCTX "Software\NEXCODE" "desktopShortcut"
    ${If} $0 != ""
      StrCpy $nexDesktop $0
    ${EndIf}
    ReadRegStr $0 SHCTX "Software\NEXCODE" "contextMenu"
    ${If} $0 != ""
      StrCpy $nexContext $0
    ${EndIf}
  ${EndIf}
  WriteRegStr SHCTX "Software\NEXCODE" "desktopShortcut" "$nexDesktop"
  WriteRegStr SHCTX "Software\NEXCODE" "contextMenu" "$nexContext"
  WriteRegStr SHCTX "Software\NEXCODE" "installDir" "$INSTDIR"

  ${If} $nexDesktop == "0"
    Delete "$newDesktopLink"
  ${EndIf}

  ${If} $nexContext == "1"
    !insertmacro nexText $R1 "Abrir com NEXCODE" "Open with NEXCODE" "Abrir con NEXCODE"
    ; pasta (clique direito na pasta)
    WriteRegStr SHCTX "Software\Classes\Directory\shell\NEXCODE" "" "$R1"
    WriteRegStr SHCTX "Software\Classes\Directory\shell\NEXCODE" "Icon" "$\"$appExe$\",0"
    WriteRegStr SHCTX "Software\Classes\Directory\shell\NEXCODE\command" "" "$\"$appExe$\" $\"%V$\""
    ; fundo da pasta aberta (clique direito no espaço vazio)
    WriteRegStr SHCTX "Software\Classes\Directory\Background\shell\NEXCODE" "" "$R1"
    WriteRegStr SHCTX "Software\Classes\Directory\Background\shell\NEXCODE" "Icon" "$\"$appExe$\",0"
    WriteRegStr SHCTX "Software\Classes\Directory\Background\shell\NEXCODE\command" "" "$\"$appExe$\" $\"%V$\""
    ; arquivos
    WriteRegStr SHCTX "Software\Classes\*\shell\NEXCODE" "" "$R1"
    WriteRegStr SHCTX "Software\Classes\*\shell\NEXCODE" "Icon" "$\"$appExe$\",0"
    WriteRegStr SHCTX "Software\Classes\*\shell\NEXCODE\command" "" "$\"$appExe$\" $\"%1$\""
  ${Else}
    DeleteRegKey SHCTX "Software\Classes\Directory\shell\NEXCODE"
    DeleteRegKey SHCTX "Software\Classes\Directory\Background\shell\NEXCODE"
    DeleteRegKey SHCTX "Software\Classes\*\shell\NEXCODE"
  ${EndIf}
  System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
!macroend

!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegKey SHCTX "Software\Classes\Directory\shell\NEXCODE"
    DeleteRegKey SHCTX "Software\Classes\Directory\Background\shell\NEXCODE"
    DeleteRegKey SHCTX "Software\Classes\*\shell\NEXCODE"
    DeleteRegKey SHCTX "Software\NEXCODE"
    System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
  ${endIf}
!macroend

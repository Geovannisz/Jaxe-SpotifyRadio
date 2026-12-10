# Spotify Radio for Jaxe (GTA VI)

**v1.2.0 · Windows x64 · Fork adaptado para Jaxe** (baseado em [alexguale0508/LARP-SpotifyRadio](https://github.com/alexguale0508/LARP-SpotifyRadio))

Ouça o **Spotify Desktop** diretamente pela estação de rádio nativa do jogo (**WKTT / Spotify Radio**) usando o **Jaxe** ([JaxeMaster/Jaxe](https://github.com/JaxeMaster/Jaxe)).

- **Detecção automática do Jaxe**: encontra `jaxe.exe` (`bin\jaxe.exe` ou raiz), lê automaticamente o `GameDir` do `jaxe.ini`, garante `Mods=On` e suporta `mods\`, `bin\mods\` e `%LOCALAPPDATA%\jaxe\mods`.
- **Resistente a atualizações**: as alterações no jogo ficam isoladas com backup verificado por SHA-256 (`*.spotify-radio-original`), e o botão **Atualizar / Reparar** restaura ou atualiza os binários do mod preservando seu `SpotifyRadio.ini` caso algum update do Jaxe ou do mod ocorra.
- **Instalador universal sem dependências**: o `JaxeSpotifyRadioSetup.exe` já embute Node.js, verificador de áudio e todos os binários do mod (interface em **Português (BR)**, **English** e **Español**). Também inclui o `Instalar-JaxeSpotifyRadio.bat`.

---

## Instalação Rápida (Qualquer PC — 100% Portátil)

1. Baixe apenas o **`JaxeSpotifyRadioSetup.exe`** na aba **Releases** (ele já é **portátil / autossuficiente** e embute Node.js, verificador de áudio e todos os arquivos do mod — **não precisa baixar nem extrair o ZIP**).
   > *(Opcional)* Se preferir rodar via terminal/`.bat`, baixe o `Jaxe-SpotifyRadio-v1.2.0.zip`, extraia e execute `Instalar-JaxeSpotifyRadio.bat`.
2. Feche o **Jaxe** / GTA VI.
3. Abra **`JaxeSpotifyRadioSetup.exe`**.
4. O instalador detecta automaticamente a pasta do Jaxe e a pasta do jogo (`jaxe.ini`). Clique em **Instalar**.
5. **Configurar Áudio (necessário na primeira vez)**:
   - Abra o **Spotify Desktop** e toque uma música em **Este computador**.
   - No instalador, clique em **Configurar áudio** e depois em **Abrir mixer de volume**.
   - Mude **apenas o Spotify** para uma saída secundária que você não ouça fisicamente (ex.: monitor sem caixa, saída óptica/HDMI não usada ou cabo virtual), mantendo o Jaxe/Windows na sua saída principal.
   - Clique em **Confirmar e testar** e confirme se ouviu a prévia nos seus fones/caixas principais.
6. Abra o Jaxe, entre em um veículo e selecione **Spotify Radio**!

---

## Linha de Comando (CLI)

Se preferir usar via terminal (requer Node.js):

```powershell
node .\Install.mjs status "C:\Games\Grand Theft Auto VI\jaxe"
node .\Install.mjs install "C:\Games\Grand Theft Auto VI\jaxe"
node .\Install.mjs update "C:\Games\Grand Theft Auto VI\jaxe"
node .\Install.mjs audio "C:\Games\Grand Theft Auto VI\jaxe"
node .\Install.mjs uninstall "C:\Games\Grand Theft Auto VI\jaxe"
```

---

## Compilar do Zero (Build from source)

Requisitos: Visual Studio 2022 (Desktop C++), Windows SDK (com `Windows.winmd`), .NET Framework 4.x (`csc.exe`) e Node.js.

```cmd
build-all.cmd
```

Isso compila `build\mods\*` (`zSpotifyRadioTrial.dll`, `SpotifySpatialAudio.exe`, `SpotifyRadioMetadata.exe`) e gera o instalador autossuficiente em `installer\dist\JaxeSpotifyRadioSetup.exe`.

---

## Créditos e Licença

- Projeto original: [LARP-SpotifyRadio](https://github.com/alexguale0508/LARP-SpotifyRadio) por **Alex Guale Muñoz**.
- Launcher / Runtime: [Jaxe](https://github.com/JaxeMaster/Jaxe) e **ViceHook**.
- Licenciado sob [GPL-3.0-or-later](LICENSE). Nenhum arquivo original do jogo é distribuído neste repositório.

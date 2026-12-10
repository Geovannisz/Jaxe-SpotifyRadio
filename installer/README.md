# Instalador do Spotify Radio

Execute `JaxeSpotifyRadioSetup.exe` e selecione a pasta raiz do Jaxe. O [README principal](../README.md) cobre instalação, atualização, configuração da saída de áudio e diagnóstico.

## Componentes

- `src/Setup.cs` implementa a interface em Windows Forms. Ela extrai o runtime privado do Node.js e os componentes do mod para uma pasta temporária e executa `Install.mjs`.
- `src/AudioCheck.cpp` inspeciona as saídas do Windows, confirma a atribuição do Spotify e testa alguns segundos de reprodução usando o mesmo processamento de ganho do jogo.
- `src/audio-setup.mjs` gera o JSON de diagnóstico com métricas de áudio e da ponte. Omite nomes de faixas, caminhos e nomes dos dispositivos.
- `Build.ps1` empacota a compilação em um EXE x64. Ele inclui Node.js, ViceHook, o verificador de áudio e os binários e recursos do mod.

## Verificação

Depois de executar `build-all.cmd`, use uma pasta de jogo compatível para testar instalação, atualização e desinstalação em cópias dos recursos:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\installer\Verify.ps1 -GameFolder "C:\Games\Grand Theft Auto VI\game"
```

O script verifica os layouts `mods` e `bin\mods`, preservação do INI e de outros mods, restauração dos recursos originais e bloqueio de alterações com o jogo aberto.

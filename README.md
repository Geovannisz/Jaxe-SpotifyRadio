# Spotify Radio para Jaxe

O Spotify Desktop toca pela estação **Spotify Radio**, no espaço da WKTT. A música acompanha a posição do carro, o estado do rádio e as pausas do jogo.

**[Baixar JaxeSpotifyRadioSetup.exe — v1.3.0](https://github.com/Geovannisz/Jaxe-SpotifyRadio/releases/download/v1.3.0/JaxeSpotifyRadioSetup.exe)**

## Requisitos

- Windows 11 x64, Jaxe funcional com mods habilitados e uma build do jogo reconhecida pelo mod. O instalador valida por SHA-256 os dois recursos que modifica. A correção de áudio foi verificada com Jaxe 2026.12.09.3.
- Spotify Desktop tocando no próprio PC. No menu de dispositivos do Spotify, selecione **Este computador**.
- Uma saída para ouvir o jogo e uma saída alternativa silenciosa para isolar o Spotify. A captura por processo usa WASAPI. O instalador inclui as dependências do mod, incluindo o runtime privado do Node.js. [Documentação do WASAPI](https://learn.microsoft.com/en-us/windows/win32/api/audioclientactivationparams/ne-audioclientactivationparams-audioclient_activation_type)

## Instalar ou atualizar

1. Feche o Jaxe e aguarde os auxiliares da rádio encerrarem. Deixe o Spotify Desktop aberto.
2. Execute o instalador. Se a detecção automática falhar, selecione a pasta raiz que contém `jaxe.exe` ou `bin\jaxe.exe`. A pasta do jogo é lida de `GameDir` no `jaxe.ini`. Se for solicitada, selecione a pasta que contém `data.rpf`.
3. Use **Instalar** na primeira vez ou **Atualizar / Reparar** para trocar os binários e preservar o `SpotifyRadio.ini`.
4. Abra o Jaxe, entre num veículo com o rádio ligado e sintonize **Spotify Radio**. O instalador pode ficar fechado enquanto você joga.

## Configurar a saída de áudio

No modo automático, o mod tenta usar uma saída alternativa que já esteja silenciada e verifica se ela preserva a captura. Quando altera a rota do Spotify, guarda a configuração anterior para restaurá-la ao fechar o jogo.

Se a estação continuar muda, feche o Jaxe e siga estes passos no instalador. Mantenha uma faixa tocando no Spotify durante o teste.

1. Clique em **Configurar áudio** para listar a saída principal e o dispositivo usado pelo Spotify.
2. Em **Abrir mixer de volume**, atribua somente o Spotify a uma saída alternativa que você não ouça diretamente. Um cabo virtual, como o VB-CABLE, serve se a saída de gravação do cabo estiver sem monitoramento. Deixe o Jaxe na saída que você usa para ouvir o jogo.
3. Clique em **Confirmar e testar**. O teste toca uma amostra curta do Spotify na saída principal. Em instalações já configuradas, use **Testar de novo**.

## Diagnóstico

| Sintoma | O que verificar |
| --- | --- |
| A pausa do jogo controla o Spotify, mas a rádio está muda | A sincronização de mídia e a captura de áudio são independentes. Verifique **Este computador**, o volume **dentro do Spotify** e a saída usada no mixer. |
| A música sai quase inaudível | A 1.3.0 compensa o sinal baixo dentro do mod e limita picos. Se o sinal ficar abaixo do nível detectável, aumente o volume no Spotify. Ajuste o volume da estação com `RadioVolume` no `SpotifyRadio.ini`. |
| O teste toca no dispositivo errado | Verifique a saída multimídia padrão do Windows. Para definir outra saída só para a rádio, use `OutputEndpointId` no INI. |
| O teste toca, mas o jogo fica mudo | Confira se a estação está selecionada, o rádio do veículo está ligado e a pasta de mods é a da instalação ativa. Rode **Diagnóstico** depois de reproduzir o problema. |
| A música sai duplicada ou toca fora do carro | Verifique se a saída alternativa está sendo monitorada ou encaminhada aos fones pelo mixer. |

O botão **Diagnóstico** gera um relatório com status da rota e nível de entrada em dBFS, sem incluir títulos, caminhos pessoais ou nomes dos dispositivos. O log local `SpotifySpatialAudio.log` registra a captura e o envio de áudio. Defina `TargetRms=0` no INI para desligar o ajuste automático de ganho. Reinicie o Jaxe depois de editar o INI.

## Desinstalar

Feche o Jaxe, aguarde os auxiliares e clique em **Desinstalar**. O instalador verifica e restaura os backups dos recursos do jogo. Se você atribuiu manualmente uma saída ao Spotify no Windows, restaure essa atribuição no mixer.

## Compilar

Use Visual Studio 2022 Build Tools com C++ Desktop x64, Windows SDK com `Windows.winmd`, .NET Framework 4.x e Node.js x64. Na raiz do repositório, execute `build-all.cmd`. O instalador fica em `installer\dist\JaxeSpotifyRadioSetup.exe`. O build roda os testes da ponte de mídia, do processamento de áudio e do pacote.

A CLI abaixo usa os binários compilados e o Node.js disponível no sistema. `status` pode rodar com o jogo aberto. Feche o jogo para as operações que alteram a instalação.

```powershell
node .\Install.mjs status "C:\Games\Grand Theft Auto VI\jaxe"
node .\Install.mjs install "C:\Games\Grand Theft Auto VI\jaxe"
node .\Install.mjs update "C:\Games\Grand Theft Auto VI\jaxe"
node .\Install.mjs audio "C:\Games\Grand Theft Auto VI\jaxe"
node .\Install.mjs uninstall "C:\Games\Grand Theft Auto VI\jaxe"
```

## Créditos

Fork do [LARP-SpotifyRadio de Alex Guale Muñoz](https://github.com/alexguale0508/LARP-SpotifyRadio), adaptado ao [Jaxe](https://github.com/JaxeMaster/Jaxe) e ao ViceHook. [GPL-3.0-or-later](LICENSE).

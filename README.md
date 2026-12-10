# Spotify Radio para Jaxe

O Spotify Desktop toca pela estação **Spotify Radio**, no espaço da WKTT. A música acompanha a posição do carro, o estado do rádio e as pausas do jogo.

**[Baixar JaxeSpotifyRadioSetup.exe — v1.3.1](https://github.com/Geovannisz/Jaxe-SpotifyRadio/releases/download/v1.3.1/JaxeSpotifyRadioSetup.exe)**

## Compatibilidade e requisitos

O instalador é usado uma vez. Depois, o Jaxe inicia os auxiliares ao carregar a estação e escolhe o modo de áudio. A build do jogo precisa ser compatível com o mod.

- **Windows e Jaxe.** A v1.3.0 foi testada no Windows 11 x64 com Jaxe 2026.12.09.3 e mods habilitados. O instalador confere por SHA-256 os dois recursos do jogo que modifica, e o plugin verifica assinaturas do executável antes de registrar a estação. Atualizações do jogo ou do Jaxe podem exigir uma versão compatível do mod.
- **Spotify Desktop.** Abra o aplicativo no mesmo PC, escolha **Este computador** no menu de dispositivos e reproduza uma faixa. Spotify Web e reprodução transferida para outro dispositivo pelo Spotify Connect ficam fora da captura do mod, que usa WASAPI para ler o áudio do processo do Spotify Desktop. [Documentação do WASAPI](https://learn.microsoft.com/en-us/samples/microsoft/windows-classic-samples/applicationloopbackaudio-sample/)
- **Saída de áudio.** Uma única saída funciona em modo direto. O áudio espacial usa uma saída principal para o jogo e uma alternativa silenciosa para isolar o Spotify. As duas saídas podem ser físicas ou virtuais.

**Validação da v1.3.0.** A música tocou dentro do veículo com VB-CABLE como saída alternativa, Voicemeeter como saída principal e o Spotify em 10% de volume. Esse valor descreve o teste. Em outro PC, o nível detectável depende do volume do Spotify, da faixa e do mixer. O instalador inclui o runtime do Node.js e os binários do mod. Cabos virtuais e seus drivers são instalados separadamente.

## Instalar ou atualizar

1. Feche o Jaxe e aguarde os auxiliares da rádio encerrarem. Deixe o Spotify Desktop aberto.
2. Execute o instalador. Se a detecção automática falhar, selecione a pasta raiz que contém `jaxe.exe` ou `bin\jaxe.exe`. A pasta do jogo é lida de `GameDir` no `jaxe.ini`. Se for solicitada, selecione a pasta que contém `data.rpf`.
3. Use **Instalar** na primeira vez ou **Atualizar / Reparar** para trocar os binários e preservar o `SpotifyRadio.ini`.
4. Abra o Jaxe, entre num veículo com o rádio ligado e sintonize **Spotify Radio**. O instalador pode ficar fechado enquanto você joga.

## Modo automático e saída ao fechar

- **Modo espacial.** Com uma saída alternativa silenciosa e compatível, o mod tenta isolar o Spotify e tocar o áudio processado na saída principal. Ao fechar o Jaxe, ele restaura a atribuição anterior do Spotify no Windows. Uma antiga atribuição do Spotify à saída silenciosa no mixer é restaurada para **Padrão**.
- **Modo direto.** Se houver uma única saída ou a rota espacial não puder ser montada, o Spotify toca pela sua saída habitual. A estação controla pausa e retomada conforme o rádio e o menu do jogo. Posição do carro, filtros espaciais e volume do INI se aplicam ao modo espacial.
- **Fechamento.** Se a rádio pausou o Spotify, ela retoma a reprodução ao fechar o jogo, inclusive se você saiu pelo menu de pausa. Se o Spotify já estava pausado antes de a rádio agir, ele fica pausado. Caso o Spotify tenha sido encerrado antes do jogo, o auxiliar pode aguardar a próxima abertura do aplicativo para concluir a restauração da rota.

Deixe a saída **dentro do Spotify** em **Padrão do sistema** se quiser que o aplicativo acompanhe o dispositivo normal do Windows. Se o próprio Spotify estiver configurado para um cabo, ele pode continuar usando o cabo mesmo quando a atribuição no mixer do Windows estiver em **Padrão**.

## Configuração opcional do áudio espacial

Use estes passos se quiser confirmar uma saída alternativa. Feche o Jaxe e mantenha uma faixa tocando no Spotify durante o teste.

1. Clique em **Configurar áudio** para listar a saída principal e o dispositivo usado pelo Spotify.
2. Em **Abrir mixer de volume**, atribua somente o Spotify a uma saída alternativa que você não ouça diretamente. Um cabo virtual, como o VB-CABLE, serve se a saída de gravação do cabo estiver sem monitoramento. Deixe o Jaxe na saída que você usa para ouvir o jogo.
3. Clique em **Confirmar e testar**. O teste toca uma amostra curta do Spotify na saída principal. Em instalações já configuradas, use **Testar de novo**. Se ouvir a amostra, abra o Jaxe e confira a estação dentro de um veículo. A amostra valida a rota do Windows e a captura do Spotify. O teste no veículo confirma também a integração com a rádio do jogo.

## Diagnóstico

| Sintoma | O que verificar |
| --- | --- |
| A pausa do jogo controla o Spotify, mas a rádio está muda | A sincronização de mídia e a captura de áudio são independentes. Verifique **Este computador**, o volume **dentro do Spotify** e a saída usada no mixer. |
| A música sai quase inaudível | O modo espacial compensa o sinal baixo dentro do mod e limita picos. Se o sinal ficar abaixo do nível detectável, aumente o volume no Spotify. Ajuste o volume da estação com `RadioVolume` no `SpotifyRadio.ini`. |
| O teste toca no dispositivo errado | Verifique a saída multimídia padrão do Windows. Para definir outra saída só para a rádio, use `OutputEndpointId` no INI. |
| O Spotify continua no cabo após fechar o jogo | Confira a saída dentro do aplicativo Spotify e deixe-a em **Padrão do sistema**. Verifique também a saída do Spotify no mixer do Windows. |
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

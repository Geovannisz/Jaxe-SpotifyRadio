# Spotify Radio for Jaxe

Spotify Radio adds Spotify Desktop playback or your own music files to the WKTT slot in Jaxe. In Spotify mode, tuning to the station opens Spotify and resumes its current queue. Once installed, the mod starts with Jaxe.

**[Download v1.5.1](https://github.com/Geovannisz/Jaxe-SpotifyRadio/releases/tag/v1.5.1)**

## Requirements

- Windows 11 x64, Jaxe with **Mods** enabled and a compatible game build. The installer verifies the two game resources it edits using SHA-256. The plugin verifies runtime signatures before registering the station.
- The installer reuses a Jaxe-compatible `ViceHook.dll` in the active mods folder. If it is missing, setup provides the verified ViceHook 0.3.2 script loader. The package includes the radio mod, Node.js runtime and third-party notices.
- For Spotify mode, use Spotify Desktop signed in with something in its playback queue. Select **This computer** for playback and **System default** as Spotify's audio output. Windows captures local Spotify Desktop audio.
- One playback output is sufficient for Local Radio and direct Spotify playback. Spatial Spotify playback uses an additional silent output, such as an unmonitored VB-CABLE. Virtual audio drivers are installed separately.

The installer opens in English. Its language menu also offers Spanish, Brazilian Portuguese, French, German, Russian, Turkish, Simplified Chinese, Traditional Chinese, Korean and Japanese. The station appears as **Spotify Radio** or **Local Radio**, depending on the selected source.

## Install or update

1. Close Jaxe and wait for the radio helpers to exit.
2. Download and open `JaxeSpotifyRadioSetup.exe`. If detection misses your installation, select the folder containing `jaxe.exe` or `bin\jaxe.exe`. The installer reads the game location from `GameDir` in `jaxe.ini`.
3. Choose **Install** or **Update / Repair**. Updates keep your `SpotifyRadio.ini`.
4. Start Jaxe, enter a vehicle with the radio on and tune to **Spotify Radio**. Allow Spotify a few seconds to open. If the queue is empty, choose a track or playlist once in Spotify. Future tunes can resume it automatically.

On Jaxe installations with `bin\jaxe.exe`, setup puts the station and its loader in `bin\mods`. An update moves an existing root-folder radio installation there and carries over its settings. Jaxe can then load the radio with Kerosene turned off.

## Playback and exit behavior

- **Spatial mode.** The mod tries to route Spotify to a verified silent output and plays the processed signal through the main output. The Spotify player can keep advancing silently while the receiver is off. The vehicle, station and game pause state determine what you hear.
- **Direct mode.** With one output, or when spatial routing cannot be established, Spotify plays through its usual device. The mod pauses playback when the game is paused or the radio is inaudible. It resumes playback when the station can be heard. Position, filters and INI gain settings apply to spatial mode.
- **On exit.** The mod restores the Spotify output assignment it changed in Windows. If Spotify Radio started a paused track, it pauses that Spotify session again. If Spotify was already playing and the mod paused it during gameplay, it resumes it. If Spotify was closed first, the audio helper can wait for it to reopen to finish route recovery.

## Local Radio

Starting with 1.5.1, the station can play your own MP3 and WAV files. Spotify remains the default source.

1. Close Jaxe and open `JaxeSpotifyRadioSetup.exe`. Install the mod if it is not already installed.
2. Under **Music source**, choose **Use Local Radio**. Then select **Open User Music folder** and copy your MP3 or WAV files directly into the folder.
3. Start Jaxe and tune to **Local Radio** in the WKTT slot. The radio wheel uses the same icon for both sources.

The folder is scanned at launch. By default, the station loops through every supported file in filename order. To customize the selection or order, add a UTF-8 file named `playlist.m3u8` inside `User Music` and list one filename per line, including its extension. Entries are limited to music files in that folder. An empty or unusable playlist falls back to filename order.

Tracks resume from the current position after pausing the game, turning off the radio, or leaving audible range. The radio displays the filename without its extension as the track title. Local Radio uses Windows Media Foundation and the default playback output. Spotify Desktop and a silent audio device are optional for installations that use only local files.

To return to Spotify, close Jaxe and choose **Use Spotify** in the installer. The selection is saved in `SpotifyRadio.ini` beside `User Music` (in `bin\mods` with the current Jaxe launcher).

## Optional spatial audio setup

1. Close Jaxe and play a track locally in Spotify Desktop.
2. In the installer, select **Set up audio** to see the available outputs. Use **Open volume mixer** to assign Spotify alone to a separate output you cannot hear.
3. Choose **Confirm and test** to play a short sample through the main output. **Test again** uses the existing assignment. The preview checks Windows capture and playback. Tuning to the station in a vehicle checks game integration.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Spotify opens but stays paused | Sign in, choose a track or playlist once, select **This computer**, and tune back to the station. |
| Music plays outside the station | Make sure the alternate output is silent and the cable's recording side is not monitored. In direct mode, use **Diagnostics** to report any pause or resume mismatch. |
| Spotify stays on a cable after Jaxe closes | Set the output in Spotify itself to **System default**, then check the Spotify entry in the Windows volume mixer. |
| Spotify plays but the radio is very quiet | Raise the Spotify volume. In spatial mode, `RadioVolume` controls radio level and `TargetRms=0` disables gain levelling. Restart Jaxe after editing the INI. |
| The preview plays but the game is silent | Check the active mods folder, game compatibility, receiver power and station selection. |

**Diagnostics** saves a JSON report containing technical status and counters. It omits track names and device names. For a sync issue, include your Jaxe version and the actions just before the mismatch, such as turning the radio off, changing station, opening the map or switching tracks.

## Uninstall

Close Jaxe, wait for the helpers and choose **Uninstall**. The installer verifies and restores the two backed-up game resources. Revert any output assignment you made manually in Windows or Spotify.

## Build from source

Use Visual Studio 2022 Build Tools with Desktop C++ x64, the Windows SDK with `Windows.winmd`, .NET Framework 4.x and Node.js x64. Run `build-all.cmd`. The installer is written to `installer\dist\JaxeSpotifyRadioSetup.exe`.

The build checks the desktop bridge, audio DSP and installer language catalog. [Installer verification](installer/README.md) covers disposable copies of the supported game resources.

```powershell
node .\Install.mjs status "C:\Games\Grand Theft Auto VI\jaxe"
node .\Install.mjs install "C:\Games\Grand Theft Auto VI\jaxe"
node .\Install.mjs update "C:\Games\Grand Theft Auto VI\jaxe"
node .\Install.mjs audio "C:\Games\Grand Theft Auto VI\jaxe"
node .\Install.mjs uninstall "C:\Games\Grand Theft Auto VI\jaxe"
```

## Credits and license

Forked from Alex Guale Muñoz's [LARP-SpotifyRadio](https://github.com/alexguale0508/LARP-SpotifyRadio), adapted for [Jaxe](https://github.com/JaxeMaster/Jaxe) and [ViceHook](https://github.com/0x000NULL/vicehook). [GPL-3.0-or-later](LICENSE).

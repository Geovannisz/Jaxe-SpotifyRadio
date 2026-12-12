# Spotify Radio for Jaxe

Spotify Radio adds Spotify Desktop playback or your own music files to the WKTT slot in Jaxe. In Spotify mode, tuning to the station opens Spotify and resumes its current queue. Once installed, the mod starts with Jaxe.

**[Download v1.6.0](https://github.com/Geovannisz/Jaxe-SpotifyRadio/releases/tag/v1.6.0)** · [Command Prompt setup](#install-from-command-prompt) · [Troubleshooting](#troubleshooting)

The v1.6.0 release includes a Windows setup app and a Command Prompt ZIP. Both install the same radio and preserve your existing settings and music.

## Requirements

- Windows 11 x64, Jaxe with **System > Mods** enabled and a compatible game image. The radio integration targets the Xbox Series 1.0.2.1 image identified as build `1794606036`. The launcher version and the game image version are separate. The installer verifies the two game resources it edits using SHA-256. The plugin verifies runtime signatures before registering the station. Choose **Series X** while isolating an issue and include your chosen profile when reporting it.
- The installer reuses a Jaxe-compatible `ViceHook.dll` in the active mods folder. If it is missing, setup provides the verified ViceHook 0.3.2 script loader. The package includes the radio mod, Node.js runtime and third-party notices.
- For Spotify mode, sign in to Spotify Desktop with a track or playlist in its queue. Select **This computer** as the playback device. Set Windows' output for Spotify to **Default** or your regular headphones or speakers for direct playback.
- One playback output is sufficient for Local Radio and direct Spotify playback. Spatial Spotify playback uses an additional silent output, such as an unmonitored VB-CABLE. Virtual audio drivers are installed separately.

The installer opens in English. Its language menu also offers Spanish, Brazilian Portuguese, French, German, Russian, Turkish, Simplified Chinese, Traditional Chinese, Korean and Japanese. The station appears as **Spotify Radio** or **Local Radio**, depending on the selected source.

Jaxe 2026.12.12.2 documents a one-time manual launcher update if the previous launcher cannot replace `jaxe.ico`. Follow the upstream instructions first, then close Jaxe and repair the radio. [Jaxe release notes](https://git.gtahub.st/MrEikka/jaxe/releases/tag/v2026.12.12.2)

### Jaxe, VISE and Vice Mods VI

Start the game from **Jaxe** for this release. It loads the radio and ViceHook through **System > Mods**. Jaxe's **Mod menu** setting controls VISE, which can be left off for Spotify Radio. Keep only one radio replacement active when testing playback.

**Vice Mods VI** is a separate mod manager with its own package format and **Play modded** launch path. The EXE and CMD ZIP here target Jaxe's native loader. The Vice Mods VI 0.3.3 release disables game launches and mod deployment, so the **Play modded** path remains unverified. [Vice Mods VI release status](https://vicemods6.com/download) · [Vice Mods VI package format](https://vicemods6.com/docs/package-format)

## Install or update

1. Close the game and the Jaxe launcher. Wait a few seconds for the radio helpers to exit.
2. Open **JaxeSpotifyRadioSetup-v1.6.0.exe** from the release page. Use the language menu in the upper-right corner if needed.
3. Check the two folder fields. If detection misses a folder, click **Browse** beside that field and use the table below.
4. Click **Install** for a new setup or **Update / Repair** for an existing one. Wait for setup to finish. Repair reinstalls missing mod files and reapplies the icon and label if a game update restored supported stock files. If setup reports an unknown resource, record the error and export **Diagnostics**.
5. Choose **Use Spotify** or **Use Local Radio** in setup. For Spotify with your regular headphones or speakers, select **Use Spotify's normal output** and check the Spotify device in **Windows Settings > System > Sound > Volume mixer**. Assign Spotify to **Default** or to your usual device. For local files, follow [Local Radio](#local-radio).
6. Open Jaxe, turn on **System > Mods**, and start story mode or free roam. Get into a vehicle, turn on its radio, and tune to **Spotify Radio** or **Local Radio** in the WKTT slot. Allow Spotify a few seconds to open. If the queue is empty, choose a track or playlist once in Spotify.

| What setup asks for | Which directory to select |
| --- | --- |
| **Jaxe / LARP installation** | Your Jaxe launcher folder. Look for `jaxe.ini` and either `jaxe.exe` or a `bin` subfolder containing `jaxe.exe`. If you see `bin\jaxe.exe`, select the folder one level above `bin`. |
| **Game Directory** | Your GTA VI data directory. Select the directory that directly contains `data.rpf`. It can be on a different drive or in a different location from the Jaxe launcher. |

To test the setup, switch to another station, return to the radio, and then exit the game with Spotify still open. The custom audio should go quiet when you switch away, and Windows should give Spotify back its usual output at exit. If the game started Spotify playback, the player should be paused afterward. This Spotify path was tested in-game on Jaxe **2026.12.12.2** on Windows 11 x64.

On Jaxe installations with `bin\jaxe.exe`, setup puts the station and its loader in `bin\mods`. An update moves an existing root-folder radio installation there with its settings and **User Music** folder. Jaxe can load the radio with Kerosene turned off. If both folders already contain music, back up the two folders, combine their contents in the original managed folder and retry repair.

## Playback and exit behavior

- **Spatial mode.** The mod tries to route Spotify to a verified silent output and plays the processed signal through the main output. The Spotify player can keep advancing silently while the receiver is off. The vehicle, station and game pause state determine what you hear.
- **Direct mode.** Check **Use Spotify's normal output** in setup to force this mode, useful with headphones, Bluetooth or USB audio. Automatic mode can also use direct playback when spatial routing is unavailable. The mod pauses playback when the game is paused or the radio is inaudible and resumes it when the station can be heard. Adjust the level in Spotify or Windows' volume mixer. Position, filters and INI gain settings apply to spatial mode.
- **On exit.** The mod restores the Spotify output assignment it changed in Windows. If Spotify Radio started a paused track, it pauses that Spotify session again. If Spotify was already playing and the mod paused it during gameplay, it resumes it. If Spotify was closed first, the audio helper can wait for it to reopen to finish route recovery.

## Local Radio

The station plays your own MP3, WAV, FLAC and unprotected AAC/M4A files through Windows Media Foundation. Spotify remains the default source.

1. Close Jaxe and open `JaxeSpotifyRadioSetup.exe`. Install the mod if it is not already installed.
2. Under **Music source**, choose **Use Local Radio**. Then select **Open User Music folder** and copy your music files directly into the folder. Enable **Shuffle Local Radio** if you want a different library order when Jaxe starts.
3. Start Jaxe and tune to **Local Radio** in the WKTT slot. The radio wheel uses the same icon for both sources.

The folder is scanned when the station initializes. By default, the station loops through the supported files in filename order. To customize the selection or order, add a UTF-8 file named `playlist.m3u8` inside `User Music` and list one filename per line, including its extension. Entries are limited to music files in that folder. A playable playlist takes priority over shuffle. An empty or unusable playlist falls back to the whole library. Restart Jaxe after adding music.

Example `playlist.m3u8` for a folder containing these two files.

```text
#EXTM3U
Night Drive.flac
Sunday Morning.mp3
```

In Notepad, use **Save as**, set **Save as type** to **All files**, and set **Encoding** to **UTF-8** to keep the filename as `playlist.m3u8`.

Tracks resume from the current position after pausing the game, turning off the radio, or leaving audible range. The radio displays the filename without its extension as the track title. Local Radio uses Windows Media Foundation and the default playback output. Spotify Desktop and a silent audio device are optional for installations that use only local files.

To return to Spotify, close Jaxe and choose **Use Spotify** in the installer. The selection is saved in `SpotifyRadio.ini` beside `User Music` (in `bin\mods` with the current Jaxe launcher).

## Optional spatial audio setup

1. Close Jaxe and play a track locally in Spotify Desktop.
2. In the installer, select **Use Spotify** as the source and clear **Use Spotify's normal output** if it is checked. Select **Set up audio** to see the available outputs. Use **Open volume mixer** to assign Spotify alone to a separate output you cannot hear.
3. Choose **Confirm and test** to play a short sample through the main output. **Test again** uses the existing assignment. The preview checks Windows capture and playback. Tuning to the station in a vehicle checks game integration.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Spotify opens but stays paused | Sign in, choose a track or playlist once, select **This computer**, and tune back to the station. |
| Music plays outside the station | Make sure the alternate output is silent and the cable's recording side is not monitored. In direct mode, use **Diagnostics** to report any pause or resume mismatch. |
| Spotify stays on a cable after Jaxe closes | Set the output in Spotify itself to **System default**, then check the Spotify entry in the Windows volume mixer. |
| Spotify plays but the radio is very quiet | Raise the Spotify volume. In spatial mode, `RadioVolume` controls radio level and `TargetRms=0` disables gain levelling. Restart Jaxe after editing the INI. |
| The preview plays but the game is silent | Check the active mods folder, game compatibility, receiver power and station selection. |
| Spotify Radio appears in the wheel but you hear silence | Select **This computer** in Spotify, queue a track, and use **Use Spotify's normal output** in setup. In the Windows volume mixer, check that Spotify is audible on your usual device. |
| The station is missing after a Jaxe update | Close Jaxe and run **Update / Repair**. Turn on **System > Mods** and remove `JAXE_NO_MODS=1` from Advanced switches if present. Use a vehicle in story or free roam. |
| WKTT still plays its own audio or another radio takes over | Test with one radio replacement enabled. Jaxe's **Get Custom Radio** installs a separate VISE add-on. Report both add-ons and their versions if they conflict. |
| Some local tracks are skipped | Check whether Windows can open them. Use unprotected files. Windows N editions may require the optional Media Feature Pack for Local Radio. |
| The configured game directory changed | Close Jaxe, uninstall from the previous managed installation, then install again using the new game directory. Keep a copy of your playlist and tracks when moving between directories. |

**Diagnostics** saves a JSON report with the launcher version when available, mod loading and station registration status, the game resource checks and audio counters. It omits personal paths, track names and device names. Generate it after reproducing the issue. Include the Jaxe build, console profile, radio source and actions immediately before the issue, such as turning the radio off or changing station.

## Uninstall

Close Jaxe, wait for the helpers and choose **Uninstall**. The installer verifies and restores the two backed-up game resources and leaves **User Music** in place. Revert any output assignment you made manually in Windows. If a game resource belongs to an unknown build or was changed by another tool, setup stops and identifies the file.

## Install from Command Prompt

1. Close Jaxe. Extract the whole `JaxeSpotifyRadioCLI-v1.6.0.zip` to a folder you can write to.
2. Open that folder in Explorer. Type `cmd` in its address bar and press Enter.
3. In Explorer, open your **Jaxe launcher folder** using the table above. Click Explorer's address bar and copy the full folder path. In Command Prompt, replace `PASTE_YOUR_JAXE_LAUNCHER_FOLDER_HERE` below with that path. Keep the quotes around the entire assignment. The ZIP includes the command runtime.

```bat
set "JAXE_LAUNCHER_FOLDER=PASTE_YOUR_JAXE_LAUNCHER_FOLDER_HERE"
SpotifyRadio.cmd --help
SpotifyRadio.cmd status "%JAXE_LAUNCHER_FOLDER%"
```

For a new installation, run `SpotifyRadio.cmd install "%JAXE_LAUNCHER_FOLDER%"`. To update or repair an existing installation, run `SpotifyRadio.cmd update "%JAXE_LAUNCHER_FOLDER%"`.

If setup cannot find the game data on a new installation, copy the full path of the **GTA VI data folder** from Explorer. Replace `PASTE_YOUR_GTA_VI_DATA_FOLDER_HERE` below and rerun the install command with both folders.

```bat
set "GTA_VI_DATA_FOLDER=PASTE_YOUR_GTA_VI_DATA_FOLDER_HERE"
SpotifyRadio.cmd install "%JAXE_LAUNCHER_FOLDER%" "%GTA_VI_DATA_FOLDER%"
```

Keep Jaxe closed while changing the source or output. Use the same Command Prompt window for the commands below. If you open a new window, set `JAXE_LAUNCHER_FOLDER` again.

| What to do | Command |
| --- | --- |
| Select Local Radio | `SpotifyRadio.cmd source-local "%JAXE_LAUNCHER_FOLDER%"` |
| Enable shuffle without a playlist | `SpotifyRadio.cmd shuffle-on "%JAXE_LAUNCHER_FOLDER%"` |
| Return to filename order without a playlist | `SpotifyRadio.cmd shuffle-off "%JAXE_LAUNCHER_FOLDER%"` |
| Switch back to Spotify | `SpotifyRadio.cmd source-spotify "%JAXE_LAUNCHER_FOLDER%"` |
| Use Spotify's normal output | `SpotifyRadio.cmd output-direct "%JAXE_LAUNCHER_FOLDER%"` |
| Return to automatic output selection | `SpotifyRadio.cmd output-auto "%JAXE_LAUNCHER_FOLDER%"` |
| Export diagnostics | `SpotifyRadio.cmd diagnose "%JAXE_LAUNCHER_FOLDER%" > radio-diagnostics.json` |
| Uninstall | `SpotifyRadio.cmd uninstall "%JAXE_LAUNCHER_FOLDER%"` |

The `status` command shows the active `mods` path. Open its **User Music** subfolder to add tracks, creating it first if necessary. Once installation is complete, start the game normally from Jaxe.

To check your downloads in PowerShell, run `Get-FileHash -Algorithm SHA256 -LiteralPath .\JaxeSpotifyRadioSetup-v1.6.0.exe` or point the command at the CLI ZIP. Compare the result with `SHA256SUMS-v1.6.0.txt` on the release page.

## Build from source

Use Visual Studio 2022 Build Tools with Desktop C++ x64, the Windows SDK with `Windows.winmd`, .NET Framework 4.x and Node.js x64. Run `build-all.cmd`. The EXE and CLI ZIP are written to `installer\dist`.

The build checks the desktop bridge, audio DSP and installer language catalog. [Installer verification](installer/README.md) covers disposable copies of the supported game resources.

## Credits and license

Forked from Alex Guale Muñoz's [LARP-SpotifyRadio](https://github.com/alexguale0508/LARP-SpotifyRadio), adapted for [Jaxe](https://github.com/JaxeMaster/Jaxe) and [ViceHook](https://github.com/0x000NULL/vicehook). [GPL-3.0-or-later](LICENSE).

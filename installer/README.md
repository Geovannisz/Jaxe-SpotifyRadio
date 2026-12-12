# Spotify Radio Installer

Run `JaxeSpotifyRadioSetup.exe` and select the Jaxe root folder, or extract the CLI ZIP and run `SpotifyRadio.cmd --help`. See the [main README](../README.md) for installation, updates and audio setup.

## Components

- `src/Setup.cs` implements the Windows Forms interface. It extracts the private Node.js runtime and the mod payload to a temporary folder and runs `Install.mjs`.
- `src/Locales.json` contains the translations. English is the default on every launch. Diagnostic details and command-line output use English.
- `src/AudioCheck.cpp` inspects Windows outputs and previews Spotify audio.
- `src/audio-setup.mjs` exports audio and playback diagnostics without track names, personal paths or device names.
- `Build.ps1` builds the x64 installer and the CLI ZIP with the same mod files, Node.js and audio checker. Setup reuses the existing loader or installs the hash-verified ViceHook 0.3.2 script loader with its upstream notices.

## Verify

Run `build-all.cmd` first. In PowerShell, replace `PASTE_YOUR_GTA_VI_DATA_FOLDER_HERE` with the full path of the folder that directly contains `data.rpf`.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\installer\Verify.ps1 -GameFolder "PASTE_YOUR_GTA_VI_DATA_FOLDER_HERE"
```

The verification uses copies of the game resources. It checks installation and removal, migration from `mods` to `bin\mods`, preservation of settings and other mods, and the guard against changes while Jaxe is running.

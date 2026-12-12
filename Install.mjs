import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { inflateSync } from 'node:zlib';
import { prepareWkttLogo } from './tools/prepare-wktt-logo.mjs';
import { reencodeChunk } from './tools/reencode-chunk.mjs';

const packageRoot = path.dirname(fileURLToPath(import.meta.url));
const version = '1.6.0';
const legacyPlugin = 'SpotifyRadioTrial.dll';
const plugin = 'zSpotifyRadioTrial.dll';
const helpers = ['SpotifySpatialAudio.exe', 'SpotifyRadioMetadata.exe'];
const viceHook = 'ViceHook.dll';
// ViceHook 0.3.2, bin/ViceHook.dll from the official release archive.
const viceHookSha256 = 'a3baf57ebe495979ee49126096110a0f1bd1db4a056108f329834700ab0981c3';
const files = [plugin, ...helpers, 'SpotifyRadio.ini'];
const logs = ['SpotifyRadioDesktop.log', 'SpotifySpatialAudio.log'];
const resources = [
    ['data.rpf', 'e5af629ef458bb7be55cae3dc890c69613c8028060ac765d54a4ccd73991640c'],
    ['data/ttdb/ui/ttdb_ui.ttpf', 'dc983ed7f6b78d1693fa5757f17c03bafb790e851594fdf4d412579b61d867f6'],
];
const exists = filename => fs.existsSync(filename);
const assert = (condition, message) => { if (!condition) throw new Error(message); };

function resolveModsSource() {
    const direct = path.join(packageRoot, 'mods');
    if (exists(path.join(direct, plugin))) return direct;
    const built = path.join(packageRoot, 'build', 'mods');
    if (exists(path.join(built, plugin))) return built;
    throw new Error('Compiled mod files not found in mods/ or build/mods/. Run build.cmd first.');
}

async function hash(filename) {
    const digest = createHash('sha256');
    for await (const bytes of fs.createReadStream(filename)) digest.update(bytes);
    return digest.digest('hex');
}

async function bundledViceHook(mods, modsSource) {
    if (exists(path.join(mods, viceHook))) return null;
    const source = [path.join(modsSource, viceHook), path.join(packageRoot, 'installer', 'third-party', viceHook)].find(exists);
    assert(source && await hash(source) === viceHookSha256, 'Bundled ViceHook.dll could not be verified.');
    return source;
}

function powershellPath() {
    if (process.env.SystemRoot) {
        const full = path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
        if (exists(full)) return full;
    }
    return 'powershell.exe';
}

function requireStopped() {
    if (process.platform !== 'win32') throw new Error('This package requires Windows.');
    const list = spawnSync(powershellPath(), ['-NoProfile', '-NonInteractive', '-Command',
        '(Get-Process -ErrorAction Stop).ProcessName'], {encoding: 'utf8', windowsHide: true});
    assert(list.status === 0, 'Unable to check running programs.');
    const active = list.stdout.split(/\r?\n/).map(name => name.trim()).filter(name =>
        /^(?:jaxe(?!SpotifyRadioSetup$)|larp(?!gpufixer$)\S*|game_scarlett\S*|SpotifySpatialAudio|SpotifyRadioMetadata)$/i.test(name));
    assert(!active.length, 'Setup stopped before making changes. Close Jaxe/LARP and wait for the Spotify Radio helpers to exit. ' +
        'Keep Spotify desktop open for the audio command. Running: ' + [...new Set(active)].join(', ') + '.');
}

function readJaxeIni(root) {
    const iniPath = path.join(root, 'jaxe.ini');
    if (!exists(iniPath)) return {};
    const out = {};
    for (const line of fs.readFileSync(iniPath, 'utf8').split(/\r?\n/)) {
        const idx = line.indexOf('=');
        if (idx > 0) {
            const key = line.slice(0, idx).trim();
            const val = line.slice(idx + 1).trim();
            out[key] = val;
        }
    }
    return out;
}

function radioSettings(mods, section = 'Radio', key = 'Source') {
    const file = path.join(mods, 'SpotifyRadio.ini');
    const data = exists(file) ? fs.readFileSync(file) : Buffer.alloc(0);
    const utf16 = data[0] === 0xff && data[1] === 0xfe;
    const utf8Bom = data[0] === 0xef && data[1] === 0xbb && data[2] === 0xbf;
    const bom = data.subarray(0, utf16 ? 2 : utf8Bom ? 3 : 0);
    // Preserve ANSI and UTF-8 bytes verbatim. Only the ASCII section and key are edited.
    const encoding = utf16 ? 'utf16le' : 'latin1';
    const text = data.subarray(bom.length).toString(encoding);
    const header = new RegExp('^[\\t ]*\\[' + section + '\\][\\t ]*(?:\\r?\\n|$)', 'im').exec(text);
    const start = header ? header.index + header[0].length : text.length;
    const tail = text.slice(start);
    const next = tail.search(/^[\t ]*\[/m);
    const end = next < 0 ? text.length : start + next;
    const body = text.slice(start, end);
    const entry = new RegExp('^[\\t ]*' + key + '[\\t ]*=[\\t ]*([^\\r\\n]*)', 'im').exec(body);
    const value = entry?.[1].trim().replace(/^"(.*)"$|^'(.*)'$/, '$1$2');
    return {file, text, encoding, bom, header, start, end, body, entry,
        value: value?.toLowerCase(), source: value?.toLowerCase() === 'local' ? 'Local' : 'Spotify'};
}

function saveRadioSetting(mods, section, key, value) {
    const settings = radioSettings(mods, section, key);
    assert(exists(settings.file), 'SpotifyRadio.ini is missing. Run Update / Repair first.');
    const {file, text, encoding, bom, header, start, end, body, entry} = settings;
    assert(!text.includes('\0'), 'SpotifyRadio.ini uses an unsupported character encoding.');
    const newline = /\r?\n/.exec(text)?.[0] ?? '\r\n';
    const prefix = text.slice(0, start);
    const separator = prefix && !prefix.endsWith('\n') ? newline : '';
    const setting = key + '=' + value;
    const updated = entry
        ? prefix + body.slice(0, entry.index) + setting + body.slice(entry.index + entry[0].length) + text.slice(end)
        : prefix + separator + (header ? '' : '[' + section + ']' + newline) + setting + newline + text.slice(start);
    if (text === updated) return;
    const stage = fs.mkdtempSync(path.join(mods, '.spotify-radio-source-'));
    const temporary = path.join(stage, 'SpotifyRadio.ini');
    try {
        fs.writeFileSync(temporary, Buffer.concat([bom, Buffer.from(updated, encoding)]));
        fs.renameSync(temporary, file);
    } finally {
        if (exists(temporary)) fs.unlinkSync(temporary);
        fs.rmdirSync(stage);
    }
}

function ensureJaxeModsEnabled(root) {
    const iniPath = path.join(root, 'jaxe.ini');
    if (!exists(iniPath)) return false;
    const raw = fs.readFileSync(iniPath, 'utf8');
    if (/^Mods\s*=\s*Off\s*$/mi.test(raw)) {
        const updated = raw.replace(/^Mods\s*=\s*Off\s*$/gmi, 'Mods=On');
        fs.writeFileSync(iniPath, updated, 'utf8');
        return true;
    }
    return false;
}

function resolveGameDir(root, gameArg) {
    if (gameArg && gameArg.trim()) return fs.realpathSync(gameArg.trim());
    if (process.env.JAXE_GAME_DIR && exists(path.join(process.env.JAXE_GAME_DIR, 'data.rpf'))) {
        return fs.realpathSync(process.env.JAXE_GAME_DIR);
    }
    const ini = readJaxeIni(root);
    if (ini.GameDir) {
        const configured = path.resolve(root, ini.GameDir.replace(/^"(.*)"$/, '$1'));
        assert(exists(path.join(configured, 'data.rpf')), 'The configured game folder does not contain data.rpf.');
        return fs.realpathSync(configured);
    }
    const gameDirTxt = path.join(root, 'game-dir.txt');
    if (exists(gameDirTxt)) {
        const dir = fs.readFileSync(gameDirTxt, 'utf8').trim();
        if (dir && exists(path.join(dir, 'data.rpf'))) return fs.realpathSync(dir);
    }
    for (const candidate of [root, path.dirname(root), path.join(path.dirname(root), 'game')]) {
        if (exists(path.join(candidate, 'data.rpf'))) return fs.realpathSync(candidate);
    }
    throw new Error('Could not locate GTA VI game folder (data.rpf). Pass it as the last argument or set GameDir in jaxe.ini.');
}

function prepareName(original, stage) {
    const offset = 0x7a24010;
    const packed = Buffer.alloc(1408914);
    const fd = fs.openSync(original, 'r');
    try {
        assert(fs.readSync(fd, packed, 0, packed.length, offset) === packed.length, 'Truncated localization chunk.');
    } finally { fs.closeSync(fd); }
    const text = inflateSync(packed);
    const oldName = Buffer.from('WKTT (Sabemos la verdad)\0', 'utf8');
    for (const position of [1521970, 1595087]) {
        assert(text.subarray(position, position + oldName.length).equals(oldName), 'Unexpected Spanish localization.');
        text.fill(0, position, position + oldName.length);
        text.write('Spotify Radio', position, 'utf8');
    }
    const edited = reencodeChunk(packed, text, 24);
    assert(edited.length === packed.length && inflateSync(edited).equals(text), 'Invalid localization output.');
    fs.copyFileSync(original, stage, fs.constants.COPYFILE_EXCL);
    const out = fs.openSync(stage, 'r+');
    try {
        assert(fs.writeSync(out, edited, 0, edited.length, offset) === edited.length, 'Incomplete localization write.');
    } finally { fs.closeSync(out); }
}

function checkOtherModFolders(root, mods) {
    const folders = [path.join(root, 'mods'), path.join(root, 'bin', 'mods')];
    if (process.env.LOCALAPPDATA) {
        folders.push(path.join(process.env.LOCALAPPDATA, 'jaxe', 'mods'));
        folders.push(path.join(process.env.LOCALAPPDATA, 'larp', 'mods'));
    }
    const primary = exists(mods) ? fs.realpathSync(mods).toLowerCase() : path.resolve(mods).toLowerCase();
    for (const folder of folders) {
        if (!exists(folder) || fs.realpathSync(folder).toLowerCase() === primary) continue;
        assert([legacyPlugin, plugin].every(name => !exists(path.join(folder, name))),
            'Another mods folder contains Spotify Radio. Remove that duplicate separately: ' + folder);
    }
}

function jaxeBinaryMods(root) {
    const bin = path.join(root, 'bin');
    // New Jaxe launchers manage the Kerosene loader in root/mods on every launch.
    // The host scans bin/mods as well and deduplicates ViceHook.dll by filename.
    return exists(path.join(bin, 'jaxe.exe')) ? path.join(bin, 'mods') : null;
}

function installationLayout(argument) {
    const selected = fs.realpathSync(argument);
    const baseName = path.basename(selected).toLowerCase();
    let root = selected;
    if (baseName === 'bin' && (exists(path.join(selected, 'jaxe.exe')) || exists(path.join(selected, 'larp.exe')))) {
        root = path.dirname(selected);
    } else if (baseName === 'mods') {
        const parent = path.dirname(selected);
        if (path.basename(parent).toLowerCase() === 'bin') root = path.dirname(parent);
        else root = parent;
    }
    const bin = path.join(root, 'bin');
    const locations = [root, bin].map(folder => ({
        journal: path.join(folder, 'SpotifyRadio-install.json'),
        mods: path.join(folder, 'mods'),
    }));
    const installed = locations.filter(location => exists(location.journal));
    assert(installed.length <= 1, 'Multiple Spotify Radio installation manifests found. Resolve the duplicate before continuing.');
    if (installed.length) {
        const location = installed[0];
        const manifest = JSON.parse(fs.readFileSync(location.journal, 'utf8'));
        if (manifest.modsFolder !== undefined) {
            if (manifest.modsFolder === 'mods' || manifest.modsFolder === 'bin/mods') {
                location.mods = path.join(root, manifest.modsFolder);
            } else {
                throw new Error('The installation manifest points outside the supported mods folders.');
            }
        }
        return {root, ...location};
    }
    const hasBinHost = exists(path.join(bin, 'jaxe.exe')) || exists(path.join(bin, 'larp.exe'));
    const eligible = hasBinHost ? locations : locations.slice(0, 1);
    const chosen = eligible.find(location => exists(path.join(location.mods, 'ViceHook.dll'))) ?? locations[0];
    return {root, mods: jaxeBinaryMods(root) ?? chosen.mods, journal: locations[0].journal};
}

function resourceTargets(game, manifest) {
    return resources.map(([name, original]) => {
        const gameFile = path.join(game, name);
        return {name, original, gameFile, patched: manifest?.patched?.[name],
            backup: gameFile + '.spotify-radio-original', stage: gameFile + '.spotify-radio-stage',
            held: gameFile + '.spotify-radio-remove'};
    });
}

async function resourceState(item) {
    if (!exists(item.gameFile)) return 'missing';
    const digest = await hash(item.gameFile);
    if (digest === item.original) return 'stock';
    return digest === item.patched ? 'patched' : 'unknown';
}

function requireClearResourceTransaction(item) {
    assert(!exists(item.stage) && !exists(item.held), 'An unfinished resource transaction needs recovery: ' + item.name);
}

function stageResource(item) {
    if (item.name === 'data.rpf') prepareName(item.gameFile, item.stage);
    else prepareWkttLogo(item.gameFile, path.join(packageRoot, 'assets', 'SpotifyRadio.rgb'), item.stage);
}

async function update(root, mods, journal, modsSource, gameArg) {
    assert(exists(journal), 'No managed Spotify Radio installation found. Use install for a clean installation.');
    checkOtherModFolders(root, mods);
    assert(!exists(path.join(mods, 'SpotifyAudioRouteRecovery.ini')),
        'Restore the pending Spotify audio route before updating.');
    const manifest = JSON.parse(fs.readFileSync(journal, 'utf8'));
    const game = fs.realpathSync(manifest.game);
    if (gameArg || readJaxeIni(root).GameDir) {
        assert(resolveGameDir(root, gameArg).toLowerCase() === game.toLowerCase(),
            'The launcher uses a different game folder. Uninstall from this installation before installing for the new game folder.');
    }
    const oldPlugin = manifest.mods?.[plugin] ? plugin : legacyPlugin;
    assert(manifest.mods?.[oldPlugin], 'Installation manifest does not identify Spotify Radio.');
    const destinationMods = jaxeBinaryMods(root) ?? mods;
    const migrating = path.resolve(destinationMods).toLowerCase() !== path.resolve(mods).toLowerCase();
    const oldMusic = path.join(mods, 'User Music');
    const newMusic = path.join(destinationMods, 'User Music');
    const migrateMusic = migrating && exists(oldMusic);
    const emptyMusicDestination = migrateMusic && exists(newMusic) &&
        fs.lstatSync(newMusic).isDirectory() && fs.readdirSync(newMusic).length === 0;
    assert(!migrateMusic || !exists(newMusic) || emptyMusicDestination,
        'Both mods folders contain User Music. Merge your music and playlist before repairing.');
    const alternatePlugin = oldPlugin === plugin ? legacyPlugin : plugin;
    const settings = 'SpotifyRadio.ini';
    const installedSettings = path.join(mods, settings);
    const targetSettings = path.join(destinationMods, settings);
    const outgoing = [oldPlugin, alternatePlugin, ...helpers, ...(migrating ? [settings] : [])]
        .filter(name => exists(path.join(mods, name)));
    const newManifest = {
        ...manifest,
        version,
        patched: {...manifest.patched},
        modsFolder: path.relative(root, destinationMods).split(path.sep).join('/'),
        mods: {...manifest.mods},
    };
    delete newManifest.mods[legacyPlugin];
    const incoming = [plugin, ...helpers];
    const loader = await bundledViceHook(destinationMods, modsSource);
    for (const name of incoming) newManifest.mods[name] = await hash(path.join(modsSource, name));
    if (migrating && exists(installedSettings)) {
        assert(!exists(targetSettings), 'Another SpotifyRadio.ini exists in the destination folder: ' + targetSettings);
    }
    if (!exists(targetSettings)) incoming.push(settings);
    const settingsSource = exists(installedSettings) ? installedSettings : path.join(modsSource, settings);
    newManifest.mods[settings] = await hash(incoming.includes(settings) ? settingsSource : targetSettings);
    requireStopped();
    console.log('@stage:files');
    fs.mkdirSync(destinationMods, {recursive: true});

    const staging = fs.mkdtempSync(path.join(root, '.spotify-radio-update-'));
    const moved = [];
    const repair = [];
    const stages = [];
    let cleanupAllowed = true;
    try {
        console.log('@stage:resources');
        for (const item of resourceTargets(game, manifest)) {
            requireClearResourceTransaction(item);
            const state = await resourceState(item);
            assert(state === 'stock' || state === 'patched', 'Unsupported or modified game resource: ' + item.name);
            if (state === 'patched' || exists(item.backup)) {
                assert(exists(item.backup) && await hash(item.backup) === item.original,
                    'Original backup is missing or invalid: ' + item.name);
            }
            if (state === 'stock') repair.push(item);
        }
        for (const item of repair) {
            stages.push(item.stage);
            stageResource(item);
            newManifest.patched[item.name] = await hash(item.stage);
        }
        console.log('@stage:files');
        for (const name of incoming) {
            fs.copyFileSync(name === settings ? settingsSource : path.join(modsSource, name), path.join(staging, name));
        }
        if (loader) fs.copyFileSync(loader, path.join(staging, viceHook));
        fs.writeFileSync(path.join(staging, 'next.json'), JSON.stringify(newManifest, null, 2), {flag: 'wx'});
        requireStopped();
        for (const item of repair) {
            move(item.gameFile, exists(item.backup) ? item.held : item.backup, moved);
            move(item.stage, item.gameFile, moved);
        }
        if (emptyMusicDestination) move(newMusic, path.join(staging, 'empty-music'), moved);
        if (migrateMusic) move(oldMusic, newMusic, moved);
        for (const name of outgoing) move(path.join(mods, name), path.join(staging, name + '.old'), moved);
        for (const name of incoming) move(path.join(staging, name), path.join(destinationMods, name), moved);
        if (loader && !exists(path.join(destinationMods, viceHook))) {
            move(path.join(staging, viceHook), path.join(destinationMods, viceHook), moved);
        }
        move(journal, path.join(staging, 'previous.json'), moved);
        move(path.join(staging, 'next.json'), journal, moved);
        ensureJaxeModsEnabled(root);
    } catch (error) {
        cleanupAllowed = false;
        rollback(moved);
        cleanupAllowed = true;
        throw error;
    } finally {
        if (cleanupAllowed) {
            for (const stage of stages) if (exists(stage)) fs.unlinkSync(stage);
            for (const item of repair) if (exists(item.held)) fs.unlinkSync(item.held);
            if (exists(path.join(staging, 'empty-music'))) fs.rmdirSync(path.join(staging, 'empty-music'));
            for (const name of [...incoming, ...outgoing.map(name => name + '.old'), viceHook, 'next.json', 'previous.json']) {
                const file = path.join(staging, name);
                if (exists(file)) fs.unlinkSync(file);
            }
            fs.rmdirSync(staging);
        }
    }
    console.log('Updated Spotify Radio and preserved your settings and music.');
}

async function main() {
    const args = process.argv.slice(2);
    const [action, hostArg = '.', gameArg] = args;
    if (!action || ['--help', '-h', '/?'].includes(action)) {
        console.log([
            'Spotify Radio for Jaxe ' + version,
            'Usage: SpotifyRadio.cmd <command> "<Jaxe folder>" ["<game folder>"]',
            '  install, update, uninstall       Manage the mod (close Jaxe first)',
            '  status, diagnose                 Show paths or shareable diagnostics',
            '  source-local, source-spotify     Choose the radio source',
            '  output-direct, output-auto       Choose Spotify output behavior',
            '  shuffle-on, shuffle-off          Shuffle tracks when there is no playlist',
            '  scan-audio, audio, verify-audio   Inspect, confirm or preview spatial audio',
            '  --version                        Print the package version',
        ].join('\n'));
        return;
    }
    if (action === '--version') { console.log(version); return; }
    assert(args.length <= 3, 'Too many arguments. Run SpotifyRadio.cmd --help.');
    assert(['install', 'update', 'audio', 'verify-audio', 'scan-audio', 'uninstall', 'status', 'diagnose',
        'source-local', 'source-spotify', 'output-direct', 'output-auto', 'shuffle-on', 'shuffle-off'].includes(action),
        'Unknown command. Run SpotifyRadio.cmd --help.');
    const {root, mods, journal} = installationLayout(hostArg);
    assert(['jaxe.exe', 'bin/jaxe.exe', 'larp.exe', 'bin/larp.exe'].some(name => exists(path.join(root, name))),
        'Select the Jaxe root containing jaxe.exe or bin\\jaxe.exe.');

    if (action === 'status') {
        const installed = exists(journal);
        let game = '';
        if (installed) {
            game = JSON.parse(fs.readFileSync(journal, 'utf8')).game ?? '';
        } else {
            try { game = resolveGameDir(root, gameArg); } catch { game = ''; }
        }
        const ini = readJaxeIni(root);
        console.log(JSON.stringify({
            version,
            root,
            mods,
            game,
            installed,
            source: installed ? radioSettings(mods).source : 'Spotify',
            viceHook: exists(path.join(mods, 'ViceHook.dll')),
            isJaxe: exists(path.join(root, 'bin', 'jaxe.exe')) || exists(path.join(root, 'jaxe.exe')),
            modsEnabled: !modsDisabled(ini),
            filesPresent: files.every(name => exists(path.join(mods, name))),
            spotifyOutput: radioSettings(mods, 'AudioRouting', 'Playback').value === 'direct' ? 'Direct' : 'Auto',
            shuffle: radioSettings(mods, 'Radio', 'Shuffle').value === '1',
        }));
        return;
    }

    if (action === 'diagnose') {
        const { collectDiagnostics } = await import('./audio-setup.mjs');
        const report = collectDiagnostics(packageRoot, root, mods, journal);
        const manifest = exists(journal) ? JSON.parse(fs.readFileSync(journal, 'utf8')) : null;
        let game = manifest?.game;
        try { game = resolveGameDir(root, gameArg); } catch {}
        const ini = readJaxeIni(root);
        const versionFile = path.join(root, 'version.txt');
        const launcher = exists(versionFile) ? fs.readFileSync(versionFile, 'utf8').trim() : '';
        report.setup = version;
        report.installation = {
            jaxe: /^\d{4}\.\d{2}\.\d{2}\.\d+$/.test(launcher) ? launcher : null,
            console: ['series x', 'series s', 'profile'].includes(ini.Console?.toLowerCase()) ? ini.Console.toLowerCase() : null,
            modsDisabled: modsDisabled(ini),
            pluginPresent: exists(path.join(mods, plugin)) || exists(path.join(mods, legacyPlugin)),
            helpersPresent: helpers.every(name => exists(path.join(mods, name))),
            selectedSource: radioSettings(mods).source,
            spotifyOutput: radioSettings(mods, 'AudioRouting', 'Playback').value === 'direct' ? 'Direct' : 'Auto',
            routeRecoveryPending: exists(path.join(mods, 'SpotifyAudioRouteRecovery.ini')),
            gameFolderChanged: !!(manifest && game && path.resolve(manifest.game).toLowerCase() !== game.toLowerCase()),
            resources: game ? await Promise.all(resourceTargets(game, manifest).map(async item =>
                ({name: item.name, state: await resourceState(item).catch(() => 'unreadable')}))) : null,
        };
        console.log(JSON.stringify(report, null, 2));
        return;
    }

    if (action === 'scan-audio') {
        const { runAudioCheck } = await import('./audio-setup.mjs');
        const probe = runAudioCheck(packageRoot, mods, '--inventory');
        if (probe.stdout) console.log(probe.stdout.trim());
        assert(probe.status === 0, probe.error?.message ?? 'Could not inspect Windows audio.');
        return;
    }

    requireStopped();
    const lock = path.join(root, '.spotify-radio-setup-lock');
    try { fs.mkdirSync(lock); } catch (error) {
        if (error.code !== 'EEXIST') throw error;
        throw new Error('Another Spotify Radio setup operation is active. Close setup before retrying.');
    }
    try {
        const current = installationLayout(root);
        if (['install', 'update', 'uninstall'].includes(action)) {
            const game = exists(current.journal) ? fs.realpathSync(JSON.parse(fs.readFileSync(current.journal, 'utf8')).game)
                : resolveGameDir(root, gameArg);
            const resourceLock = path.join(game, '.spotify-radio-resource-lock');
            try { fs.mkdirSync(resourceLock); } catch (error) {
                if (error.code !== 'EEXIST') throw error;
                throw new Error('Another Spotify Radio setup operation is using this game folder.');
            }
            try {
                await change(action, root, current.mods, current.journal, gameArg, game);
            } finally {
                fs.rmdirSync(resourceLock);
            }
        } else {
            await change(action, root, current.mods, current.journal, gameArg);
        }
    } finally {
        fs.rmdirSync(lock);
    }
}

function modsDisabled(ini) {
    return ini.Mods?.toLowerCase() === 'off' || /(?:^|;)\s*JAXE_NO_MODS=1\s*(?:;|$)/i.test(ini.Extra ?? '');
}

async function change(action, root, mods, journal, gameArg, game) {
    console.log('@stage:checks');

    const option = {
        'source-local': ['Radio', 'Source', 'Local'],
        'source-spotify': ['Radio', 'Source', 'Spotify'],
        'output-direct': ['AudioRouting', 'Playback', 'Direct'],
        'output-auto': ['AudioRouting', 'Playback', 'Auto'],
        'shuffle-on': ['Radio', 'Shuffle', '1'],
        'shuffle-off': ['Radio', 'Shuffle', '0'],
    }[action];
    if (option) {
        assert(exists(journal), 'Install Spotify Radio first.');
        saveRadioSetting(mods, ...option);
        console.log(option[1] + ' = ' + option[2] + '. Restart Jaxe to apply.');
        return;
    }

    if (action === 'update') {
        const modsSource = resolveModsSource();
        return update(root, mods, journal, modsSource, gameArg);
    }

    if (action === 'audio' || action === 'verify-audio') {
        assert(exists(journal), 'Install Spotify Radio first.');
        assert(!exists(path.join(mods, 'SpotifyAudioRouteRecovery.ini')),
            'Restore the pending Spotify route before choosing another one.');
        console.log('@stage:audio');
        const audioCheckExe = path.join(packageRoot, 'audio-check.exe');
        if (exists(audioCheckExe)) {
            const { runAudioCheck } = await import('./audio-setup.mjs');
            const result = runAudioCheck(packageRoot, mods, action === 'verify-audio' ? '--preview' : '--confirm');
            if (result.stdout) console.log(result.stdout.trim());
            assert(result.status === 0, result.error?.message ?? 'The Spotify audio check did not pass.');
        } else {
            const helper = path.join(mods, 'SpotifySpatialAudio.exe');
            const result = spawnSync(helper, ['--confirm-silent-route'], {windowsHide: true});
            const log = path.join(mods, 'SpotifySpatialAudio.log');
            if (exists(log)) console.log(fs.readFileSync(log, 'utf8').trim());
            assert(result.status === 0, result.error?.message ?? 'Could not confirm the Spotify output. See README.txt.');
        }
        return;
    }

    if (action === 'uninstall') {
        assert(exists(journal), 'Installation manifest missing.');
        assert(!exists(path.join(mods, 'SpotifyAudioRouteRecovery.ini')),
            'Spotify route restoration is pending. Start Spotify and allow the mod to recover its saved route first.');
        const manifest = JSON.parse(fs.readFileSync(journal, 'utf8'));
        const installedPlugin = manifest.mods?.[plugin] ? plugin : legacyPlugin;
        assert(manifest.mods?.[installedPlugin], 'Installation manifest does not identify Spotify Radio.');
        const installedFiles = [installedPlugin, ...helpers, 'SpotifyRadio.ini'];
        const targets = resourceTargets(game, manifest);
        const restore = [];
        for (const item of targets) {
            requireClearResourceTransaction(item);
            const state = await resourceState(item);
            assert(state === 'stock' || state === 'patched', 'Unsupported or modified game resource: ' + item.name);
            if (state === 'patched') {
                assert(exists(item.backup) && await hash(item.backup) === item.original,
                    'Original backup is missing or invalid: ' + item.name);
                restore.push(item);
            }
        }
        requireStopped();
        console.log('@stage:restore');
        const held = fs.mkdtempSync(path.join(root, '.spotify-radio-remove-'));
        const moved = [];
        try {
            for (const item of restore) {
                move(item.gameFile, item.held, moved);
                move(item.backup, item.gameFile, moved);
                assert(await hash(item.gameFile) === item.original, 'Restored resource failed verification.');
            }
            for (const name of [...installedFiles, ...logs]) {
                const source = path.join(mods, name);
                if (exists(source)) move(source, path.join(held, name), moved);
            }
            move(journal, path.join(held, 'install.json'), moved);
        } catch (error) {
            rollback(moved);
            throw error;
        }
        for (const item of restore) fs.unlinkSync(item.held);
        for (const item of targets) {
            if (exists(item.backup) && await hash(item.backup) === item.original) fs.unlinkSync(item.backup);
        }
        for (const name of fs.readdirSync(held)) fs.unlinkSync(path.join(held, name));
        fs.rmdirSync(held);
        console.log('Uninstalled. Both original game resources were restored and verified.');
        return;
    }

    // Fresh install
    assert(!exists(journal), 'Spotify Radio is already installed here. Use update instead.');
    checkOtherModFolders(root, mods);
    const modsSource = resolveModsSource();
    const loader = await bundledViceHook(mods, modsSource);
    const targets = resourceTargets(game);
    for (const item of targets) {
        requireClearResourceTransaction(item);
        assert(await resourceState(item) === 'stock', 'Unsupported or modified game resource: ' + item.name);
        assert(!exists(item.backup), 'An existing Spotify Radio backup needs recovery: ' + item.name);
    }
    for (const name of [legacyPlugin, plugin, ...helpers, 'SpotifyAudioRouteRecovery.ini']) {
        assert(!exists(path.join(mods, name)), 'Unmanaged Spotify Radio file found: ' + name);
    }
    const manifest = {version, game, modsFolder: path.relative(root, mods).split(path.sep).join('/'), patched: {}, mods: {}};
    const moved = [], installed = [];
    try {
        console.log('@stage:resources');
        for (const item of targets) stageResource(item);
        for (const item of targets) {
            manifest.patched[item.name] = await hash(item.gameFile + '.spotify-radio-stage');
        }
        for (const name of files) manifest.mods[name] = await hash(path.join(modsSource, name));
        requireStopped();
        fs.mkdirSync(mods, {recursive: true});
        for (const item of targets) {
            move(item.gameFile, item.backup, moved);
            move(item.stage, item.gameFile, moved);
        }
        for (const name of files) {
            const destination = path.join(mods, name);
            if (name === 'SpotifyRadio.ini' && exists(destination)) continue;
            fs.copyFileSync(path.join(modsSource, name), destination, fs.constants.COPYFILE_EXCL);
            installed.push(destination);
        }
        const loaderPath = path.join(mods, viceHook);
        if (loader && !exists(loaderPath)) {
            fs.copyFileSync(loader, loaderPath, fs.constants.COPYFILE_EXCL);
            installed.push(loaderPath);
        }
        ensureJaxeModsEnabled(root);
        fs.writeFileSync(journal, JSON.stringify(manifest, null, 2), {flag: 'wx'});
    } catch (error) {
        for (const filename of installed) { if (exists(filename)) fs.unlinkSync(filename); }
        rollback(moved);
        throw error;
    } finally {
        for (const item of targets) {
            const stage = item.gameFile + '.spotify-radio-stage';
            if (exists(stage)) fs.unlinkSync(stage);
        }
    }
    console.log('Installed. Open Jaxe and tune to Spotify Radio.');
}

function move(from, to, transaction) {
    assert(!exists(to), 'Destination exists: ' + to);
    fs.renameSync(from, to);
    transaction.push([from, to]);
}

function rollback(transaction) {
    for (const [from, to] of transaction.reverse()) {
        if (exists(to) && !exists(from)) fs.renameSync(to, from);
    }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });

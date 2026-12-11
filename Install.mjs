import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { inflateSync } from 'node:zlib';
import { prepareWkttLogo } from './tools/prepare-wktt-logo.mjs';
import { reencodeChunk } from './tools/reencode-chunk.mjs';

const packageRoot = path.dirname(fileURLToPath(import.meta.url));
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

function radioSettings(mods) {
    const file = path.join(mods, 'SpotifyRadio.ini');
    const data = exists(file) ? fs.readFileSync(file) : Buffer.alloc(0);
    const utf16 = data[0] === 0xff && data[1] === 0xfe;
    const utf8Bom = data[0] === 0xef && data[1] === 0xbb && data[2] === 0xbf;
    const bom = data.subarray(0, utf16 ? 2 : utf8Bom ? 3 : 0);
    // Preserve ANSI and UTF-8 bytes verbatim. Only the ASCII section and key are edited.
    const encoding = utf16 ? 'utf16le' : 'latin1';
    const text = data.subarray(bom.length).toString(encoding);
    const header = /^[\t ]*\[Radio\][\t ]*(?:\r?\n|$)/im.exec(text);
    const start = header ? header.index + header[0].length : text.length;
    const tail = text.slice(start);
    const next = tail.search(/^[\t ]*\[/m);
    const end = next < 0 ? text.length : start + next;
    const body = text.slice(start, end);
    const entry = /^[\t ]*Source[\t ]*=[\t ]*([^\r\n]*)/im.exec(body);
    const value = entry?.[1].trim().replace(/^"(.*)"$|^'(.*)'$/, '$1$2');
    return {file, text, encoding, bom, header, start, end, body, entry,
        source: value?.toLowerCase() === 'local' ? 'Local' : 'Spotify'};
}

function saveRadioSource(mods, source) {
    const settings = radioSettings(mods);
    assert(exists(settings.file), 'SpotifyRadio.ini is missing. Run Update / Repair first.');
    const {file, text, encoding, bom, header, start, end, body, entry} = settings;
    assert(!text.includes('\0'), 'SpotifyRadio.ini uses an unsupported character encoding.');
    const newline = /\r?\n/.exec(text)?.[0] ?? '\r\n';
    const prefix = text.slice(0, start);
    const separator = prefix && !prefix.endsWith('\n') ? newline : '';
    const setting = 'Source=' + source;
    const updated = entry
        ? prefix + body.slice(0, entry.index) + setting + body.slice(entry.index + entry[0].length) + text.slice(end)
        : prefix + separator + (header ? '' : '[Radio]' + newline) + setting + newline + text.slice(start);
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
    if (ini.GameDir && exists(path.join(ini.GameDir, 'data.rpf'))) {
        return fs.realpathSync(ini.GameDir);
    }
    const gameDirTxt = path.join(root, 'game-dir.txt');
    if (exists(gameDirTxt)) {
        const dir = fs.readFileSync(gameDirTxt, 'utf8').trim();
        if (dir && exists(path.join(dir, 'data.rpf'))) return fs.realpathSync(dir);
    }
    const siblingGame = path.join(path.dirname(root), 'game');
    if (exists(path.join(siblingGame, 'data.rpf'))) {
        return fs.realpathSync(siblingGame);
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
                location.mods = path.resolve(root, manifest.modsFolder);
            }
        }
        return {root, ...location};
    }
    const hasBinHost = exists(path.join(bin, 'jaxe.exe')) || exists(path.join(bin, 'larp.exe'));
    const eligible = hasBinHost ? locations : locations.slice(0, 1);
    const chosen = eligible.find(location => exists(path.join(location.mods, 'ViceHook.dll'))) ?? locations[0];
    return {root, mods: jaxeBinaryMods(root) ?? chosen.mods, journal: locations[0].journal};
}

async function update(root, mods, journal, modsSource) {
    assert(exists(journal), 'No managed Spotify Radio installation found. Use install for a clean installation.');
    checkOtherModFolders(root, mods);
    assert(!exists(path.join(mods, 'SpotifyAudioRouteRecovery.ini')),
        'Restore the pending Spotify audio route before updating.');
    const manifest = JSON.parse(fs.readFileSync(journal, 'utf8'));
    const oldPlugin = manifest.mods?.[plugin] ? plugin : legacyPlugin;
    assert(manifest.mods?.[oldPlugin], 'Installation manifest does not identify Spotify Radio.');
    const destinationMods = jaxeBinaryMods(root) ?? mods;
    const migrating = path.resolve(destinationMods).toLowerCase() !== path.resolve(mods).toLowerCase();
    const alternatePlugin = oldPlugin === plugin ? legacyPlugin : plugin;
    const settings = 'SpotifyRadio.ini';
    const installedSettings = path.join(mods, settings);
    const targetSettings = path.join(destinationMods, settings);
    const outgoing = [oldPlugin, alternatePlugin, ...helpers, ...(migrating ? [settings] : [])]
        .filter(name => exists(path.join(mods, name)));
    const newManifest = {
        ...manifest,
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
    let cleanupAllowed = true;
    try {
        for (const name of incoming) {
            fs.copyFileSync(name === settings ? settingsSource : path.join(modsSource, name), path.join(staging, name));
        }
        if (loader) fs.copyFileSync(loader, path.join(staging, viceHook));
        fs.writeFileSync(path.join(staging, 'next.json'), JSON.stringify(newManifest, null, 2), {flag: 'wx'});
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
            for (const name of [...incoming, ...outgoing.map(name => name + '.old'), viceHook, 'next.json', 'previous.json']) {
                const file = path.join(staging, name);
                if (exists(file)) fs.unlinkSync(file);
            }
            fs.rmdirSync(staging);
        }
    }
    console.log('Updated Spotify Radio and preserved your settings.');
}

async function main() {
    const [action, hostArg = '.', gameArg] = process.argv.slice(2);
    assert(['install', 'update', 'audio', 'verify-audio', 'scan-audio', 'uninstall', 'status', 'diagnose',
        'source-local', 'source-spotify'].includes(action),
        'Usage: node Install.mjs install|update|audio|uninstall|status|source-local|source-spotify <Jaxe/LARP folder> [game folder]');
    const {root, mods, journal} = installationLayout(hostArg);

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
            root,
            mods,
            game,
            installed,
            source: installed ? radioSettings(mods).source : 'Spotify',
            viceHook: exists(path.join(mods, 'ViceHook.dll')),
            isJaxe: exists(path.join(root, 'bin', 'jaxe.exe')) || exists(path.join(root, 'jaxe.exe')),
            modsEnabled: ini.Mods !== 'Off',
        }));
        return;
    }

    if (action === 'diagnose') {
        const { collectDiagnostics } = await import('./audio-setup.mjs');
        console.log(JSON.stringify(collectDiagnostics(packageRoot, root, mods, journal), null, 2));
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
    console.log('@stage:checks');

    if (action === 'source-local' || action === 'source-spotify') {
        assert(exists(journal), 'Install Spotify Radio first.');
        saveRadioSource(mods, action === 'source-local' ? 'Local' : 'Spotify');
        return;
    }

    if (action === 'update') {
        const modsSource = resolveModsSource();
        return update(root, mods, journal, modsSource);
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
        const game = fs.realpathSync(manifest.game);
        const targets = resources.map(([name, original]) => ({
            gameFile: path.join(game, name), name, original, patched: manifest.patched[name],
        }));
        for (const item of targets) {
            assert(await hash(item.gameFile + '.spotify-radio-original') === item.original, 'Original backup is invalid: ' + item.name);
            assert(!exists(item.gameFile + '.spotify-radio-remove'), 'A previous uninstall transaction needs recovery.');
        }
        requireStopped();
        console.log('@stage:restore');
        const held = fs.mkdtempSync(path.join(root, '.spotify-radio-remove-'));
        const moved = [];
        try {
            for (const item of targets) {
                move(item.gameFile, item.gameFile + '.spotify-radio-remove', moved);
                move(item.gameFile + '.spotify-radio-original', item.gameFile, moved);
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
        for (const item of targets) fs.unlinkSync(item.gameFile + '.spotify-radio-remove');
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
    const game = resolveGameDir(root, gameArg);
    const targets = resources.map(([name, original]) => ({gameFile: path.join(game, name), name, original}));
    for (const item of targets) {
        const currentHash = await hash(item.gameFile);
        const backupExists = exists(item.gameFile + '.spotify-radio-original');
        if (currentHash !== item.original) {
            assert(backupExists && await hash(item.gameFile + '.spotify-radio-original') === item.original,
                'Unsupported or modified game resource: ' + item.name);
        }
        assert(!exists(item.gameFile + '.spotify-radio-stage'), 'A previous Spotify Radio resource transaction exists.');
    }
    for (const name of [legacyPlugin, ...files, ...logs, 'SpotifyAudioRouteRecovery.ini']) {
        const existing = path.join(mods, name);
        if (exists(existing)) {
            if (name === 'SpotifyRadio.ini') continue; // preserve user INI if reinstalling
            fs.unlinkSync(existing);
        }
    }
    const manifest = {game, modsFolder: path.relative(root, mods).split(path.sep).join('/'), patched: {}, mods: {}};
    const moved = [], installed = [];
    try {
        console.log('@stage:resources');
        const source0 = exists(targets[0].gameFile + '.spotify-radio-original') ? targets[0].gameFile + '.spotify-radio-original' : targets[0].gameFile;
        const source1 = exists(targets[1].gameFile + '.spotify-radio-original') ? targets[1].gameFile + '.spotify-radio-original' : targets[1].gameFile;
        prepareName(source0, targets[0].gameFile + '.spotify-radio-stage');
        prepareWkttLogo(source1, path.join(packageRoot, 'assets', 'SpotifyRadio.rgb'),
            targets[1].gameFile + '.spotify-radio-stage');
        for (const item of targets) {
            manifest.patched[item.name] = await hash(item.gameFile + '.spotify-radio-stage');
        }
        for (const name of files) manifest.mods[name] = await hash(path.join(modsSource, name));
        requireStopped();
        fs.mkdirSync(mods, {recursive: true});
        for (const item of targets) {
            if (!exists(item.gameFile + '.spotify-radio-original')) {
                move(item.gameFile, item.gameFile + '.spotify-radio-original', moved);
            } else {
                fs.unlinkSync(item.gameFile);
            }
            move(item.gameFile + '.spotify-radio-stage', item.gameFile, moved);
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

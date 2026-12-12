#pragma once
#include <mfapi.h>
#include <mfidl.h>
#include <mfreadwrite.h>
#include <xaudio2.h>
#include <wrl/client.h>
#include <array>
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <memory>
#include <random>
#include <sstream>
#include <vector>
#include "../radio-trial/DesktopBridgeLayout.h"
#include "SpatialBridge.h"
#include "SpatialProcessor.h"

#pragma comment(lib, "mfuuid.lib")

namespace local_music {
namespace fs = std::filesystem;
using Microsoft::WRL::ComPtr;

constexpr DWORD audioStream = static_cast<DWORD>(MF_SOURCE_READER_FIRST_AUDIO_STREAM);
constexpr WAVEFORMATEX pcmFormat{WAVE_FORMAT_PCM, 2, 44100, 176400, 4, 16, 0};
constexpr size_t chunkSamples = 441 * 2;

template <typename Function>
Function loadFunction(HMODULE module, const char* name) {
    const FARPROC address = module ? GetProcAddress(module, name) : nullptr;
    Function function{};
    static_assert(sizeof(function) == sizeof(address));
    std::memcpy(&function, &address, sizeof(function));
    return function;
}

class MediaFoundation {
public:
    ~MediaFoundation() {
        if (started) shutdown();
        if (readerModule) FreeLibrary(readerModule);
        if (platform) FreeLibrary(platform);
    }

    bool start() {
        // Spotify mode does not import these optional Windows components.
        platform = LoadLibraryExW(L"mfplat.dll", nullptr, LOAD_LIBRARY_SEARCH_SYSTEM32);
        readerModule = LoadLibraryExW(L"mfreadwrite.dll", nullptr, LOAD_LIBRARY_SEARCH_SYSTEM32);
        const auto startup = loadFunction<decltype(&MFStartup)>(platform, "MFStartup");
        shutdown = loadFunction<decltype(&MFShutdown)>(platform, "MFShutdown");
        createFile = loadFunction<decltype(&MFCreateFile)>(platform, "MFCreateFile");
        createType = loadFunction<decltype(&MFCreateMediaType)>(platform, "MFCreateMediaType");
        createReader = loadFunction<decltype(&MFCreateSourceReaderFromByteStream)>(
            readerModule, "MFCreateSourceReaderFromByteStream");
        started = startup && shutdown && createFile && createType && createReader &&
                  SUCCEEDED(startup(MF_VERSION, MFSTARTUP_LITE));
        return started;
    }

    ComPtr<IMFSourceReader> open(const fs::path& file) const {
        ComPtr<IMFByteStream> stream;
        ComPtr<IMFSourceReader> reader;
        ComPtr<IMFMediaType> requested;
        if (FAILED(createFile(MF_ACCESSMODE_READ, MF_OPENMODE_FAIL_IF_NOT_EXIST, MF_FILEFLAGS_NONE,
                              file.c_str(), &stream)) ||
            FAILED(createReader(stream.Get(), nullptr, &reader)) ||
            FAILED(reader->SetStreamSelection(static_cast<DWORD>(MF_SOURCE_READER_ALL_STREAMS), FALSE)) ||
            FAILED(reader->SetStreamSelection(audioStream, TRUE)) ||
            FAILED(createType(&requested)) ||
            FAILED(requested->SetGUID(MF_MT_MAJOR_TYPE, MFMediaType_Audio)) ||
            FAILED(requested->SetGUID(MF_MT_SUBTYPE, MFAudioFormat_PCM)) ||
            FAILED(requested->SetUINT32(MF_MT_AUDIO_NUM_CHANNELS, pcmFormat.nChannels)) ||
            FAILED(requested->SetUINT32(MF_MT_AUDIO_SAMPLES_PER_SECOND, pcmFormat.nSamplesPerSec)) ||
            FAILED(requested->SetUINT32(MF_MT_AUDIO_BITS_PER_SAMPLE, pcmFormat.wBitsPerSample)) ||
            FAILED(reader->SetCurrentMediaType(audioStream, nullptr, requested.Get())) ||
            !isPcm(*reader.Get())) return {};
        return reader;
    }

    static bool isPcm(IMFSourceReader& reader) {
        ComPtr<IMFMediaType> actual;
        GUID subtype{};
        UINT32 channels = 0, rate = 0, bits = 0, alignment = 0;
        return SUCCEEDED(reader.GetCurrentMediaType(audioStream, &actual)) &&
               SUCCEEDED(actual->GetGUID(MF_MT_SUBTYPE, &subtype)) && subtype == MFAudioFormat_PCM &&
               SUCCEEDED(actual->GetUINT32(MF_MT_AUDIO_NUM_CHANNELS, &channels)) && channels == pcmFormat.nChannels &&
               SUCCEEDED(actual->GetUINT32(MF_MT_AUDIO_SAMPLES_PER_SECOND, &rate)) && rate == pcmFormat.nSamplesPerSec &&
               SUCCEEDED(actual->GetUINT32(MF_MT_AUDIO_BITS_PER_SAMPLE, &bits)) && bits == pcmFormat.wBitsPerSample &&
               SUCCEEDED(actual->GetUINT32(MF_MT_AUDIO_BLOCK_ALIGNMENT, &alignment)) && alignment == pcmFormat.nBlockAlign;
    }

private:
    HMODULE platform = nullptr, readerModule = nullptr;
    decltype(&MFShutdown) shutdown = nullptr;
    decltype(&MFCreateFile) createFile = nullptr;
    decltype(&MFCreateMediaType) createType = nullptr;
    decltype(&MFCreateSourceReaderFromByteStream) createReader = nullptr;
    bool started = false;
};

std::vector<fs::path> scanFolder(const fs::path& folder) {
    std::vector<fs::path> tracks;
    std::error_code error;
    fs::create_directory(folder, error);
    for (fs::directory_iterator entry(folder, error), end; !error && entry != end; entry.increment(error)) {
        std::error_code fileError;
        if (!fs::is_regular_file(entry->symlink_status(fileError)) || fileError) continue;
        const auto extension = entry->path().extension();
        if (!_wcsicmp(extension.c_str(), L".mp3") || !_wcsicmp(extension.c_str(), L".wav") ||
            !_wcsicmp(extension.c_str(), L".m4a") || !_wcsicmp(extension.c_str(), L".flac"))
            tracks.push_back(entry->path());
    }
    std::sort(tracks.begin(), tracks.end());
    return tracks;
}

std::vector<fs::path> readPlaylist(const fs::path& folder, const std::vector<fs::path>& library) {
    std::ifstream file(folder / L"playlist.m3u8", std::ios::binary);
    if (!file) return {};
    constexpr size_t maxPlaylistBytes = 1024 * 1024;
    std::string bytes(maxPlaylistBytes + 1, '\0');
    file.read(bytes.data(), static_cast<std::streamsize>(bytes.size()));
    if (file.bad() || file.gcount() > maxPlaylistBytes) return {};
    bytes.resize(static_cast<size_t>(file.gcount()));
    if (bytes.compare(0, 3, "\xef\xbb\xbf") == 0) bytes.erase(0, 3);

    const auto byFilename = [](const fs::path& left, const fs::path& right) {
        return CompareStringOrdinal(left.c_str(), -1, right.c_str(), -1, TRUE) == CSTR_LESS_THAN;
    };
    auto sorted = library;
    std::sort(sorted.begin(), sorted.end(), byFilename);
    std::vector<fs::path> tracks;
    std::istringstream lines(std::move(bytes));
    for (std::string line; std::getline(lines, line);) {
        const auto start = line.find_first_not_of(" \t\r");
        if (start == std::string::npos || line[start] == '#') continue;
        const auto end = line.find_last_not_of(" \t\r");
        const auto entry = line.substr(start, end - start + 1);
        if (entry.find_first_of("\\/:") != std::string::npos || entry.find('\0') != std::string::npos) continue;
        const auto length = MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, entry.data(),
                                               static_cast<int>(entry.size()), nullptr, 0);
        if (length <= 0) continue;
        std::wstring filename(length, L'\0');
        if (!MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, entry.data(),
                                 static_cast<int>(entry.size()), filename.data(), length)) continue;
        const auto path = folder / filename;
        const auto match = std::lower_bound(sorted.begin(), sorted.end(), path, byFilename);
        if (match != sorted.end() && !byFilename(path, *match)) tracks.push_back(*match);
    }
    return tracks;
}

class Track {
public:
    bool open(const MediaFoundation& media, const fs::path& path) {
        reader = media.open(path);
        position = 0;
        samples.clear();
        ended = false;
        return static_cast<bool>(reader);
    }

    bool next() {
        for (unsigned attempt = 0; !ended && attempt < 64; ++attempt) {
            DWORD flags = 0;
            ComPtr<IMFSample> sample;
            if (FAILED(reader->ReadSample(audioStream, 0, nullptr, &flags, nullptr, &sample)) ||
                (flags & MF_SOURCE_READERF_ERROR) ||
                ((flags & MF_SOURCE_READERF_CURRENTMEDIATYPECHANGED) && !MediaFoundation::isPcm(*reader.Get())))
                return false;
            ended = (flags & MF_SOURCE_READERF_ENDOFSTREAM) != 0;
            if (!sample) continue;

            ComPtr<IMFMediaBuffer> buffer;
            BYTE* bytes = nullptr;
            DWORD length = 0;
            if (FAILED(sample->ConvertToContiguousBuffer(&buffer)) ||
                FAILED(buffer->GetCurrentLength(&length))) return false;
            if (!length) continue;
            constexpr DWORD maxSampleBytes = pcmFormat.nAvgBytesPerSec * 10;
            if (length % pcmFormat.nBlockAlign || length > maxSampleBytes) return false;
            samples.resize(length / sizeof(short));
            DWORD actual = 0;
            if (FAILED(buffer->Lock(&bytes, nullptr, &actual))) return false;
            const bool valid = bytes && length == actual;
            if (valid) std::memcpy(samples.data(), bytes, length);
            buffer->Unlock();
            position = 0;
            return valid;
        }
        return false;
    }

    ComPtr<IMFSourceReader> reader;
    std::vector<short> samples;
    size_t position = 0;
private:
    bool ended = false;
};

void publishTitle(DWORD pid, std::wstring title) {
    wchar_t name[70]{};
    swprintf_s(name, L"Local\\LarpSpotifyRadio-%lu", pid);
    const HANDLE mapping = OpenFileMappingW(FILE_MAP_WRITE, FALSE, name);
    if (!mapping) return;
    auto* bridge = static_cast<DesktopBridge*>(MapViewOfFile(mapping, FILE_MAP_WRITE, 0, 0, sizeof(DesktopBridge)));
    CloseHandle(mapping);
    if (!bridge) return;
    if (bridge->magic == desktopBridgeMagic) {
        for (auto& ch : title)
            if (ch < 32 || ch == 127 || ch == L'~') ch = L' ';
        char utf8[textCapacity]{};
        int size = 0;
        while (!title.empty()) {
            size = WideCharToMultiByte(CP_UTF8, WC_ERR_INVALID_CHARS, title.data(),
                static_cast<int>(title.size()), utf8, static_cast<int>(textCapacity - 1), nullptr, nullptr);
            if (size > 0) break;
            title.pop_back();
        }
        InterlockedIncrement(&bridge->sequence);
        std::memcpy(bridge->title, utf8, size);
        bridge->title[size] = '\0';
        bridge->titleSize = static_cast<uint32_t>(size);
        bridge->artist[0] = '\0';
        bridge->artistSize = 0;
        InterlockedIncrement(&bridge->sequence);
    }
    UnmapViewOfFile(bridge);
}

struct VoiceCloser {
    void operator()(IXAudio2Voice* voice) const { if (voice) voice->DestroyVoice(); }
};

int play(DWORD pid, HANDLE game, SpatialBridge& spatial, const std::wstring& directory) {
    const auto folder = fs::path(directory) / L"User Music";
    auto library = scanFolder(folder);
    if (library.empty()) {
        std::printf("Local Radio: put MP3, WAV, M4A or FLAC files in User Music and restart Jaxe.\n");
        return 0;
    }
    auto tracks = readPlaylist(folder, library);
    bool usePlaylist = !tracks.empty();
    const auto settings = directory + L"SpotifyRadio.ini";
    const bool shuffle = GetPrivateProfileIntW(L"Radio", L"Shuffle", 0, settings.c_str()) != 0;
    std::mt19937 random(static_cast<std::mt19937::result_type>(GetTickCount64()) ^ pid);
    const auto useLibrary = [&] {
        tracks = std::move(library);
        if (shuffle) std::shuffle(tracks.begin(), tracks.end(), random);
    };
    if (!usePlaylist) useLibrary();
    MediaFoundation media;
    if (!media.start()) {
        std::printf("Local Radio: Windows Media Foundation could not start.\n");
        return 5;
    }
    ComPtr<IXAudio2> output;
    IXAudio2MasteringVoice* masterVoice = nullptr;
    IXAudio2SourceVoice* sourceVoice = nullptr;
    HRESULT status = XAudio2Create(&output);
    if (SUCCEEDED(status)) status = output->CreateMasteringVoice(&masterVoice, 2, pcmFormat.nSamplesPerSec);
    std::unique_ptr<IXAudio2MasteringVoice, VoiceCloser> master(masterVoice);
    std::array<std::array<short, chunkSamples>, 3> buffers{};
    if (SUCCEEDED(status)) status = output->CreateSourceVoice(&sourceVoice, &pcmFormat);
    std::unique_ptr<IXAudio2SourceVoice, VoiceCloser> source(sourceVoice);
    if (FAILED(status)) {
        std::printf("Local Radio: the default Windows output could not be opened (%08lx).\n", status);
        return 5;
    }

    std::printf("Local Radio ready: %zu file(s), %s.\n", tracks.size(),
                usePlaylist ? "playlist order" : shuffle ? "shuffle" : "filename order");
    InterlockedExchange(&spatial.transport, static_cast<LONG>(SpotifyTransport::Spatial));
    spotify_radio::SpatialProcessor processor(spotify_radio::SpatialSettings::load());
    size_t next = 0, submitted = 0, emptyTracks = 0;
    bool running = false, trackStarted = false;
    Track track;
    while (WaitForSingleObject(game, 5) == WAIT_TIMEOUT) {
        const auto gain = currentSpatial(spatial);
        const LONG mode = InterlockedCompareExchange(&spatial.mode, 0, 0);
        const bool audible = (gain.left > 0 || gain.right > 0) && !(mode & receiverOffMode) &&
                             InterlockedCompareExchange(&spatial.pauseStatus, 0, 0) != 2;
        if (audible != running) {
            status = audible ? source->Start() : source->Stop();
            if (FAILED(status)) break;
            running = audible;
        }
        if (!audible) continue;
        XAUDIO2_VOICE_STATE voice{};
        source->GetState(&voice, XAUDIO2_VOICE_NOSAMPLESPLAYED);
        if (voice.BuffersQueued >= 2) continue;

        if (!track.reader || (track.position == track.samples.size() && !track.next())) {
            if (track.reader && !trackStarted) ++emptyTracks;
            if (emptyTracks >= tracks.size()) {
                if (!usePlaylist) {
                    std::printf("Local Radio: none of the music files could be played.\n");
                    return 5;
                }
                std::printf("Local Radio: playlist could not play. Using the entire music library.\n");
                useLibrary();
                usePlaylist = false;
                emptyTracks = next = 0;
            }
            if (!track.open(media, tracks[next])) ++emptyTracks;
            trackStarted = false;
            next = (next + 1) % tracks.size();
            continue;
        }

        auto& pcm = buffers[submitted % buffers.size()];
        const auto count = (std::min)(pcm.size(), track.samples.size() - track.position);
        if (!processor.render(track.samples.data() + track.position, pcm.data(),
                              static_cast<unsigned>(count / 2), gain, mode)) pcm.fill(0);
        XAUDIO2_BUFFER buffer{};
        buffer.AudioBytes = static_cast<UINT32>(count * sizeof(short));
        buffer.pAudioData = reinterpret_cast<const BYTE*>(pcm.data());
        status = source->SubmitSourceBuffer(&buffer);
        if (FAILED(status)) break;
        track.position += count;
        ++submitted;
        if (!trackStarted) {
            const size_t current = next ? next - 1 : tracks.size() - 1;
            publishTitle(pid, tracks[current].stem().wstring());
            std::printf("Local Radio: playing track %zu.\n", current + 1);
            trackStarted = true;
            emptyTracks = 0;
        }
    }
    std::printf("Local Radio closed: buffers=%zu hr=%08lx.\n", submitted, status);
    return FAILED(status) ? 5 : 0;
}
}

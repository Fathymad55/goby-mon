#include "platform/Audio.h"

#include <windows.h>
#include <mmsystem.h>

#include <chrono>
#include <thread>
#include <vector>

namespace goby {

namespace {
const int kBufFrames = 4096;
const int kBufCount = 8;
}

struct AudioOut::Impl {
    HWAVEOUT hwo = nullptr;
    bool real = false;
    int channels = 2;
    std::vector<std::vector<int16_t>> data;
    std::vector<WAVEHDR> hdrs;
    int next = 0;
};

AudioOut::AudioOut() : impl_(new Impl()) {}
AudioOut::~AudioOut() { close(); delete impl_; }

bool AudioOut::open(int sampleRate, int channels) {
    WAVEFORMATEX fmt{};
    fmt.wFormatTag = WAVE_FORMAT_PCM;
    fmt.nChannels = (WORD)channels;
    fmt.nSamplesPerSec = (DWORD)sampleRate;
    fmt.wBitsPerSample = 16;
    fmt.nBlockAlign = (WORD)(fmt.nChannels * fmt.wBitsPerSample / 8);
    fmt.nAvgBytesPerSec = fmt.nSamplesPerSec * fmt.nBlockAlign;
    fmt.cbSize = 0;

    if (waveOutOpen(&impl_->hwo, WAVE_MAPPER, &fmt, 0, 0, CALLBACK_NULL) != MMSYSERR_NOERROR) {
        impl_->hwo = nullptr;
        impl_->real = false;
        return true; // no device: paced null sink
    }
    impl_->channels = channels;
    impl_->data.assign(kBufCount, std::vector<int16_t>((size_t)kBufFrames * channels, 0));
    impl_->hdrs.assign(kBufCount, WAVEHDR{});
    for (int i = 0; i < kBufCount; ++i) {
        impl_->hdrs[i].lpData = (LPSTR)impl_->data[i].data();
        impl_->hdrs[i].dwBufferLength = (DWORD)(impl_->data[i].size() * sizeof(int16_t));
        waveOutPrepareHeader(impl_->hwo, &impl_->hdrs[i], sizeof(WAVEHDR));
    }
    impl_->next = 0;
    impl_->real = true;
    return true;
}

void AudioOut::write(const int16_t* samples, int frames) {
    if (impl_->real && impl_->hwo) {
        int offset = 0;
        while (offset < frames) {
            int chunk = frames - offset;
            if (chunk > kBufFrames) chunk = kBufFrames;
            WAVEHDR& h = impl_->hdrs[impl_->next];
            // Wait for the previous use of this buffer to finish playing.
            while (!(h.dwFlags & WHDR_DONE) && (h.dwFlags & WHDR_PREPARED)) {
                std::this_thread::sleep_for(std::chrono::milliseconds(2));
            }
            std::vector<int16_t>& buf = impl_->data[impl_->next];
            memcpy(buf.data(), samples + (size_t)offset * impl_->channels,
                   (size_t)chunk * impl_->channels * sizeof(int16_t));
            h.dwBufferLength = (DWORD)((size_t)chunk * impl_->channels * sizeof(int16_t));
            waveOutWrite(impl_->hwo, &h, sizeof(WAVEHDR));
            impl_->next = (impl_->next + 1) % kBufCount;
            offset += chunk;
        }
        return;
    }
    std::this_thread::sleep_for(std::chrono::duration<double>((double)frames / 48000.0));
}

void AudioOut::close() {
    if (impl_->hwo) {
        waveOutReset(impl_->hwo);
        for (auto& h : impl_->hdrs) waveOutUnprepareHeader(impl_->hwo, &h, sizeof(WAVEHDR));
        waveOutClose(impl_->hwo);
        impl_->hwo = nullptr;
    }
    impl_->real = false;
}

bool AudioOut::realDevice() const { return impl_->real; }

} // namespace goby

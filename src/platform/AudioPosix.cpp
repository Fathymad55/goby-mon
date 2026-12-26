#include "platform/Audio.h"

#include <alsa/asoundlib.h>

#include <chrono>
#include <thread>

namespace goby {

struct AudioOut::Impl {
    snd_pcm_t* pcm = nullptr;
    bool real = false;
};

AudioOut::AudioOut() : impl_(new Impl()) {}
AudioOut::~AudioOut() { close(); delete impl_; }

bool AudioOut::open(int sampleRate, int channels) {
    snd_pcm_t* pcm = nullptr;
    if (snd_pcm_open(&pcm, "default", SND_PCM_STREAM_PLAYBACK, 0) == 0) {
        if (snd_pcm_set_params(pcm, SND_PCM_FORMAT_S16_LE, SND_PCM_ACCESS_RW_INTERLEAVED,
                               channels, sampleRate, 1, 80000) == 0) {
            impl_->pcm = pcm;
            impl_->real = true;
            return true;
        }
        snd_pcm_close(pcm);
    }
    impl_->pcm = nullptr;
    impl_->real = false;
    return true;
}

void AudioOut::write(const int16_t* samples, int frames) {
    if (impl_->real && impl_->pcm) {
        int16_t* p = const_cast<int16_t*>(samples);
        int left = frames;
        while (left > 0) {
            snd_pcm_sframes_t n = snd_pcm_writei(impl_->pcm, p, left);
            if (n < 0) {
                if (snd_pcm_recover(impl_->pcm, (int)n, 1) < 0) { impl_->real = false; break; }
                continue;
            }
            p += (size_t)n * 2;
            left -= (int)n;
        }
        return;
    }
    std::this_thread::sleep_for(std::chrono::duration<double>((double)frames / 48000.0));
}

void AudioOut::close() {
    if (impl_->real && impl_->pcm) snd_pcm_close(impl_->pcm);
    impl_->pcm = nullptr;
    impl_->real = false;
}

bool AudioOut::realDevice() const { return impl_->real; }

} // namespace goby

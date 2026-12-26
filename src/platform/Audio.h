// Audio output. ALSA on Linux, waveOut on Windows; a paced null sink when the
// machine has no sound device, so the pipeline still runs at real time.
#pragma once

#include <cstdint>

namespace goby {

class AudioOut {
public:
    AudioOut();
    ~AudioOut();
    bool open(int sampleRate, int channels);
    void write(const int16_t* samples, int frames);
    void close();
    bool realDevice() const;

private:
    struct Impl;
    Impl* impl_;
};

} // namespace goby

// Animated GIF writer, in C++, with no external encoder. The bundled Windows
// FFmpeg is a minimal build, so depending on it for GIF would mean the feature
// works on one platform and not the other. A global palette from the first
// frame plus GIF's own LZW keeps this small and dependency free.
#pragma once

#include <cstdint>
#include <string>
#include <vector>

namespace goby {

class GifWriter {
public:
    ~GifWriter();
    // delayCentiseconds is the per-frame hold; GIF cannot express 1/30 s
    // exactly, so callers round up.
    bool open(const std::string& path, int width, int height, int delayCentiseconds);
    // Pixels are 0xAARRGGBB, top-down, width*height of them.
    bool addFrame(const uint32_t* pixels, int width, int height);
    bool close();

private:
    void* file_ = nullptr;
    int w_ = 0, h_ = 0, delay_ = 4;
    bool paletteReady_ = false;
    std::vector<uint8_t> palette_;      // 256 * 3
    std::vector<uint8_t> indexOf5bit_;  // 32768 -> palette index
    std::vector<uint8_t> indices_;
    std::vector<uint32_t> histogram_;
    int frames_ = 0;
    void buildPalette(const uint32_t* pixels, int count);
    void writeLzw(const uint8_t* indices, int count);
    void writeByte(uint8_t b);
    void writeShort(uint16_t v);
};

} // namespace goby

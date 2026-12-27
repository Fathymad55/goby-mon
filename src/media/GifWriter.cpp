#include "media/GifWriter.h"

#include <algorithm>
#include <cstdio>
#include <cstring>
#include <unordered_map>

namespace goby {

namespace {

// GIF's LZW: variable width codes, a dictionary that resets when it fills up.
struct BitPacker {
    std::vector<uint8_t> out;
    uint32_t acc = 0;
    int bits = 0;
    void put(uint32_t code, int width) {
        acc |= code << bits;
        bits += width;
        while (bits >= 8) {
            out.push_back((uint8_t)(acc & 255));
            acc >>= 8;
            bits -= 8;
        }
    }
    void flush() {
        if (bits > 0) { out.push_back((uint8_t)(acc & 255)); acc = 0; bits = 0; }
    }
};

} // namespace

GifWriter::~GifWriter() {
    if (file_) close();
}

void GifWriter::writeByte(uint8_t b) { fwrite(&b, 1, 1, (FILE*)file_); }
void GifWriter::writeShort(uint16_t v) {
    uint8_t b[2] = {(uint8_t)(v & 255), (uint8_t)(v >> 8)};
    fwrite(b, 1, 2, (FILE*)file_);
}

bool GifWriter::open(const std::string& path, int width, int height, int delayCentiseconds) {
    if (file_) close();
    FILE* f = fopen(path.c_str(), "wb");
    if (!f) return false;
    file_ = f;
    w_ = width;
    h_ = height;
    delay_ = std::max(2, delayCentiseconds);
    paletteReady_ = false;
    frames_ = 0;
    histogram_.assign(32768, 0);
    fwrite("GIF89a", 1, 6, f);
    writeShort((uint16_t)w_);
    writeShort((uint16_t)h_);
    writeByte(0xF7);   // global colour table, 256 entries, 8 bits per pixel
    writeByte(0);      // background index
    writeByte(0);      // pixel aspect ratio
    palette_.assign(256 * 3, 0);
    fwrite(palette_.data(), 1, palette_.size(), f);   // filled in on frame one
    // Netscape looping extension: play forever.
    writeByte(0x21);
    writeByte(0xFF);
    writeByte(11);
    fwrite("NETSCAPE2.0", 1, 11, f);
    writeByte(3);
    writeByte(1);
    writeShort(0);
    writeByte(0);
    return true;
}

void GifWriter::buildPalette(const uint32_t* pixels, int count) {
    // Count colours at 5 bits per channel, then keep the 256 that appear most.
    // A short animation of screen content has few distinct colours, so this
    // lands close to lossless where it matters.
    for (int i = 0; i < count; ++i) {
        uint32_t c = pixels[i];
        int r = (c >> 19) & 31, g = (c >> 11) & 31, b = (c >> 3) & 31;
        histogram_[(r << 10) | (g << 5) | b]++;
    }
    std::vector<int> bins;
    bins.reserve(4096);
    for (int i = 0; i < 32768; ++i)
        if (histogram_[i]) bins.push_back(i);
    std::sort(bins.begin(), bins.end(),
              [&](int a, int b) { return histogram_[a] > histogram_[b]; });
    palette_.assign(256 * 3, 0);
    int n = std::min<int>(256, (int)bins.size());
    for (int i = 0; i < n; ++i) {
        int bin = bins[i];
        int r = ((bin >> 10) & 31) * 255 / 31;
        int g = ((bin >> 5) & 31) * 255 / 31;
        int b = (bin & 31) * 255 / 31;
        palette_[i * 3 + 0] = (uint8_t)r;
        palette_[i * 3 + 1] = (uint8_t)g;
        palette_[i * 3 + 2] = (uint8_t)b;
    }
    // Nearest-palette lookup for every 5-bit colour, built once.
    indexOf5bit_.assign(32768, 0);
    for (int bin = 0; bin < 32768; ++bin) {
        int r = ((bin >> 10) & 31) * 255 / 31;
        int g = ((bin >> 5) & 31) * 255 / 31;
        int b = (bin & 31) * 255 / 31;
        int best = 0, bestD = 1 << 30;
        for (int i = 0; i < std::max(1, n); ++i) {
            int dr = r - palette_[i * 3 + 0];
            int dg = g - palette_[i * 3 + 1];
            int db = b - palette_[i * 3 + 2];
            int d = dr * dr + dg * dg + db * db;
            if (d < bestD) { bestD = d; best = i; }
        }
        indexOf5bit_[bin] = (uint8_t)best;
    }
    paletteReady_ = true;
}

bool GifWriter::addFrame(const uint32_t* pixels, int width, int height) {
    if (!file_ || width != w_ || height != h_) return false;
    const int count = w_ * h_;
    if (!paletteReady_) {
        buildPalette(pixels, count);
        // The colour table was reserved in open(); rewrite the header table now
        // that the palette exists.
        long pos = ftell((FILE*)file_);
        fseek((FILE*)file_, 13, SEEK_SET);
        fwrite(palette_.data(), 1, palette_.size(), (FILE*)file_);
        fseek((FILE*)file_, pos, SEEK_SET);
    }
    indices_.resize((size_t)count);
    for (int i = 0; i < count; ++i) {
        uint32_t c = pixels[i];
        int r = (c >> 19) & 31, g = (c >> 11) & 31, b = (c >> 3) & 31;
        indices_[i] = indexOf5bit_[(r << 10) | (g << 5) | b];
    }
    writeByte(0x21);   // graphic control extension: frame delay
    writeByte(0xF9);
    writeByte(4);
    writeByte(0x04);   // no transparency, do not dispose
    writeShort((uint16_t)delay_);
    writeByte(0);
    writeByte(0);
    writeByte(0x2C);   // image descriptor
    writeShort(0);
    writeShort(0);
    writeShort((uint16_t)w_);
    writeShort((uint16_t)h_);
    writeByte(0);      // no local colour table, not interlaced
    writeByte(8);      // LZW minimum code size
    writeLzw(indices_.data(), count);
    ++frames_;
    return true;
}

void GifWriter::writeLzw(const uint8_t* indices, int count) {
    const int clearCode = 256;
    const int endCode = 257;
    int codeWidth = 9;
    int nextCode = 258;
    BitPacker bp;
    std::unordered_map<uint32_t, int> dict;
    dict.reserve(5000);
    bp.put((uint32_t)clearCode, codeWidth);
    int prefix = indices[0];
    for (int i = 1; i < count; ++i) {
        int ch = indices[i];
        uint32_t key = ((uint32_t)prefix << 8) | (uint32_t)ch;
        auto it = dict.find(key);
        if (it != dict.end()) {
            prefix = it->second;
            continue;
        }
        bp.put((uint32_t)prefix, codeWidth);
        dict[key] = nextCode;
        ++nextCode;
        if (nextCode > (1 << codeWidth)) {
            if (codeWidth < 12) {
                ++codeWidth;
            } else {
                bp.put((uint32_t)clearCode, codeWidth);
                dict.clear();
                codeWidth = 9;
                nextCode = 258;
            }
        }
        prefix = ch;
    }
    bp.put((uint32_t)prefix, codeWidth);
    bp.put((uint32_t)endCode, codeWidth);
    bp.flush();
    // Sub-blocks of at most 255 bytes.
    size_t off = 0;
    while (off < bp.out.size()) {
        size_t n = std::min<size_t>(255, bp.out.size() - off);
        writeByte((uint8_t)n);
        fwrite(bp.out.data() + off, 1, n, (FILE*)file_);
        off += n;
    }
    writeByte(0);
}

bool GifWriter::close() {
    if (!file_) return false;
    writeByte(0x3B);   // trailer
    bool ok = fflush((FILE*)file_) == 0;
    fclose((FILE*)file_);
    file_ = nullptr;
    return ok && frames_ > 0;
}

} // namespace goby

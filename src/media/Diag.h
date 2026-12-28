// Diagnostics that separate decoding from drawing.
//
// The editor's picture reaches the screen in two steps: FFmpeg decodes a frame
// into a buffer, then the window backend blits that buffer. When the screen
// looks wrong it matters which step broke, so these helpers report facts about
// each step on their own: the decoder's numbers without any window at all, and
// the backend's identity without any decoding.
#pragma once

#include <cstdint>
#include <string>

namespace goby {

// One frame summarised: a hash of every pixel, the mean of each channel, and a
// few fixed sample points (left/quarter/middle/three-quarters/right on the
// middle row) so two machines can be compared by eye and by number.
struct DecodeStats {
    bool ok = false;
    std::string error;
    std::string path;
    int w = 0, h = 0;
    int frames = 0;
    unsigned long long hashFirst = 0, hashLast = 0;
    int meanR = 0, meanG = 0, meanB = 0;
    int sampleX[5] = {0, 0, 0, 0, 0};
    int sampleRGB[5][3] = {{0, 0, 0}, {0, 0, 0}, {0, 0, 0}, {0, 0, 0}, {0, 0, 0}};
    double msPerFrame = 0.0;
};

// Decodes up to maxFrames frames through the same VideoStream the preview uses
// and returns their numbers. w/h <= 0 keeps the file's own size.
DecodeStats decodeStats(const std::string& path, int w, int h, int maxFrames);

// "renderer=win32-dib-bitblt gpu=... bits=32" style facts about this machine's
// drawing path, or "renderer=unknown" where the backend cannot say.
std::string rendererInfo();

// First line of `ffmpeg -version` for the binary the editor will spawn, so a
// log shows which decoder actually ran.
std::string ffmpegVersionLine();

// Human-readable report used by --decode-check and --diag.
std::string decodeStatsText(const DecodeStats& s);

} // namespace goby

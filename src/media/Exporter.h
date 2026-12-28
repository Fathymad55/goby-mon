// Export: walk the timeline at a fixed frame rate, composite each frame the
// same way the preview does, and pipe the raw frames into an FFmpeg encoder
// together with a mixed audio track built from the same clips.
#pragma once

#include "core/Model.h"

#include <atomic>
#include <string>

namespace goby {

enum class ExportFormat { Mp4 = 0, Wav, Mp3, Gif };

struct ExportOptions {
    std::string path;
    int width = 1920;
    int height = 1080;
    double fps = 30.0;
    int quality = 2;                 // 0 small, 1 medium, 2 high
    double rangeStart = 0.0;
    double rangeEnd = 0.0;           // 0 = end of the timeline
    ExportFormat format = ExportFormat::Mp4;
    bool gpu = false;                // hardware encoder when the machine has one
};

// What the user is about to get, before anything is encoded.
struct ExportEstimate {
    double duration = 0.0;
    int frames = 0;
    int width = 0, height = 0;
    double fps = 0.0;
    long long bytes = 0;
    bool gpuUsed = false;
    std::string codec;
    // One line for the dialog: size, length, frames and the rough file size.
    std::string summary() const;
};

ExportEstimate estimateExport(const TimelineModel& model, const ExportOptions& o);

// Whether the FFmpeg beside the program can write MP3 (libmp3lame). When it
// cannot, the audio export falls back to AAC in an .m4a file instead of showing
// an option that cannot work.
bool mp3EncoderAvailable();

// Which audio-only file this build can really write: MP3 when the FFmpeg has
// libmp3lame, AAC in .m4a when it has aac, WAV when it has neither. The dialog
// and the export both read this, so the option shown is the option produced.
enum class AudioOnly { Mp3, M4a, Wav };
AudioOnly audioOnlyFormat();
std::string audioOnlyExtension();
std::string audioOnlyLabel();

struct ExportResult {
    bool ok = false;
    bool cancelled = false;
    std::string path;
    int frames = 0;
    double duration = 0;
    std::string codec;
    std::string error;
};

// `cancel` is read once per frame: when it turns true the export stops, cleans
// up the partial file and comes back with ok=false and a cancelled note, so the
// dialog can say it stopped instead of pretending it finished.
ExportResult exportProject(const TimelineModel& model, const ExportOptions& o,
                           std::atomic<float>* progress,
                           std::atomic<bool>* cancel = nullptr);

// How long the rest will take at the rate seen so far, and the rate itself.
// Pure arithmetic on the numbers the dialog already has, so it can be tested
// without running an export.
struct ExportPace {
    double fps = 0.0;        // frames per second of wall time
    double remaining = 0.0;  // seconds left
    bool known = false;
};
ExportPace exportPace(double progress, double elapsedSeconds, int totalFrames);

// Opens the file manager with this file selected. Returns false when the
// platform refuses, so the caller can say so instead of doing nothing.
bool revealInFolder(const std::string& path);

} // namespace goby

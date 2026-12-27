// goby-native: entry point. Owns the window, the event loop and nothing else.
#include "platform/Window.h"
#include "ui/App.h"

#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <thread>

#include "core/Model.h"
#include "media/Exporter.h"
#include "media/Streams.h"


// Real checks against real files: the model rules, the decoder, and the audio
// pipeline. Prints one line per check and exits non-zero on any failure.
static int selfTest(const std::string& mediaA, const std::string& mediaB) {
    int failures = 0;
    auto check = [&](bool ok, const std::string& what, const std::string& detail) {
        printf("%s  %s%s%s\n", ok ? "PASS" : "FAIL", what.c_str(),
               detail.empty() ? "" : "  —  ", detail.c_str());
        if (!ok) ++failures;
    };

    goby::TimelineModel m = goby::TimelineModel::demoProject(mediaA, mediaB);
    check(m.trackCount() == 3, "model has 3 tracks", std::to_string(m.trackCount()));
    check(std::fabs(m.duration() - 16.0) < 1e-9, "timeline duration is 16.00s",
          std::to_string(m.duration()));
    goby::Clip* c = m.clipAt(1, 3.0);
    check(c && c->name == "اللقطة الأولى", "clipAt(1, 3.0s) hits the first clip",
          c ? c->name : "null");
    check(m.clipAt(1, 9.0) == nullptr, "clipAt(1, 9.0s) is empty timeline", "");
    goby::Clip& moving = m.tracks[0].clips[0];
    double snapped = m.snap(9.53, 0.1, nullptr);
    check(std::fabs(snapped - 9.5) < 1e-9, "snap pulls 9.53s to the neighbouring clip edge",
          std::to_string(snapped));
    double applied = m.moveClip(1, 0, 2.25);
    check(std::fabs(applied - 2.25) < 1e-9 && std::fabs(m.tracks[1].clips[0].start - 2.25) < 1e-9,
          "moveClip writes the new start time", std::to_string(applied));
    check(std::fabs(m.moveClip(1, 0, -5.0)) < 1e-9, "moveClip clamps at zero", "");
    (void)moving;

    // Editing operations on the model.
    goby::TimelineModel e = goby::TimelineModel::demoProject(mediaA, mediaB);
    double before = e.tracks[1].clips[0].duration;
    bool split = e.splitClip(1, 0, 4.0);
    check(split && e.tracks[1].clips.size() == 2, "split makes two clips",
          std::to_string(e.tracks[1].clips.size()));
    check(split && std::fabs(e.tracks[1].clips[0].duration + e.tracks[1].clips[1].duration - before) < 1e-6,
          "split keeps the total duration", "");
    check(split && std::fabs(e.tracks[1].clips[1].inPoint - 4.0) < 1e-6,
          "split sets the right part's source in-point", std::to_string(e.tracks[1].clips[1].inPoint));
    check(!e.splitClip(1, 0, 0.0), "split outside a clip does nothing", "");
    int dup = e.duplicateClip(1, 0);
    check(dup == 1 && e.tracks[1].clips.size() == 3, "duplicate inserts a copy after the clip", "");
    check(e.removeClip(1, 0) && e.tracks[1].clips.size() == 2, "delete removes the clip", "");
    int tracksBefore = e.trackCount();
    check(e.addTrack(goby::TrackKind::Video) == 0 && e.trackCount() == tracksBefore + 1,
          "add track adds one at the top", "");

    goby::VideoStream video;
    auto t0 = std::chrono::steady_clock::now();
    bool opened = video.start(mediaA, 0.0, 640, 360, 30.0);
    int frames = 0;
    bool shapeOk = true;
    std::vector<uint64_t> hashes;
    goby::VideoFrame f;
    while (frames < 30 && video.pull(f)) {
        if (f.w != 640 || f.h != 360 || f.pixels.size() != 640u * 360u) shapeOk = false;
        uint64_t h = 1469598103934665603ull;
        for (size_t i = 0; i < f.pixels.size(); i += 997) {
            h ^= f.pixels[i];
            h *= 1099511628211ull;
        }
        hashes.push_back(h);
        ++frames;
    }
    int distinct = 0;
    for (size_t i = 1; i < hashes.size(); ++i)
        if (hashes[i] != hashes[i - 1]) ++distinct;
    bool varied = distinct >= 25;
    video.stop();
    double secs = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
    check(opened && frames == 30, "decoded 30 video frames from the file", std::to_string(frames));
    check(shapeOk, "every frame is 640x360 RGBA", "");
    check(varied, "frames change over time (decoding real motion, not a still frame)",
          std::to_string(distinct) + "/29 transitions");
    printf("      decode throughput: %.1f frames/s for %s\n", frames / secs, mediaA.c_str());

    std::vector<float> peaks = goby::decodePeaks(mediaA, 64);
    float maxPeak = 0.0f;
    for (float v : peaks) maxPeak = std::max(maxPeak, v);
    check(maxPeak > 0.05f, "audio peaks read from the file", std::to_string(maxPeak));

    goby::AudioStream audio;
    bool aok = audio.start(mediaA, 0.0, 48000);
    std::this_thread::sleep_for(std::chrono::milliseconds(700));
    double peak = audio.peak();
    audio.stop();
    check(aok && peak > 0.01, "audio pipeline delivers PCM", std::to_string(peak));


    // Export a contiguous two-clip project (plus its audio lane) and walk every
    // frame of the result: a black frame where the timeline has content means
    // the encoder lost frames, which a single-frame spot check never catches.
    {
        goby::TimelineModel x = goby::TimelineModel::demoProject(mediaA, mediaB);
        x.tracks[0].clips[0].start = x.tracks[1].clips[0].duration;  // butt the clips together
        // Trim the audio lane to the video so the project ends on picture: the
        // check is about frames lost where the timeline has content, and an
        // audio-only tail is meant to be black.
        x.tracks[2].clips[0].duration = x.tracks[0].clips[0].start + x.tracks[0].clips[0].duration -
                                        x.tracks[2].clips[0].start;
        std::string tmpDir = ".";
        if (const char* t = std::getenv("TMPDIR")) tmpDir = t;
        else if (const char* t = std::getenv("TEMP")) tmpDir = t;
        std::string out = tmpDir + "/goby-selftest-export.mp4";
        std::atomic<float> prog{0.0f};
        goby::ExportResult r = goby::exportProject(x, out, 320, 180, 30.0, &prog);
        int total = 0, black = 0, run = 0, longestRun = 0;
        if (r.ok) {
            goby::VideoStream chk;
            if (chk.start(out, 0.0, 160, 90, 30.0)) {
                goby::VideoFrame cf;
                while (chk.pull(cf)) {
                    if (cf.w <= 0) break;
                    double sum = 0.0;
                    for (uint32_t px : cf.pixels) sum += (double)(((px >> 16) & 255) + ((px >> 8) & 255) + (px & 255)) / 3.0;
                    double mean = sum / (double)cf.pixels.size();
                    ++total;
                    if (mean < 8.0) {
                        ++black;
                        if (++run > longestRun) longestRun = run;
                    } else {
                        run = 0;
                    }
                }
            }
        }
        double ratio = total > 0 ? (double)black / (double)total : 1.0;
        double longestSec = longestRun / 30.0;
        char detail[160];
        snprintf(detail, sizeof detail, "%d/%d frames black (%.2f%%), longest run %.2fs", black, total,
                 ratio * 100.0, longestSec);
        check(r.ok && total > 0 && ratio <= 0.005 && longestSec <= 0.1,
              "exported file has no black frames where the timeline has content", detail);
        remove(out.c_str());
    }

    printf("\n%d checks failed\n", failures);
    return failures == 0 ? 0 : 1;
}

int main(int argc, char** argv) {
    setvbuf(stdout, nullptr, _IONBF, 0);  // unbuffered: a kill still shows what ran
    std::string mediaA, mediaB;
    int width = 1280, height = 800;
    bool autoplay = false;
    bool selftest = false;
    std::string dumpPpm;
    std::string exportPath;

    for (int i = 1; i < argc; ++i) {
        std::string a = argv[i];
        if (a == "--media" && i + 2 < argc) { mediaA = argv[++i]; mediaB = argv[++i]; }
        else if (a == "--size" && i + 2 < argc) { width = atoi(argv[++i]); height = atoi(argv[++i]); }
        else if (a == "--play") autoplay = true;
        else if (a == "--selftest") selftest = true;
        else if (a == "--export" && i + 1 < argc) exportPath = argv[++i];
        else if (a == "--dump" && i + 1 < argc) dumpPpm = argv[++i];
        else {
            fprintf(stderr,
                    "usage: goby-native [--media a.mp4 b.mp4] [--size W H] [--play] "
                    "[--dump out.ppm] [--selftest]\n");
            return 2;
        }
    }
    if (mediaA.empty()) {
        fprintf(stderr, "goby-native: --media is required\n");
        return 2;
    }
    if (selftest) return selfTest(mediaA, mediaB);
    if (!exportPath.empty()) {
        goby::TimelineModel model = goby::TimelineModel::demoProject(mediaA, mediaB);
        std::atomic<float> progress{0.0f};
        goby::ExportResult r = goby::exportProject(model, exportPath, 1280, 720, 30.0, &progress);
        if (!r.ok) {
            printf("export FAILED: %s\n", r.error.c_str());
            return 1;
        }
        printf("exported %s: %d frames, %.2fs, codec %s\n", r.path.c_str(), r.frames,
               r.duration, r.codec.c_str());
        return 0;
    }

    auto windowPtr = goby::createPlatformWindow();
    goby::Window& window = *windowPtr;
    if (!window.create(width, height, "goby native")) {
        fprintf(stderr, "goby-native: cannot open a display (set DISPLAY, or run under Xvfb)\n");
        return 1;
    }

    goby::App app;
    if (!app.init(width, height, mediaA, mediaB)) {
        fprintf(stderr, "goby-native: font init failed\n");
        return 1;
    }
    if (autoplay) {
        goby::InputEvent ev;
        ev.type = goby::InputEvent::KeyDown;
        ev.key = goby::Key::Space;
        app.handleEvent(ev);
    }

    bool dumped = false;
    while (!app.wantsQuit()) {
        goby::InputEvent ev;
        while (window.poll(ev)) app.handleEvent(ev);
        app.update();
        app.draw();
        window.present(app.framebuffer());

        if (!dumpPpm.empty() && !dumped) {
            FILE* f = fopen(dumpPpm.c_str(), "wb");
            if (f) {
                fprintf(f, "P6\n%d %d\n255\n", width, height);
                const uint32_t* fb = app.framebuffer();
                for (int i = 0; i < width * height; ++i) {
                    unsigned char px[3] = {(unsigned char)((fb[i] >> 16) & 255),
                                           (unsigned char)((fb[i] >> 8) & 255),
                                           (unsigned char)(fb[i] & 255)};
                    fwrite(px, 1, 3, f);
                }
                fclose(f);
                dumped = true;
            }
        }
        std::this_thread::sleep_for(std::chrono::milliseconds(6));
    }
    window.destroy();
    return 0;
}

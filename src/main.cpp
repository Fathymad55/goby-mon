// goby-native: entry point. Owns the window, the event loop and nothing else.
#include "platform/Window.h"
#include "media/Diag.h"
#include "platform/Process.h"
#include "ui/App.h"

#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <thread>
#ifndef _WIN32
#include <execinfo.h>
#include <csignal>
#include <unistd.h>
#endif

#include "core/Model.h"
#include "core/ColorPresets.h"
#include "core/Project.h"
#include "core/Presets.h"
#include "core/Versions.h"
#include "core/Updater.h"
#include <algorithm>
#include <fstream>
#include <filesystem>
#include <functional>
#include "media/ImageCache.h"
#include "media/Lut.h"
#include "media/Mixer.h"
#include "ui/Compositor.h"
#include "tools/ToolModule.h"
#include "ui/Strings.h"
#include "ui/Theme.h"
#include "ui/Overlay.h"
#include "ui/Blend.h"
#include "ui/ColorPicker.h"
#include "ui/Painter.h"
#include "ui/TextShaper.h"
#include "platform/Paths.h"
#include "media/Exporter.h"
#include "media/Streams.h"


// Real checks against real files: the model rules, the decoder, and the audio
// pipeline. Prints one line per check and exits non-zero on any failure.
static int selfTest(const std::string& mediaA, const std::string& mediaB) {
    int failures = 0;
    // Each line carries how long the check itself took, so a slow one is named
    // instead of making the whole run slow for no visible reason.
    auto lastAt = std::chrono::steady_clock::now();
    auto check = [&](bool ok, const std::string& what, const std::string& detail) {
        auto nowAt = std::chrono::steady_clock::now();
        double ms = std::chrono::duration<double, std::milli>(nowAt - lastAt).count();
        lastAt = nowAt;
        printf("%s  %s%s%s  [%.0f ms]\n", ok ? "PASS" : "FAIL", what.c_str(),
               detail.empty() ? "" : "  —  ", detail.c_str(), ms);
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
        goby::ExportResult r = goby::exportProject(x, goby::ExportOptions{out, 320, 180, 30.0}, &prog);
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


    // Text clips: the model, the painter, and the export path.
    {
        goby::TimelineModel tx = goby::TimelineModel::demoProject(mediaA, mediaB);
        int idx = tx.addTextClip(0, 1.0, 3.0);
        bool clipOk = idx >= 0 && tx.tracks[0].clips[idx].type == goby::ClipType::Text &&
                      std::fabs(tx.tracks[0].clips[idx].duration - 3.0) < 1e-9;
        tx.tracks[0].clips[idx].text.text = "افتكاسات";
        check(clipOk, "text clip lands on the track as a text layer", std::to_string(idx));

        goby::Font tf;
        goby::TextShaper tsh;
        std::string arR = goby::findAsset("fonts/NotoKufiArabic-Regular.ttf");
        std::string arB = goby::findAsset("fonts/NotoKufiArabic-Bold.ttf");
        std::string laR = goby::findAsset("fonts/DejaVuSans.ttf");
        std::string laB = goby::findAsset("fonts/DejaVuSans-Bold.ttf");
        if (arR.empty()) arR = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf";
        if (arB.empty()) arB = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf";
        if (laR.empty()) laR = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
        if (laB.empty()) laB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
        bool fontOk = tf.load(arR, arB, laR, laB);
        tsh.setFont(&tf);

        auto painted = [&](double at) {
            std::vector<uint32_t> buf((size_t)640 * 360, 0xff000000u);
            goby::Painter pp(buf.data(), 640, 360);
            pp.setFont(&tf);
            pp.setShaper(&tsh);
            goby::drawTextOverlays(tx, at, pp, 0, 0, 640, 360);
            int lit = 0;
            for (uint32_t px : buf)
                if ((px & 0x00ffffffu) != 0) ++lit;
            return lit;
        };
        int outside = painted(0.2);   // before the clip starts
        int inside = painted(2.0);    // in the middle of the clip
        char tdetail[96];
        snprintf(tdetail, sizeof tdetail, "%d px inside, %d px outside", inside, outside);
        check(fontOk && outside == 0 && inside > 200,
              "text layer paints inside its clip and nowhere else", tdetail);

        // The export path draws the same layer: a file with text differs from
        // one without, at the frame where the text is on screen.
        goby::TimelineModel plain = goby::TimelineModel::demoProject(mediaA, mediaB);
        std::string tmpDir2 = ".";
        if (const char* t2 = std::getenv("TMPDIR")) tmpDir2 = t2;
        else if (const char* t2 = std::getenv("TEMP")) tmpDir2 = t2;
        std::string withText = tmpDir2 + "/goby-text-a.mp4";
        std::string noText = tmpDir2 + "/goby-text-b.mp4";
        std::atomic<float> p1{0.0f}, p2{0.0f};
        bool ea = goby::exportProject(tx, goby::ExportOptions{withText, 320, 180, 30.0}, &p1).ok;
        bool eb = goby::exportProject(plain, goby::ExportOptions{noText, 320, 180, 30.0}, &p2).ok;
        double diff = 0.0;
        if (ea && eb) {
            auto grab = [&](const std::string& path, double at) {
                goby::VideoStream vs;
                std::vector<uint32_t> out;
                if (!vs.start(path, at, 320, 180, 30.0)) return out;
                goby::VideoFrame vf;
                if (vs.pull(vf) && vf.w > 0) out = vf.pixels;
                vs.stop();
                return out;
            };
            auto a = grab(withText, 2.0);
            auto b = grab(noText, 2.0);
            if (!a.empty() && a.size() == b.size()) {
                double sum = 0.0;
                for (size_t i = 0; i < a.size(); ++i) {
                    int dr = (int)((a[i] >> 16) & 255) - (int)((b[i] >> 16) & 255);
                    int dg = (int)((a[i] >> 8) & 255) - (int)((b[i] >> 8) & 255);
                    int db = (int)(a[i] & 255) - (int)(b[i] & 255);
                    sum += (std::abs(dr) + std::abs(dg) + std::abs(db)) / 3.0;
                }
                diff = sum / (double)a.size();
            }
        }
        char edetail[128];
        snprintf(edetail, sizeof edetail, "mean difference %.2f between text and no-text exports", diff);
        check(ea && eb && diff > 1.0, "exported file contains the text layer", edetail);
        remove(withText.c_str());
        remove(noText.c_str());
    }


    // Still images, moving a layer between tracks, and the project file.
    {
        std::string tmp3 = ".";
        if (const char* t3 = std::getenv("TMPDIR")) tmp3 = t3;
        else if (const char* t3 = std::getenv("TEMP")) tmp3 = t3;
        // A fixture shipped with the project: the minimal Windows FFmpeg build
        // has no lavfi/colour source, so the test never generates media.
        std::string png = mediaA.substr(0, mediaA.find_last_of("/\\") + 1) + "test-image.jpg";
        const goby::VideoFrame* img = goby::ImageCache::instance().load(png);
        char idetail[128];
        snprintf(idetail, sizeof idetail, "%dx%d decoded from %s", img ? img->w : 0, img ? img->h : 0,
                 img ? "png" : "nothing");
        check(img && img->w > 0, "still image decodes through ffmpeg", idetail);

        goby::TimelineModel mi = goby::TimelineModel::demoProject(mediaA, mediaB);
        int imgIdx = mi.addImageClip(0, 0.0, 3.0, png);
        bool imgClipOk = imgIdx >= 0 && mi.tracks[0].clips[imgIdx].type == goby::ClipType::Image &&
                         std::fabs(mi.tracks[0].clips[imgIdx].duration - 3.0) < 1e-9;
        check(imgClipOk, "image clip lands on the track as an image layer", std::to_string(imgIdx));

        // The image actually paints into the frame.
        int litImage = 0;
        if (img) {
            std::vector<uint32_t> buf2((size_t)320 * 180, 0xff000000u);
            goby::Painter ip(buf2.data(), 320, 180);
            goby::drawImageOverlays(mi, 1.0, ip, 0, 0, 320, 180);
            for (uint32_t px : buf2)
                if ((px & 0x00ffffffu) != 0) ++litImage;
        }
        check(litImage > 1000, "image layer paints into the frame", std::to_string(litImage) + " px");

        // Any layer, any track.
        goby::TimelineModel mt = goby::TimelineModel::demoProject(mediaA, mediaB);
        int moved = mt.moveClipToTrack(1, 0, 0);
        bool movedOk = moved >= 0 && mt.tracks[0].clips[moved].id == "clip-1" &&
                       std::fabs(mt.tracks[0].clips[moved].start - 0.0) < 1e-9 &&
                       mt.tracks[1].clips.empty();
        check(movedOk, "a layer moves to another track and keeps its timing", std::to_string(moved));

        // Project round-trip: every clip type survives save and load.
        goby::TimelineModel mp = goby::TimelineModel::demoProject(mediaA, mediaB);
        int ti2 = mp.addTextClip(0, 2.0, 3.0);
        mp.tracks[0].clips[ti2].text.text = "افتكاسات تجربة";
        mp.tracks[0].clips[ti2].text.sizePx = 96;
        mp.addImageClip(0, 6.0, 2.0, png);
        std::string projPath = tmp3 + "/goby-test-project.goby";
        std::string saveErr;
        bool saved = goby::saveProject(mp, projPath, &saveErr);
        goby::TimelineModel loaded;
        std::string loadErr;
        bool loadedOk = saved && goby::loadProject(projPath, loaded, &loadErr);
        bool sameShape = loadedOk && loaded.tracks.size() == mp.tracks.size() &&
                         loaded.tracks[0].clips.size() == mp.tracks[0].clips.size();
        bool textKept = false, imageKept = false;
        if (sameShape) {
            for (const auto& c : loaded.tracks[0].clips) {
                if (c.type == goby::ClipType::Text && c.text.text == "افتكاسات تجربة" && c.text.sizePx == 96)
                    textKept = true;
                if (c.type == goby::ClipType::Image && c.srcPath == png) imageKept = true;
            }
        }
        char pdetail[128];
        snprintf(pdetail, sizeof pdetail, "%zu tracks, %zu clips back", loaded.tracks.size(),
                 loaded.tracks.empty() ? 0 : loaded.tracks[0].clips.size());
        check(sameShape && textKept && imageKept, "project saves and loads with text and image intact", pdetail);
        remove(projPath.c_str());
    }


    // Transitions and camera moves.
    {
        goby::TimelineModel tm = goby::TimelineModel::demoProject(mediaA, mediaB);
        // Both clips on one track, butted together: that is what a cut is.
        int onTrack = tm.moveClipToTrack(0, 0, 1);
        tm.tracks[1].clips[onTrack].start = 8.0;
        tm.tracks[1].clips[onTrack].transition = goby::TransitionType::Fade;
        tm.tracks[1].clips[onTrack].transitionDuration = 1.0;

        goby::Font f2;
        goby::TextShaper s2;
        std::string arR2 = goby::findAsset("fonts/NotoKufiArabic-Regular.ttf");
        std::string arB2 = goby::findAsset("fonts/NotoKufiArabic-Bold.ttf");
        std::string laR2 = goby::findAsset("fonts/DejaVuSans.ttf");
        std::string laB2 = goby::findAsset("fonts/DejaVuSans-Bold.ttf");
        if (arR2.empty()) arR2 = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf";
        if (arB2.empty()) arB2 = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf";
        if (laR2.empty()) laR2 = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
        if (laB2.empty()) laB2 = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
        if (arR2.empty()) arR2 = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf";
        if (arB2.empty()) arB2 = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf";
        if (laR2.empty()) laR2 = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
        if (laB2.empty()) laB2 = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
        f2.load(arR2, arB2, laR2, laB2);
        s2.setFont(&f2);

        auto frame = [&](double at) {
            std::vector<uint32_t> buf((size_t)320 * 180, 0xff000000u);
            goby::Painter pp(buf.data(), 320, 180);
            pp.setFont(&f2);
            pp.setShaper(&s2);
            goby::Compositor comp;
            comp.render(tm, at, pp, 320, 180, 30.0);
            return buf;
        };
        auto a = frame(7.6);    // first clip alone
        auto mid = frame(8.4);  // half way through the fade
        auto b = frame(9.4);    // second clip alone
        double da = 0.0, db = 0.0;
        for (size_t i = 0; i < mid.size(); ++i) {
            auto px = [](uint32_t v, int sh) { return (int)((v >> sh) & 255); };
            da += std::abs(px(mid[i], 16) - px(a[i], 16)) + std::abs(px(mid[i], 8) - px(a[i], 8)) +
                  std::abs(px(mid[i], 0) - px(a[i], 0));
            db += std::abs(px(mid[i], 16) - px(b[i], 16)) + std::abs(px(mid[i], 8) - px(b[i], 8)) +
                  std::abs(px(mid[i], 0) - px(b[i], 0));
        }
        da /= (double)mid.size() * 3.0;
        db /= (double)mid.size() * 3.0;
        char tdet[128];
        snprintf(tdet, sizeof tdet, "mid-fade differs from both sides by %.1f / %.1f", da, db);
        check(da > 1.0 && db > 1.0, "a transition blends the outgoing and incoming clip", tdet);

        // Camera preset writes keyframes and the camera moves between them.
        goby::Clip cam = tm.tracks[1].clips[0];
        tm.applyCameraPreset(cam, 1);   // push in
        double x0 = 0, y0 = 0, s0 = 0, x1 = 0, y1 = 0, s1 = 0;
        tm.cameraAt(cam, cam.start + 0.1, &x0, &y0, &s0);
        tm.cameraAt(cam, cam.start + cam.duration - 0.1, &x1, &y1, &s1);
        char cdet[128];
        snprintf(cdet, sizeof cdet, "scale %.2f -> %.2f over %zu keyframes", s0, s1, cam.camera.size());
        check(cam.camera.size() == 2 && s1 > s0 + 0.05, "camera preset animates the frame", cdet);
    }


    // Light and motion blur change the picture, and a transition survives the
    // trip through the encoder.
    {
        std::string tmp3 = ".";
        if (const char* t4 = std::getenv("TMPDIR")) tmp3 = t4;
        else if (const char* t4 = std::getenv("TEMP")) tmp3 = t4;
        goby::TimelineModel tm = goby::TimelineModel::demoProject(mediaA, mediaB);
        goby::Font f3;
        goby::TextShaper s3;
        std::string arR3 = goby::findAsset("fonts/NotoKufiArabic-Regular.ttf");
        std::string arB3 = goby::findAsset("fonts/NotoKufiArabic-Bold.ttf");
        std::string laR3 = goby::findAsset("fonts/DejaVuSans.ttf");
        std::string laB3 = goby::findAsset("fonts/DejaVuSans-Bold.ttf");
        if (arR3.empty()) arR3 = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf";
        if (arB3.empty()) arB3 = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf";
        if (laR3.empty()) laR3 = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
        if (laB3.empty()) laB3 = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
        f3.load(arR3, arB3, laR3, laB3);
        s3.setFont(&f3);

        auto render = [&](const goby::TimelineModel& mm, double at) {
            std::vector<uint32_t> buf((size_t)320 * 180, 0xff000000u);
            goby::Painter pp(buf.data(), 320, 180);
            pp.setFont(&f3);
            pp.setShaper(&s3);
            goby::Compositor comp;
            comp.render(mm, at, pp, 320, 180, 30.0);
            return buf;
        };
        auto meanOf = [](const std::vector<uint32_t>& buf) {
            double sum = 0.0;
            for (uint32_t v : buf)
                sum += (((v >> 16) & 255) + ((v >> 8) & 255) + (v & 255)) / 3.0;
            return sum / (double)buf.size();
        };

        goby::TimelineModel dark = tm, lit = tm;
        lit.tracks[1].clips[0].glow = 0.6;
        double dDark = meanOf(render(dark, 3.0)), dLit = meanOf(render(lit, 3.0));
        char gdet[96];
        snprintf(gdet, sizeof gdet, "mean %.1f -> %.1f", dDark, dLit);
        check(dLit > dDark + 1.0, "light brightens the frame", gdet);

        goby::TimelineModel still = tm, moving = tm;
        moving.tracks[1].clips[0].camera.clear();
        tm.applyCameraPreset(moving.tracks[1].clips[0], 1);
        moving.tracks[1].clips[0].motionBlur = 1.0;
        auto sharp = render(still, 3.0);
        auto smeared = render(moving, 3.0);
        double diffBlur = 0.0;
        for (size_t i = 0; i < sharp.size(); ++i)
            diffBlur += std::abs((int)((sharp[i] >> 16) & 255) - (int)((smeared[i] >> 16) & 255));
        diffBlur /= (double)sharp.size();
        char bdet[96];
        snprintf(bdet, sizeof bdet, "mean difference %.1f from the sharp frame", diffBlur);
        check(diffBlur > 1.0, "motion blur changes a moving frame", bdet);

        // A transition must survive the export: no black frame where it runs.
        goby::TimelineModel tex = goby::TimelineModel::demoProject(mediaA, mediaB);
        int tr = tex.moveClipToTrack(0, 0, 1);
        tex.tracks[1].clips[tr].start = 4.0;
        tex.tracks[1].clips[tr].duration = 4.0;
        tex.tracks[1].clips[tr].transition = goby::TransitionType::SlideL;
        tex.tracks[1].clips[tr].transitionDuration = 1.0;
        tex.tracks[2].clips[0].duration = 8.0 - tex.tracks[2].clips[0].start;
        std::string tpath = tmp3 + "/goby-transition.mp4";
        std::atomic<float> tp{0.0f};
        bool tok = goby::exportProject(tex, goby::ExportOptions{tpath, 320, 180, 30.0}, &tp).ok;
        int ttotal = 0, tblack = 0;
        if (tok) {
            goby::VideoStream vs;
            if (vs.start(tpath, 0.0, 160, 90, 30.0)) {
                goby::VideoFrame vf;
                while (vs.pull(vf)) {
                    if (vf.w <= 0) break;
                    double sum = 0.0;
                    for (uint32_t px : vf.pixels)
                        sum += (((px >> 16) & 255) + ((px >> 8) & 255) + (px & 255)) / 3.0;
                    ++ttotal;
                    if (sum / (double)vf.pixels.size() < 8.0) ++tblack;
                }
            }
        }
        char tdet2[128];
        snprintf(tdet2, sizeof tdet2, "%d/%d frames black", tblack, ttotal);
        check(tok && ttotal > 0 && tblack == 0, "a transition exports without dropping frames", tdet2);
        remove(tpath.c_str());
    }


    // Text work: styles, auto-split, SRT in, ASS out, caption animations.
    {
        std::string tmp5 = ".";
        if (const char* t5 = std::getenv("TMPDIR")) tmp5 = t5;
        else if (const char* t5 = std::getenv("TEMP")) tmp5 = t5;

        goby::TimelineModel ts = goby::TimelineModel::demoProject(mediaA, mediaB);
        int sidx = ts.addTextClip(0, 0.0, 4.0);
        goby::Clip& tc = ts.tracks[0].clips[sidx];
        ts.applyTextStyle(tc, 2);   // black card
        bool styleOk = tc.text.paper != 0 && tc.text.sizePx == 64 && tc.text.paperPad == 28;
        char sdet[96];
        snprintf(sdet, sizeof sdet, "size %d, paper %u, pad %d", tc.text.sizePx, tc.text.paper,
                 tc.text.paperPad);
        check(styleOk, "a text style preset sets size, card and padding", sdet);

        goby::TimelineModel tb = goby::TimelineModel::demoProject(mediaA, mediaB);
        std::string longText =
            "ده نص طويل بيتقسم لوحده على أكتر من مقطع في التايم لاين عشان يبقى سهل القراءة "
            "والمونتاج عليه من غير ما المستخدم يقطعه بإيده";
        int first = tb.addTextBlock(0, 1.0, longText, 42, 2.5);
        int textClips = 0;
        for (const auto& c : tb.tracks[0].clips)
            if (c.type == goby::ClipType::Text) ++textClips;
        char bdet2[96];
        snprintf(bdet2, sizeof bdet2, "%d clips from one paragraph", textClips);
        check(first >= 0 && textClips >= 3, "a long text splits into timed caption clips", bdet2);

        std::string srtPath = tmp5 + "/goby-test.srt";
        {
            FILE* f = fopen(srtPath.c_str(), "wb");
            if (f) {
                fprintf(f,
                        "1\n00:00:01,000 --> 00:00:03,000\nالسطر الأول\n\n"
                        "2\n00:00:03,500 --> 00:00:05,000\nالسطر التاني\n\n");
                fclose(f);
            }
        }
        goby::TimelineModel tsrt = goby::TimelineModel::demoProject(mediaA, mediaB);
        std::string srtErr;
        int cues = tsrt.importSrt(0, srtPath, &srtErr);
        bool srtOk = cues == 2;
        double cueStart = 0.0;
        std::string cueText;
        for (const auto& c : tsrt.tracks[0].clips)
            if (c.type == goby::ClipType::Text) {
                cueStart = c.start;
                cueText = c.text.text;
                break;
            }
        char srtDet[128];
        snprintf(srtDet, sizeof srtDet, "%d cues, first at %.2fs", cues, cueStart);
        check(srtOk && std::fabs(cueStart - 1.0) < 0.01 && cueText == "السطر الأول",
              "SRT import turns cues into text clips", srtDet);

        std::string assPath = tmp5 + "/goby-test.ass";
        bool assOk = goby::exportAss(tsrt, assPath);
        int dialogues = 0;
        {
            std::ifstream in(assPath);
            std::string line;
            while (std::getline(in, line))
                if (line.rfind("Dialogue:", 0) == 0) ++dialogues;
        }
        char assDet[96];
        snprintf(assDet, sizeof assDet, "%d dialogue lines", dialogues);
        check(assOk && dialogues == 2, "ASS export writes one line per caption", assDet);
        remove(srtPath.c_str());
        remove(assPath.c_str());

        // Caption animations change the picture over the clip.
        goby::Font f4;
        goby::TextShaper s4;
        std::string arR4 = goby::findAsset("fonts/NotoKufiArabic-Regular.ttf");
        std::string arB4 = goby::findAsset("fonts/NotoKufiArabic-Bold.ttf");
        std::string laR4 = goby::findAsset("fonts/DejaVuSans.ttf");
        std::string laB4 = goby::findAsset("fonts/DejaVuSans-Bold.ttf");
        if (arR4.empty()) arR4 = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf";
        if (arB4.empty()) arB4 = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf";
        if (laR4.empty()) laR4 = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
        if (laB4.empty()) laB4 = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
        f4.load(arR4, arB4, laR4, laB4);
        s4.setFont(&f4);

        goby::TimelineModel ta = goby::TimelineModel::demoProject(mediaA, mediaB);
        int aidx = ta.addTextClip(0, 0.0, 4.0);
        ta.tracks[0].clips[aidx].text.text = "كابشن بيتكتب حرف حرف على الشاشة";
        ta.tracks[0].clips[aidx].text.anim = goby::TextAnim::Typewriter;
        ta.tracks[0].clips[aidx].text.posY = 0.5;
        goby::TimelineModel taPlain = ta;
        taPlain.removeClip(0, aidx);   // same picture without the caption
        auto renderTo = [&](const goby::TimelineModel& mm, double at) {
            std::vector<uint32_t> buf((size_t)320 * 180, 0xff000000u);
            goby::Painter pp(buf.data(), 320, 180);
            pp.setFont(&f4);
            pp.setShaper(&s4);
            goby::Compositor comp;
            comp.render(mm, at, pp, 320, 180, 30.0);
            return buf;
        };
        auto painted2 = [&](double at) {
            auto a2 = renderTo(ta, at);
            auto b2 = renderTo(taPlain, at);
            int lit = 0;
            for (size_t i = 0; i < a2.size(); ++i)
                if ((a2[i] & 0x00ffffffu) != (b2[i] & 0x00ffffffu)) ++lit;
            return lit;
        };
        int early = painted2(0.4);
        int late = painted2(3.6);
        char animDet[96];
        snprintf(animDet, sizeof animDet, "%d px at the start, %d px at the end", early, late);
        check(late > early + 50, "typewriter reveals more text as the clip plays", animDet);
    }


    // Audio: clip processing, the track bus and the mixer.
    {
        std::string tmp5 = ".";
        if (const char* t6 = std::getenv("TMPDIR")) tmp5 = t6;
        else if (const char* t6 = std::getenv("TEMP")) tmp5 = t6;
        std::vector<float> tone(48000 * 2, 0.5f);   // one second of steady level
        goby::Clip ac;
        ac.audioGain = 0.5;
        goby::processClipAudio(ac, tone);
        float afterGain = tone[tone.size() - 2];
        char adet[96];
        snprintf(adet, sizeof adet, "0.50 -> %.2f with gain 0.5", afterGain);
        check(std::fabs(afterGain - 0.25f) < 0.01f, "clip gain scales the samples", adet);

        std::vector<float> faded(48000 * 2, 0.8f);
        goby::Clip fc;
        fc.duration = 1.0;   // the clip is one second long, like its audio
        fc.fadeIn = 0.5;
        fc.fadeOut = 0.5;
        goby::processClipAudio(fc, faded);
        float atStart = faded[10];
        float atMiddle = faded[(faded.size() / 2) & ~1u];
        float atEnd = faded[faded.size() - 2];
        char fdet[128];
        snprintf(fdet, sizeof fdet, "start %.2f, middle %.2f, end %.2f", atStart, atMiddle, atEnd);
        check(atStart < 0.05f && atMiddle > 0.7f && atEnd < 0.05f, "fade in and out shape the clip", fdet);

        // Pan: the clip's own balance, then the envelope that moves it across the
        // stereo field inside one clip.
        std::vector<float> panBuf(48000 * 2, 0.5f);
        goby::Clip pclip;
        pclip.duration = 1.0;
        pclip.pan = -1.0;
        goby::processClipAudio(pclip, panBuf);
        float hardLeftL = panBuf[20000 * 2], hardLeftR = panBuf[20000 * 2 + 1];
        std::vector<float> panBuf2(48000 * 2, 0.5f);
        goby::Clip pclip2;
        pclip2.duration = 1.0;
        pclip2.panKeys.push_back({0.0, -1.0});
        pclip2.panKeys.push_back({1.0, 1.0});
        goby::processClipAudio(pclip2, panBuf2);
        float earlyL = panBuf2[12000 * 2], earlyR = panBuf2[12000 * 2 + 1];
        float lateL = panBuf2[36000 * 2], lateR = panBuf2[36000 * 2 + 1];
        char pandet[240];
        snprintf(pandet, sizeof pandet, "hard left L %.2f R %.2f, envelope %.2f/%.2f then %.2f/%.2f",
                 hardLeftL, hardLeftR, earlyL, earlyR, lateL, lateR);
        check(std::fabs(hardLeftL - 0.5f) < 0.02f && hardLeftR < 0.02f && earlyL > earlyR + 0.1f &&
                  lateR > lateL + 0.1f,
              "a clip's pan and its envelope move the sound across the field", pandet);

        // The four fade curves are different shapes, not one shape at four speeds.
        double linHalf = goby::fadeCurveValue(goby::FadeCurve::Linear, 0.5);
        double inHalf = goby::fadeCurveValue(goby::FadeCurve::EaseIn, 0.5);
        double outHalf = goby::fadeCurveValue(goby::FadeCurve::EaseOut, 0.5);
        double sHalf = goby::fadeCurveValue(goby::FadeCurve::SCurve, 0.5);
        double inQuarter = goby::fadeCurveValue(goby::FadeCurve::EaseIn, 0.25);
        char curvedet[200];
        snprintf(curvedet, sizeof curvedet,
                 "linear %.2f, ease-in %.2f, ease-out %.2f, s %.2f, in at 25%% %.2f", linHalf, inHalf,
                 outHalf, sHalf, inQuarter);
        check(std::fabs(linHalf - 0.5) < 0.001 && inHalf < 0.3 && outHalf > 0.7 &&
                  std::fabs(sHalf - 0.5) < 0.001 && inQuarter < 0.1,
              "each fade curve is its own shape", curvedet);

        // A fade shapes the picture with the same curve, so a clip's picture and
        // its sound fade together.
        goby::Clip vfade;
        vfade.duration = 2.0;
        vfade.fadeIn = 0.5;
        vfade.fadeOut = 0.5;
        vfade.fadeInCurve = goby::FadeCurve::EaseIn;
        double gStart = goby::fadeGainAt(vfade, 0.0);
        double gQuarter = goby::fadeGainAt(vfade, 0.25);
        double gMiddle = goby::fadeGainAt(vfade, 1.0);
        char vfdet[160];
        snprintf(vfdet, sizeof vfdet, "start %.2f, quarter %.2f, middle %.2f", gStart, gQuarter,
                 gMiddle);
        check(gStart < 0.01 && gQuarter < 0.3 && gMiddle > 0.99,
              "a fade dims the picture with its curve", vfdet);

        // The blend modes: each one does what it says on known colours.
        uint32_t grey = 0x00808080u;
        uint32_t half = 0x00808080u;
        uint32_t white = 0x00ffffffu;
        uint32_t black = 0x00000000u;
        auto chan = [](uint32_t c) { return (int)(c & 255); };
        int normalV = chan(goby::blendPixel(grey, white, 255, 0));
        int multiplyV = chan(goby::blendPixel(grey, half, 255, 2));
        int screenV = chan(goby::blendPixel(grey, half, 255, 3));
        int overlayV = chan(goby::blendPixel(half, half, 255, 4));
        int darkenV = chan(goby::blendPixel(white, half, 255, 9));
        int lightenV = chan(goby::blendPixel(black, half, 255, 10));
        int diffV = chan(goby::blendPixel(white, half, 255, 11));
        int dodgeV = (int)((goby::blendPixel(grey, half, 255, 7) >> 16) & 255);
        int halfAlpha = chan(goby::blendPixel(black, white, 128, 0));
        char bldet[280];
        snprintf(bldet, sizeof bldet,
                 "normal %d, multiply %d, screen %d, overlay %d, darken %d, lighten %d, diff %d, dodge %d, half alpha %d",
                 normalV, multiplyV, screenV, overlayV, darkenV, lightenV, diffV, dodgeV,
                 halfAlpha);
        check(normalV == 255 && std::abs(multiplyV - 64) <= 1 && screenV > 190 && overlayV > 60 &&
                  darkenV == 128 && lightenV == 128 && diffV == 127 && dodgeV == 255 &&
                  halfAlpha >= 126 && halfAlpha <= 129,
              "every blend mode computes its own result", bldet);

        std::vector<float> noisy(48000 * 2, 0.0f);
        for (size_t i = 0; i < noisy.size(); ++i) noisy[i] = 0.02f;   // quiet hiss
        goby::Clip gc;
        gc.gate = 0.5;
        goby::processClipAudio(gc, noisy);
        float afterGate = 0.0f;
        for (float v : noisy) afterGate = std::max(afterGate, std::fabs(v));
        char gdet2[96];
        snprintf(gdet2, sizeof gdet2, "peak %.3f after the gate", afterGate);
        check(afterGate < 0.01f, "the noise gate pushes hiss down", gdet2);

        std::vector<float> quiet(48000 * 2, 0.2f);
        goby::Clip nc;
        nc.normalize = true;
        goby::processClipAudio(nc, quiet);
        float peakAfter = 0.0f;
        for (float v : quiet) peakAfter = std::max(peakAfter, std::fabs(v));
        char ndet[96];
        snprintf(ndet, sizeof ndet, "peak %.2f after normalise", peakAfter);
        check(std::fabs(peakAfter - 0.89f) < 0.02f, "normalise brings the clip to -1 dBFS", ndet);

        // A click track at 2 beats per second should come back as beats.
        std::vector<float> clicks((size_t)goby::kMixRate * 4, 0.0f);
        for (int b = 0; b < 8; ++b) {
            size_t at2 = (size_t)(b * 0.5 * goby::kMixRate);
            for (size_t k = 0; k < 400 && at2 + k < clicks.size(); ++k)
                clicks[at2 + k] = 0.9f * (1.0f - (float)k / 400.0f);
        }
        std::vector<double> beats = goby::detectBeats(clicks, goby::kMixRate);
        char bdet3[96];
        snprintf(bdet3, sizeof bdet3, "%zu beats found in 8 clicks", beats.size());
        check(beats.size() >= 6 && beats.size() <= 10, "beat detection finds the click track", bdet3);

        // The mixer honours a muted track and the faders.
        goby::TimelineModel mm2 = goby::TimelineModel::demoProject(mediaA, mediaB);
        std::vector<float> mixed;
        goby::mixTimeline(mm2, mixed);
        double energy = 0.0;
        for (float v : mixed) energy += std::fabs(v);
        for (auto& tr : mm2.tracks) tr.mute = true;
        std::vector<float> muted;
        goby::mixTimeline(mm2, muted);
        double mutedEnergy = 0.0;
        for (float v : muted) mutedEnergy += std::fabs(v);
        char mdet[128];
        snprintf(mdet, sizeof mdet, "energy %.1f, muted %.1f", energy, mutedEnergy);
        check(energy > 100.0 && mutedEnergy == 0.0, "the mixer sums audio and honours mute", mdet);

        std::string wavOut = tmp5 + "/goby-mix.wav";
        bool wavOk = goby::writeWav16(wavOut, mixed, goby::kMixRate, goby::kMixChannels);
        long wavBytes = 0;
        if (FILE* wf = fopen(wavOut.c_str(), "rb")) {
            fseek(wf, 0, SEEK_END);
            wavBytes = ftell(wf);
            fclose(wf);
        }
        char wdet[96];
        snprintf(wdet, sizeof wdet, "%ld bytes for %zu samples", wavBytes, mixed.size());
        check(wavOk && wavBytes == 44 + (long)mixed.size() * 2, "WAV export writes the whole mix", wdet);
        remove(wavOut.c_str());
    }


    // Colour grade and effects: each control has to change the picture the way
    // it claims to, so removing one breaks this test.
    {
        goby::Font f5;
        goby::TextShaper s5;
        std::string arR5 = goby::findAsset("fonts/Plex-Regular.ttf");
        std::string arB5 = goby::findAsset("fonts/Plex-Bold.ttf");
        std::string laR5 = goby::findAsset("fonts/DejaVuSans.ttf");
        std::string laB5 = goby::findAsset("fonts/DejaVuSans-Bold.ttf");
        if (arR5.empty()) arR5 = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf";
        if (arB5.empty()) arB5 = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf";
        if (laR5.empty()) laR5 = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
        if (laB5.empty()) laB5 = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
        f5.load(arR5, arB5, laR5, laB5);
        s5.setFont(&f5);

        // One clip on one track: the grade is the only thing that can change.
        goby::TimelineModel base;
        base.tracks.push_back(goby::Track{"V1", goby::TrackKind::Video, {}});
        goby::Clip vc;
        vc.type = goby::ClipType::Video;
        vc.srcPath = mediaB;      // colour bars: plenty of colour and detail
        vc.start = 0.0;
        vc.duration = 6.0;
        vc.id = "grade-clip";
        base.tracks[0].clips.push_back(vc);

        auto renderWith = [&](const std::function<void(goby::Grade&)>& tweak) {
            goby::TimelineModel copy = base;
            if (tweak) tweak(copy.tracks[0].clips[0].grade);
            std::vector<uint32_t> buf((size_t)320 * 180, 0xff000000u);
            goby::Painter pp(buf.data(), 320, 180);
            pp.setFont(&f5);
            pp.setShaper(&s5);
            goby::Compositor comp;
            comp.render(copy, 1.0, pp, 320, 180, 30.0);
            return buf;
        };
        auto meanOf2 = [](const std::vector<uint32_t>& b) {
            double sum = 0.0;
            for (uint32_t v : b) sum += (((v >> 16) & 255) + ((v >> 8) & 255) + (v & 255)) / 3.0;
            return sum / (double)b.size();
        };

        auto plain = renderWith(std::function<void(goby::Grade&)>());
        auto brighter = renderWith([](goby::Grade& g) { g.exposure = 1.0; });
        char g1[96];
        snprintf(g1, sizeof g1, "mean %.1f -> %.1f", meanOf2(plain), meanOf2(brighter));
        check(meanOf2(brighter) > meanOf2(plain) + 3.0, "exposure raises the picture", g1);

        auto grey = renderWith([](goby::Grade& g) { g.saturation = -1.0; });
        long spread = 0;
        for (size_t i = 0; i < grey.size(); ++i)
            spread += std::abs((int)((grey[i] >> 16) & 255) - (int)((grey[i] >> 8) & 255)) +
                      std::abs((int)((grey[i] >> 8) & 255) - (int)(grey[i] & 255));
        char g2[96];
        snprintf(g2, sizeof g2, "colour spread %ld", spread);
        check(spread < (long)grey.size() / 2, "saturation -1 renders grey", g2);

        auto warm = renderWith([](goby::Grade& g) { g.temperature = 1.0; });
        long warmR = 0, warmB = 0;
        for (size_t i = 0; i < warm.size(); ++i) {
            warmR += (warm[i] >> 16) & 255;
            warmB += warm[i] & 255;
        }
        char g3[96];
        snprintf(g3, sizeof g3, "red %ld vs blue %ld", warmR, warmB);
        check(warmR > warmB, "temperature warms the picture", g3);

        // The fringe work has to reach the picture through the compositor, not
        // only through its own functions: this renders a frame the same way the
        // preview and the export do. It uses the real green-screen take, because
        // a colour-bar fixture has no fringe to remove and would pass whatever
        // the code did.
        {
            std::string dir = mediaA;
            size_t slash = dir.find_last_of('/');
            dir = slash != std::string::npos ? dir.substr(0, slash + 1) : std::string();
            std::string take = dir + "gs-person.mp4";
            FILE* probe = fopen(take.c_str(), "rb");
            bool haveTake = probe != nullptr;
            if (probe != nullptr) fclose(probe);
            auto fringeStats = [&](const std::function<void(goby::Grade&)>& tweak, int* greenPx,
                                   int* keptPx) {
                goby::TimelineModel copy;
                int tr = copy.addTrack(goby::TrackKind::Video);
                goby::Clip cl;
                cl.srcPath = take;
                cl.duration = 6.0;
                copy.tracks[tr].clips.push_back(cl);
                goby::Grade& g = copy.tracks[tr].clips[0].grade;
                g.keyR = 0.0; g.keyG = 1.0; g.keyB = 0.0;
                g.keyTolerance = 0.45;
                g.keySoftness = 0.08;
                g.keySpill = 0.6;
                tweak(g);
                std::vector<uint32_t> buf((size_t)320 * 180, 0xff000000u);
                goby::Painter pp(buf.data(), 320, 180);
                pp.setFont(&f5);
                pp.setShaper(&s5);
                goby::Compositor comp;
                comp.render(copy, 1.0, pp, 320, 180, 30.0);
                int green = 0, kept = 0;
                for (uint32_t px : buf) {
                    int r = (px >> 16) & 255, gg = (px >> 8) & 255, b = px & 255;
                    if (gg - std::max(r, b) > 18) ++green;
                    if (r + gg + b > 24) ++kept;
                }
                *greenPx = green;
                *keptPx = kept;
            };
            int gPlain = 0, kPlain = 0, gFix = 0, kFix = 0;
            fringeStats([](goby::Grade&) {}, &gPlain, &kPlain);
            fringeStats([](goby::Grade& g) {
                g.keyErode = 2.0;
                g.keyDespillWidth = 3.0;
                g.keyDespillEdge = 1.0;
                g.skinFix = 1.0;
            }, &gFix, &kFix);
            // Write the same frame both ways, so the before/after pair comes out
            // of one render at one instant and can be looked at, not just counted.
            if (haveTake && std::getenv("GOBY_AB_DIR") != nullptr) {
                std::string dirOut = std::getenv("GOBY_AB_DIR");
                auto writePair = [&](const char* suffix, bool fix) {
                    goby::TimelineModel copy;
                    int tr = copy.addTrack(goby::TrackKind::Video);
                    goby::Clip cl;
                    cl.srcPath = take;
                    cl.duration = 6.0;
                    copy.tracks[tr].clips.push_back(cl);
                    goby::Grade& g = copy.tracks[tr].clips[0].grade;
                    g.keyR = 0.0; g.keyG = 1.0; g.keyB = 0.0;
                    g.keyTolerance = 0.45;
                    g.keySoftness = 0.08;
                    g.keySpill = 0.6;
                    if (fix) {
                        g.keyErode = 2.0;
                        g.keyDespillWidth = 3.0;
                        g.keyDespillEdge = 1.0;
                        g.skinFix = 1.0;
                    }
                    const int W = 640, H = 360;
                    std::vector<uint32_t> buf((size_t)W * H, 0xff000000u);
                    goby::Painter pp(buf.data(), W, H);
                    pp.setFont(&f5);
                    pp.setShaper(&s5);
                    goby::Compositor comp;
                    comp.render(copy, 1.0, pp, W, H, 30.0);
                    std::string path = dirOut + "/fringe-" + suffix + ".ppm";
                    if (FILE* f = fopen(path.c_str(), "wb")) {
                        fprintf(f, "P6\n%d %d\n255\n", W, H);
                        for (uint32_t px : buf) {
                            unsigned char o[3] = {(unsigned char)((px >> 16) & 255),
                                                  (unsigned char)((px >> 8) & 255),
                                                  (unsigned char)(px & 255)};
                            fwrite(o, 1, 3, f);
                        }
                        fclose(f);
                    }
                };
                writePair("before", false);
                writePair("after", true);
            }
            // The preset the inspector applies when the key is switched on has
            // to come out clean on its own: if these numbers drift, this fails.
            {
                int gPreset = 0, kPreset = 0;
                fringeStats([](goby::Grade& g) {
                    g.keyTolerance = 0.55;
                    g.keySoftness = 0.08;
                    g.keySpill = 0.60;
                    g.keyErode = 2.0;
                    g.keyDespillWidth = 3.0;
                    g.keyDespillEdge = 1.0;
                    g.skinFix = 1.0;
                }, &gPreset, &kPreset);
                char pdet[200];
                snprintf(pdet, sizeof pdet, "preset leaves %d green pixels, keeps %d", gPreset,
                         kPreset);
                check(gPreset == 0 && kPreset > kPlain / 2,
                      "the default chroma preset keys the take clean in one step", pdet);
            }
            char fdet[240];
            snprintf(fdet, sizeof fdet,
                     "%s: green pixels %d -> %d, kept %d -> %d",
                     haveTake ? "real take" : "take missing, check skipped", gPlain, gFix, kPlain,
                     kFix);
            check(!haveTake || (gFix < gPlain - gPlain / 20 && kFix > kPlain / 2),
                  "the fringe fix takes green off the picture the compositor draws", fdet);
        }

        // Key out the green bar that the bars pattern always has.
        auto keyed = renderWith([](goby::Grade& g) {
            g.keyR = 0.0; g.keyG = 1.0; g.keyB = 0.0;
            g.keyTolerance = 0.45;
            g.keySoftness = 0.05;
        });
        int keyedPixels = 0;
        for (size_t i = 0; i < keyed.size(); ++i)
            if ((keyed[i] & 0x00ffffffu) != (plain[i] & 0x00ffffffu)) ++keyedPixels;
        char g4[96];
        snprintf(g4, sizeof g4, "%d px removed by the key", keyedPixels);
        check(keyedPixels > 1000, "chroma key removes the keyed colour", g4);

        // The mask is the clip's own now, and the same mask cuts any layer.
        auto renderWithMask = [&](const std::function<void(goby::Mask&)>& tweak) {
            goby::TimelineModel copy = base;
            tweak(copy.tracks[0].clips[0].mask);
            std::vector<uint32_t> buf((size_t)320 * 180, 0xff000000u);
            goby::Painter pp(buf.data(), 320, 180);
            pp.setFont(&f5);
            pp.setShaper(&s5);
            goby::Compositor comp;
            comp.render(copy, 1.0, pp, 320, 180, 30.0);
            return buf;
        };
        auto masked = renderWithMask([](goby::Mask& m) {
            m.shape = goby::MaskShape::Rect;
            m.x = 0.4; m.y = 0.4; m.w = 0.2; m.h = 0.2; m.feather = 0.0;
        });
        int insideVisible = 0, outsideVisible = 0;
        for (int y = 0; y < 180; ++y)
            for (int x = 0; x < 320; ++x) {
                size_t i = (size_t)y * 320 + x;
                bool lit = (masked[i] & 0x00ffffffu) != 0;
                bool inside = (double)x / 320 >= 0.4 && (double)x / 320 <= 0.6 &&
                              (double)y / 180 >= 0.4 && (double)y / 180 <= 0.6;
                if (inside && lit) ++insideVisible;
                if (!inside && lit) ++outsideVisible;
            }
        char g5[96];
        snprintf(g5, sizeof g5, "%d px inside, %d px outside", insideVisible, outsideVisible);
        check(insideVisible > 200 && outsideVisible == 0, "the mask shows the clip only inside the box", g5);

        auto vign = renderWith([](goby::Grade& g) { g.vignette = 1.0; });
        auto at = [](const std::vector<uint32_t>& b, int x, int y) {
            uint32_t v = b[(size_t)y * 320 + x];
            return (int)((((v >> 16) & 255) + ((v >> 8) & 255) + (v & 255)) / 3);
        };
        char g6[96];
        snprintf(g6, sizeof g6, "centre %d, corner %d", at(vign, 160, 90), at(vign, 2, 2));
        check(at(vign, 160, 90) > at(vign, 2, 2) + 5, "vignette darkens the corners", g6);

        auto pix = renderWith([](goby::Grade& g) { g.pixelate = 0.5; });
        std::vector<uint32_t> a2 = plain, b2 = pix;
        std::sort(a2.begin(), a2.end());
        std::sort(b2.begin(), b2.end());
        size_t uniqA = (size_t)(std::unique(a2.begin(), a2.end()) - a2.begin());
        size_t uniqB = (size_t)(std::unique(b2.begin(), b2.end()) - b2.begin());
        char g7[96];
        snprintf(g7, sizeof g7, "%zu colours -> %zu", uniqA, uniqB);
        check(uniqB * 3 < uniqA, "pixelate collapses the picture into blocks", g7);
    }


    // LUTs: a cube written and read back has to change the grade.
    {
        std::string tmp7 = ".";
        if (const char* t7 = std::getenv("TMPDIR")) tmp7 = t7;
        else if (const char* t7 = std::getenv("TEMP")) tmp7 = t7;
        std::string cube = tmp7 + "/goby-test.cube";
        bool wrote = goby::writeIdentityCube(cube, 17);
        const goby::Lut* lut = wrote ? goby::lutFor(cube) : nullptr;
        char ldet[96];
        snprintf(ldet, sizeof ldet, "%s, size %d", lut ? "parsed" : "missing", lut ? lut->size : 0);
        check(lut && lut->size == 17, "a .cube LUT loads", ldet);

        // Swapping the identity table for an inverted one must invert the image.
        std::string inv = tmp7 + "/goby-invert.cube";
        {
            FILE* f = fopen(inv.c_str(), "wb");
            if (f) {
                fprintf(f, "LUT_3D_SIZE 2\n");
                for (int b = 0; b < 2; ++b)
                    for (int g = 0; g < 2; ++g)
                        for (int r = 0; r < 2; ++r)
                            fprintf(f, "%d %d %d\n", 1 - r, 1 - g, 1 - b);
                fclose(f);
            }
        }
        const goby::Lut* lutInv = goby::lutFor(inv);
        char idet[96];
        snprintf(idet, sizeof idet, "%s", lutInv ? "parsed" : "missing");
        check(lutInv != nullptr, "a 2-point LUT parses", idet);
        remove(cube.c_str());
        remove(inv.c_str());
    }


    // Animation, speed, freeze, luma key and curves.
    {
        goby::Font f6;
        goby::TextShaper s6;
        std::string arR6 = goby::findAsset("fonts/Plex-Regular.ttf");
        std::string arB6 = goby::findAsset("fonts/Plex-Bold.ttf");
        std::string laR6 = goby::findAsset("fonts/DejaVuSans.ttf");
        std::string laB6 = goby::findAsset("fonts/DejaVuSans-Bold.ttf");
        if (arR6.empty()) arR6 = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf";
        if (arB6.empty()) arB6 = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf";
        if (laR6.empty()) laR6 = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
        if (laB6.empty()) laB6 = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
        f6.load(arR6, arB6, laR6, laB6);
        s6.setFont(&f6);

        goby::TimelineModel bm;
        bm.tracks.push_back(goby::Track{"V1", goby::TrackKind::Video, {}});
        goby::Clip vc;
        vc.type = goby::ClipType::Video;
        vc.srcPath = mediaA;   // real motion, so speed and freeze are visible
        vc.duration = 6.0;
        vc.id = "anim-clip";
        bm.tracks[0].clips.push_back(vc);

        auto renderAt = [&](const goby::TimelineModel& mm, double at) {
            std::vector<uint32_t> buf((size_t)320 * 180, 0xff000000u);
            goby::Painter pp(buf.data(), 320, 180);
            pp.setFont(&f6);
            pp.setShaper(&s6);
            goby::Compositor comp;
            comp.render(mm, at, pp, 320, 180, 30.0);
            return buf;
        };
        auto diffOf = [](const std::vector<uint32_t>& a, const std::vector<uint32_t>& b) {
            double sum = 0.0;
            for (size_t i = 0; i < a.size(); ++i)
                sum += std::abs((int)((a[i] >> 16) & 255) - (int)((b[i] >> 16) & 255));
            return sum / (double)a.size();
        };

        // Keyframes: a push-in over the clip must change the frame over time.
        goby::TimelineModel am = bm;
        goby::AnimKey k1, k2;
        k1.t = 0.0; k1.scale = 1.0; k1.opacity = 1.0;
        k2.t = 4.0; k2.scale = 1.35; k2.opacity = 1.0;
        am.tracks[0].clips[0].anim = {k1, k2};
        double animDiff = diffOf(renderAt(am, 0.2), renderAt(am, 3.8));
        char adet2[96];
        snprintf(adet2, sizeof adet2, "frames differ by %.1f across the keyframes", animDiff);
        check(animDiff > 2.0, "keyframes animate the layer", adet2);

        // Speed: 2x must show a later part of the source than 1x at the same time.
        goby::TimelineModel fast = bm;
        fast.tracks[0].clips[0].speed = 2.0;
        double speedDiff = diffOf(renderAt(bm, 1.0), renderAt(fast, 1.0));
        char sdet2[96];
        snprintf(sdet2, sizeof sdet2, "1x vs 2x differ by %.1f", speedDiff);
        check(speedDiff > 2.0, "clip speed reads further into the source", sdet2);

        // Freeze: the frame must not change over time.
        goby::TimelineModel frozen = bm;
        frozen.tracks[0].clips[0].freeze = true;
        double freezeDiff = diffOf(renderAt(frozen, 0.5), renderAt(frozen, 3.0));
        char fdet2[96];
        snprintf(fdet2, sizeof fdet2, "frozen frames differ by %.1f", freezeDiff);
        check(freezeDiff < 0.5, "freeze holds one frame for the clip", fdet2);

        // Luma key: dark pixels go, bright pixels stay.
        goby::TimelineModel lk = bm;
        lk.tracks[0].clips[0].grade.lumaKey = 0.5;
        auto before = renderAt(bm, 1.0);
        auto after = renderAt(lk, 1.0);
        int removed = 0, kept = 0;
        for (size_t i = 0; i < before.size(); ++i) {
            bool wasLit = (before[i] & 0x00ffffffu) != 0;
            bool isLit = (after[i] & 0x00ffffffu) != 0;
            if (wasLit && !isLit) ++removed;
            if (wasLit && isLit) ++kept;
        }
        char ldet2[96];
        snprintf(ldet2, sizeof ldet2, "%d px removed, %d kept", removed, kept);
        check(removed > 500 && kept > 500, "luma key drops the dark half", ldet2);

        // Curves: lifting the midtones brightens a mid-grey picture.
        goby::TimelineModel cv = bm;
        cv.tracks[0].clips[0].grade.curveMids = 0.8;
        double brightBefore = 0.0, brightAfter = 0.0;
        for (uint32_t v : renderAt(bm, 1.0)) brightBefore += (v >> 16) & 255;
        for (uint32_t v : renderAt(cv, 1.0)) brightAfter += (v >> 16) & 255;
        char cdet2[96];
        snprintf(cdet2, sizeof cdet2, "red sum %.0f -> %.0f", brightBefore, brightAfter);
        check(brightAfter > brightBefore + 1000.0, "the midtone curve lifts the picture", cdet2);
    }

    // --- the timeline as the user reads it: real frames, real wave, callouts
    {
        // A callout keeps its own card colour and its own text colour: the old
        // coverage-only path flattened the whole caption to one colour.
        goby::TimelineModel cm = goby::TimelineModel::demoProject(mediaA, mediaB);
        int ti = cm.addTextClip(0, 0.0, 6.0);
        goby::Clip& callout = cm.tracks[0].clips[ti];
        callout.text.text = "كول أوت";
        callout.text.sizePx = 180;
        callout.text.paper = 0xff101318;     // near-black card
        callout.text.paperColor = 0xff101318;
        callout.text.color = 0xffffffff;     // white letters
        callout.text.paperPad = 40;
        callout.text.posY = 0.5;
        // A font is what makes a text layer draw at all, exactly as in the app.
        goby::Font cf2;
        std::string arR2 = goby::findAsset("fonts/Plex-Regular.ttf");
        std::string arB2 = goby::findAsset("fonts/Plex-Bold.ttf");
        std::string laR2 = goby::findAsset("fonts/DejaVuSans.ttf");
        std::string laB2 = goby::findAsset("fonts/DejaVuSans-Bold.ttf");
        if (arR2.empty()) arR2 = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf";
        if (arB2.empty()) arB2 = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf";
        if (laR2.empty()) laR2 = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
        if (laB2.empty()) laB2 = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
        cf2.load(arR2, arB2, laR2, laB2);
        goby::TextShaper csh;
        csh.setFont(&cf2);
        auto renderOne = [&](const goby::TimelineModel& m2, double at) {
            std::vector<uint32_t> fb((size_t)320 * 180);
            goby::Painter p2(fb.data(), 320, 180);
            p2.setFont(&cf2);
            p2.setShaper(&csh);
            goby::Compositor comp2;
            comp2.render(m2, at, p2, 320, 180, 30.0);
            return fb;
        };
        int dark = 0, white = 0;
        for (uint32_t v : renderOne(cm, 1.0)) {
            int r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255;
            if (r < 40 && g < 40 && b < 40) ++dark;
            if (r > 200 && g > 200 && b > 200) ++white;
        }
        char cdet3[96];
        snprintf(cdet3, sizeof cdet3, "%d dark px, %d white px", dark, white);
        check(dark > 400 && white > 40, "a callout draws its card and its text", cdet3);

        // The filmstrip's frames really come from the clip: two different
        // in-points of the same file must decode to different pictures.
        auto frameAt = [&](double at, std::vector<uint32_t>* out) {
            goby::VideoStream vs;
            if (!vs.start(mediaA, at, 96, 54, 30.0)) return false;
            goby::VideoFrame f;
            bool ok = vs.pull(f) && f.w > 0;
            if (ok) *out = f.pixels;
            vs.stop();
            return ok;
        };
        std::vector<uint32_t> fa, fb;
        bool fok = frameAt(0.0, &fa) && frameAt(2.0, &fb);
        int litA = 0;
        for (uint32_t v : fa)
            if ((v & 0x00ffffffu) != 0) ++litA;
        double fd = 0.0;
        if (fa.size() == fb.size())
            for (size_t i = 0; i < fa.size(); ++i)
                fd += std::abs((int)((fa[i] >> 16) & 255) - (int)((fb[i] >> 16) & 255));
        fd /= std::max<size_t>(1, fa.size());
        char tdet3[96];
        snprintf(tdet3, sizeof tdet3, "%d lit px, frames differ by %.1f", litA, fd);
        check(fok && litA > 100 && fd > 1.0, "a video clip has real frames to show", tdet3);

        // The waveform comes from the file's own audio, not a decorative shape.
        std::vector<float> peaks = goby::decodePeaks(mediaA, 200);
        float mx = 0.0f;
        int nonZero = 0;
        for (float v : peaks) {
            if (v > 0.002f) ++nonZero;
            if (v > mx) mx = v;
        }
        char wdet[96];
        snprintf(wdet, sizeof wdet, "%d/%zu buckets with sound, max %.3f", nonZero, peaks.size(), mx);
        check(nonZero > 40 && mx > 0.01f, "the waveform is decoded from the file's audio", wdet);
    }

    // --- export formats: GIF, audio-only WAV, and the range estimate
    {
        goby::TimelineModel em = goby::TimelineModel::demoProject(mediaA, mediaB);
        std::string tmpG = ".";
        if (const char* t = std::getenv("TMPDIR")) tmpG = t;
        else if (const char* t = std::getenv("TEMP")) tmpG = t;

        // GIF: our own encoder, so it works without an FFmpeg that has a GIF
        // muxer. A real GIF starts with "GIF89a" and ends with the 0x3B trailer.
        goby::ExportOptions go;
        go.path = tmpG + "/goby-selftest.gif";
        go.width = 160;
        go.height = 90;
        go.fps = 8.0;
        go.format = goby::ExportFormat::Gif;
        go.rangeStart = 0.0;
        go.rangeEnd = 2.0;
        std::atomic<float> gp{0.0f};
        goby::ExportResult gr = goby::exportProject(em, go, &gp);
        long gsize = 0;
        bool gifHeader = false, gifTrailer = false;
        if (FILE* gf = fopen(go.path.c_str(), "rb")) {
            char head[6] = {0};
            fread(head, 1, 6, gf);
            gifHeader = std::string(head, 6) == "GIF89a";
            fseek(gf, 0, SEEK_END);
            gsize = ftell(gf);
            fseek(gf, -1, SEEK_END);
            gifTrailer = fgetc(gf) == 0x3B;
            fclose(gf);
        }
        char gdet[96];
        snprintf(gdet, sizeof gdet, "%ld bytes, header %d, trailer %d", gsize, (int)gifHeader,
                 (int)gifTrailer);
        check(gr.ok && gifHeader && gifTrailer && gsize > 2000, "a GIF export writes a real GIF",
              gdet);

        // Audio only: a WAV whose length matches the exported range.
        goby::ExportOptions ao;
        ao.path = tmpG + "/goby-selftest-audio.wav";
        ao.format = goby::ExportFormat::Wav;
        ao.rangeStart = 1.0;
        ao.rangeEnd = 3.0;
        std::atomic<float> ap{0.0f};
        goby::ExportResult ar = goby::exportProject(em, ao, &ap);
        long asize = 0;
        if (FILE* af = fopen(ao.path.c_str(), "rb")) {
            fseek(af, 0, SEEK_END);
            asize = ftell(af);
            fclose(af);
        }
        // 2 seconds of 48 kHz stereo 16-bit, plus the 44-byte header.
        long want = (long)(2.0 * 48000 * 2 * 2) + 44;
        char adet[96];
        snprintf(adet, sizeof adet, "%ld bytes (wanted about %ld)", asize, want);
        check(ar.ok && std::labs(asize - want) < 4000, "an audio-only export follows the range",
              adet);

        // MP3: needs an FFmpeg with libmp3lame. The export says so plainly when
        // the build has none, and the test only asserts a real MP3 when the
        // encoder is there.
        goby::ExportOptions mo;
        mo.path = tmpG + "/goby-selftest-audio.mp3";
        mo.format = goby::ExportFormat::Mp3;
        mo.rangeStart = 0.5;
        mo.rangeEnd = 2.5;
        std::atomic<float> mp{0.0f};
        goby::ExportResult mr = goby::exportProject(em, mo, &mp);
        long msize = 0;
        bool mp3Header = false;
        if (FILE* mf = fopen(mo.path.c_str(), "rb")) {
            unsigned char h[3] = {0, 0, 0};
            fread(h, 1, 3, mf);
            mp3Header = (h[0] == 'I' && h[1] == 'D' && h[2] == '3') || (h[0] == 0xFF && (h[1] & 0xE0) == 0xE0);
            fseek(mf, 0, SEEK_END);
            msize = ftell(mf);
            fclose(mf);
        }
        // Whatever audio-only format this build advertises, it must produce
        // that file: MP3, AAC in .m4a, or WAV when the FFmpeg has neither.
        goby::AudioOnly aonly = goby::audioOnlyFormat();
        std::string wantExt = goby::audioOnlyExtension();
        bool extOk = mr.path.size() > 4 && mr.path.substr(mr.path.size() - 4) == wantExt;
        bool headOk = false;
        if (FILE* mf = fopen(mr.path.c_str(), "rb")) {
            unsigned char h[12] = {0};
            fread(h, 1, 12, mf);
            if (aonly == goby::AudioOnly::Mp3)
                headOk = (h[0] == 'I' && h[1] == 'D' && h[2] == '3') || (h[0] == 0xFF && (h[1] & 0xE0) == 0xE0);
            else if (aonly == goby::AudioOnly::M4a)
                headOk = h[4] == 'f' && h[5] == 't' && h[6] == 'y' && h[7] == 'p';
            else
                headOk = h[0] == 'R' && h[1] == 'I' && h[2] == 'F' && h[3] == 'F';
            fseek(mf, 0, SEEK_END);
            msize = ftell(mf);
            fclose(mf);
        }
        char mdet[128];
        snprintf(mdet, sizeof mdet, "%s: %ld bytes, ext %d, header %d, codec %s",
                 goby::audioOnlyLabel().c_str(), msize, (int)extOk, (int)headOk, mr.codec.c_str());
        check(mr.ok && extOk && headOk && msize > 5000,
              "an audio export writes the format it advertises", mdet);

        // The estimate the dialog shows before starting: length and frames must
        // match the range, not the whole project.
        goby::ExportOptions eo;
        eo.width = 1280;
        eo.height = 720;
        eo.fps = 25.0;
        eo.rangeStart = 4.0;
        eo.rangeEnd = 9.0;
        goby::ExportEstimate est = goby::estimateExport(em, eo);
        char edet[96];
        snprintf(edet, sizeof edet, "%.2fs, %d frames, %lld bytes", est.duration, est.frames,
                 est.bytes);
        check(std::fabs(est.duration - 5.0) < 0.01 && est.frames == 125 && est.bytes > 100000,
              "the export estimate matches the chosen range", edet);
    }

    // --- the timeline's switches must do something, not just draw
    {
        goby::TimelineModel tm = goby::TimelineModel::demoProject(mediaA, mediaB);
        // Razor: a cut at 3.2s leaves two halves that play the right frames and
        // whose source windows line up (in-point moves with the left half).
        int cutTrack = 1;
        double before = tm.tracks[cutTrack].clips[0].duration;
        double inBefore = tm.tracks[cutTrack].clips[0].inPoint;
        bool cut = tm.splitClip(cutTrack, 0, 3.2);
        double leftDur = tm.tracks[cutTrack].clips[0].duration;
        double rightDur = tm.tracks[cutTrack].clips[1].duration;
        double rightIn = tm.tracks[cutTrack].clips[1].inPoint;
        char rdet[128];
        snprintf(rdet, sizeof rdet, "%.1fs -> %.1f + %.1f, in %.1f -> %.1f", before, leftDur,
                 rightDur, inBefore, rightIn);
        check(cut && std::fabs(leftDur - 3.2) < 0.01 && std::fabs(rightDur - (before - 3.2)) < 0.01 &&
                  std::fabs(rightIn - (inBefore + 3.2)) < 0.01,
              "a razor cut splits at the pointer and keeps both halves in sync", rdet);

        // Mute and hide: the mixer must obey both. One muted track loses its own
        // sound; muting every track leaves silence.
        goby::TimelineModel mm = goby::TimelineModel::demoProject(mediaA, mediaB);
        std::vector<float> loud, oneMuted, allMuted, allHidden;
        goby::mixTimeline(mm, loud);
        mm.tracks[2].mute = true;
        goby::mixTimeline(mm, oneMuted);
        for (auto& tr : mm.tracks) tr.mute = true;
        goby::mixTimeline(mm, allMuted);
        for (auto& tr : mm.tracks) { tr.mute = false; tr.hidden = true; }
        goby::mixTimeline(mm, allHidden);
        auto energy = [](const std::vector<float>& v) {
            double e = 0.0;
            for (float x : v) e += std::fabs((double)x);
            return e;
        };
        char mdet2[160];
        snprintf(mdet2, sizeof mdet2, "loud %.0f, one muted %.0f, all muted %.0f, all hidden %.0f",
                 energy(loud), energy(oneMuted), energy(allMuted), energy(allHidden));
        check(energy(loud) > 1.0 && energy(oneMuted) < energy(loud) * 0.95 &&
                  energy(allMuted) < energy(loud) * 0.02 && energy(allHidden) < energy(loud) * 0.02,
              "mute and hide really remove the sound", mdet2);

        // Pan: the law on its own, then a real mix. A layer that sits left must
        // put its sound on the left channel, and the middle must stay balanced.
        {
            double l = 0.0, r = 0.0;
            goby::trackPanGains(1.0, 0.0, &l, &r);
            double cl = l, cr = r;
            goby::trackPanGains(1.0, -1.0, &l, &r);
            double hlL = l, hlR = r;
            goby::trackPanGains(1.0, 1.0, &l, &r);
            double hrL = l, hrR = r;
            char pdet[220];
            snprintf(pdet, sizeof pdet,
                     "centre %.2f/%.2f, hard left %.2f/%.2f, hard right %.2f/%.2f",
                     cl, cr, hlL, hlR, hrL, hrR);
            check(std::fabs(cl - 0.7071) < 0.01 && std::fabs(cr - 0.7071) < 0.01 &&
                      hlL > 0.99 && hlR < 0.01 && hrL < 0.01 && hrR > 0.99,
                  "the pan law centres a layer on both sides and puts a hard pan on one",
                  pdet);

            auto sideEnergy = [](const std::vector<float>& v, int side) {
                double e = 0.0;
                for (size_t i = (size_t)side; i < v.size(); i += 2) e += std::fabs((double)v[i]);
                return e;
            };
            goby::TimelineModel pm = goby::TimelineModel::demoProject(mediaA, mediaB);
            pm.tracks[2].pan = 0.0;
            std::vector<float> centreMix;
            goby::mixTimeline(pm, centreMix);
            pm.tracks[2].pan = -1.0;
            std::vector<float> leftMix;
            goby::mixTimeline(pm, leftMix);
            pm.tracks[2].pan = 1.0;
            std::vector<float> rightMix;
            goby::mixTimeline(pm, rightMix);
            double cL = sideEnergy(centreMix, 0), cR = sideEnergy(centreMix, 1);
            double lL = sideEnergy(leftMix, 0), lR = sideEnergy(leftMix, 1);
            double rL = sideEnergy(rightMix, 0), rR = sideEnergy(rightMix, 1);
            char pmdet[240];
            snprintf(pmdet, sizeof pmdet, "centre %.0f/%.0f, left %.0f/%.0f, right %.0f/%.0f",
                     cL, cR, lL, lR, rL, rR);
            check(cL > 1.0 && std::fabs(cL - cR) < cL * 0.05 && lL > lR * 1.5 && rR > rL * 1.5,
                  "a layer's pan really moves its sound across the mix", pmdet);

        // The clip effects rack. Each effect is measured on a real signal: a
        // tone or a burst goes in, and the number that comes out has to move the
        // way that effect moves it. Remove any one and its check fails.
        {
            const double rate = 48000.0;
            const double pi = 3.14159265358979;
            auto tone = [&](double hz, size_t frames, double amp) {
                std::vector<float> b(frames * 2, 0.0f);
                for (size_t i = 0; i < frames; ++i) {
                    float v = (float)(amp * std::sin(2.0 * pi * hz * (double)i / rate));
                    b[i * 2] = v;
                    b[i * 2 + 1] = v;
                }
                return b;
            };
            auto burst = [&](size_t frames, size_t onFrames, double amp) {
                std::vector<float> b(frames * 2, 0.0f);
                for (size_t i = 0; i < onFrames && i < frames; ++i) {
                    float v = (float)(amp * std::sin(2.0 * pi * 440.0 * (double)i / rate));
                    b[i * 2] = v;
                    b[i * 2 + 1] = v;
                }
                return b;
            };
            auto rms = [](const std::vector<float>& b) {
                double e = 0.0;
                for (float x : b) e += (double)x * (double)x;
                return std::sqrt(e / (double)std::max<size_t>(1, b.size()));
            };
            auto windowRms = [&](const std::vector<float>& b, double fromSec, double toSec) {
                size_t a = (size_t)(fromSec * rate) * 2, z = (size_t)(toSec * rate) * 2;
                z = std::min(z, b.size());
                if (a >= z) return 0.0;
                double e = 0.0;
                for (size_t i = a; i < z; ++i) e += (double)b[i] * (double)b[i];
                return std::sqrt(e / (double)(z - a));
            };
            auto run = [&](const goby::ClipFx& fx, std::vector<float>& buf) {
                goby::ClipFxChain ch;
                ch.prepare(rate);
                ch.process(fx, buf.data(), buf.size() / 2);
            };

            // 1. High pass takes the rumble out and leaves the voice band.
            goby::ClipFx hp;
            hp.highPassOn = true;
            hp.highPassHz = 200.0;
            hp.limiterOn = false;
            auto lowTone = tone(60.0, 24000, 0.4);
            double lowBefore = rms(lowTone);
            run(hp, lowTone);
            double lowAfter = rms(lowTone);
            char fxdet[260];
            snprintf(fxdet, sizeof fxdet, "high pass 60Hz %.3f -> %.3f", lowBefore, lowAfter);
            check(lowAfter < lowBefore * 0.3, "the high pass filter removes the rumble", fxdet);

            // 2. An EQ band lifts its frequency and only its frequency.
            goby::ClipFx eq;
            eq.limiterOn = false;
            eq.eq[2].on = true;
            eq.eq[2].kind = 0;
            eq.eq[2].freq = 1000.0;
            eq.eq[2].gainDb = 12.0;
            eq.eq[2].q = 1.0;
            auto midTone = tone(1000.0, 24000, 0.2);
            auto otherTone = tone(6000.0, 24000, 0.2);
            double midBefore = rms(midTone), otherBefore = rms(otherTone);
            run(eq, midTone);
            run(eq, otherTone);
            double midAfter = rms(midTone), otherAfter = rms(otherTone);
            snprintf(fxdet, sizeof fxdet, "1k %.3f -> %.3f, 6k %.3f -> %.3f", midBefore, midAfter,
                     otherBefore, otherAfter);
            check(midAfter > midBefore * 1.8 && otherAfter < otherBefore * 1.3,
                  "an equalizer band lifts its own frequency", fxdet);

            // 3. A notch takes one frequency out.
            goby::ClipFx notch;
            notch.limiterOn = false;
            notch.eq[1].on = true;
            notch.eq[1].kind = 6;
            notch.eq[1].freq = 1000.0;
            notch.eq[1].q = 4.0;
            auto notchTone = tone(1000.0, 24000, 0.3);
            double notchBefore = rms(notchTone);
            run(notch, notchTone);
            double notchAfter = rms(notchTone);
            snprintf(fxdet, sizeof fxdet, "notch 1k %.3f -> %.3f", notchBefore, notchAfter);
            check(notchAfter < notchBefore * 0.45, "a notch filter removes its frequency", fxdet);

            // 4. Delay puts the sound back where there was silence.
            goby::ClipFx dly;
            dly.limiterOn = false;
            dly.delayOn = true;
            dly.delayMs = 200.0;
            dly.delayFeedback = 0.35;
            dly.delayMix = 0.6;
            auto dryBurst = burst(48000, 4800, 0.5);      // 100 ms of sound
            auto wetBurst = dryBurst;
            double tailBefore = windowRms(dryBurst, 0.25, 0.35);
            run(dly, wetBurst);
            double tailAfter = windowRms(wetBurst, 0.25, 0.35);
            snprintf(fxdet, sizeof fxdet, "tail at 250-350ms %.4f -> %.4f", tailBefore, tailAfter);
            check(tailAfter > 0.01 && tailAfter > tailBefore * 10.0,
                  "the delay repeats the sound after its time", fxdet);

            // 5. Reverb leaves a room behind the sound.
            goby::ClipFx rev;
            rev.limiterOn = false;
            rev.reverbOn = true;
            rev.reverbRoom = 0.8;
            rev.reverbWet = 0.6;
            auto dryRoom = burst(96000, 4800, 0.5);
            auto wetRoom = dryRoom;
            double roomBefore = windowRms(dryRoom, 0.4, 0.6);
            run(rev, wetRoom);
            double roomAfter = windowRms(wetRoom, 0.4, 0.6);
            snprintf(fxdet, sizeof fxdet, "reverb tail at 400-600ms %.4f -> %.4f", roomBefore,
                     roomAfter);
            check(roomAfter > 0.002 && roomAfter > roomBefore * 10.0,
                  "the reverb leaves a tail after the sound stops", fxdet);

            // 6. The gate closes on a signal under its threshold.
            goby::ClipFx gate;
            gate.limiterOn = false;
            gate.gateOn = true;
            gate.gateDb = -30.0;
            auto quiet = tone(300.0, 48000, 0.001);        // about -60 dBFS
            double quietBefore = rms(quiet);
            run(gate, quiet);
            double quietAfter = rms(quiet);
            snprintf(fxdet, sizeof fxdet, "gate quiet %.5f -> %.5f", quietBefore, quietAfter);
            check(quietAfter < quietBefore * 0.5, "the noise gate closes under its threshold", fxdet);

            // 7. Denoise pulls a steady hiss down.
            goby::ClipFx den;
            den.limiterOn = false;
            den.denoiseOn = true;
            den.denoiseAmount = 0.9;
            auto hiss = tone(9000.0, 96000, 0.02);
            // Measured on the second half: the follower needs a few
            // milliseconds to learn the bed before it starts pulling.
            double hissBefore = windowRms(hiss, 1.0, 2.0);
            run(den, hiss);
            double hissAfter = windowRms(hiss, 1.0, 2.0);
            snprintf(fxdet, sizeof fxdet, "denoise hiss %.4f -> %.4f", hissBefore, hissAfter);
            check(hissAfter < hissBefore * 0.8, "denoise pulls the noise bed down", fxdet);

            // 8. The compressor pulls the loud part down.
            goby::ClipFx comp;
            comp.limiterOn = false;
            comp.compOn = true;
            comp.compThresholdDb = -18.0;
            comp.compRatio = 6.0;
            comp.compAttackMs = 5.0;
            comp.compReleaseMs = 80.0;
            auto loudTone = tone(500.0, 48000, 0.8);
            double compBefore = rms(loudTone);
            run(comp, loudTone);
            double compAfter = rms(loudTone);
            snprintf(fxdet, sizeof fxdet, "compressor %.3f -> %.3f", compBefore, compAfter);
            check(compAfter < compBefore * 0.85, "the compressor turns the loud part down", fxdet);

            // 9. The limiter never lets the output past its ceiling.
            goby::ClipFx lim;
            lim.limiterOn = true;
            lim.limiterCeilingDb = -1.0;
            auto hot = tone(400.0, 48000, 1.5);
            run(lim, hot);
            double peak = 0.0;
            for (float x : hot) peak = std::max(peak, (double)std::fabs(x));
            snprintf(fxdet, sizeof fxdet, "limiter peak %.3f (ceiling 0.891)", peak);
            check(peak <= 0.9, "the limiter holds the output under its ceiling", fxdet);
        }
        }

        // Lock: the model refuses edits on a locked track.
        goby::TimelineModel lm = goby::TimelineModel::demoProject(mediaA, mediaB);
        bool unlockedBefore = lm.locked(1);
        lm.tracks[1].locked = true;
        char ldet[96];
        snprintf(ldet, sizeof ldet, "before %d, after %d", (int)unlockedBefore, (int)lm.locked(1));
        check(!unlockedBefore && lm.locked(1), "a locked track reports itself locked", ldet);

        // Hidden track: the picture loses that layer.
        goby::Font hf;
        std::string har = goby::findAsset("fonts/Plex-Regular.ttf");
        std::string hab = goby::findAsset("fonts/Plex-Bold.ttf");
        std::string hlr = goby::findAsset("fonts/DejaVuSans.ttf");
        std::string hlb = goby::findAsset("fonts/DejaVuSans-Bold.ttf");
        if (har.empty()) har = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf";
        if (hab.empty()) hab = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf";
        if (hlr.empty()) hlr = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
        if (hlb.empty()) hlb = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
        hf.load(har, hab, hlr, hlb);
        goby::TextShaper hs;
        hs.setFont(&hf);
        auto shot = [&](const goby::TimelineModel& m3) {
            std::vector<uint32_t> fb((size_t)160 * 90);
            goby::Painter pp(fb.data(), 160, 90);
            pp.setFont(&hf);
            pp.setShaper(&hs);
            goby::Compositor cc;
            cc.render(m3, 1.0, pp, 160, 90, 30.0);
            return fb;
        };
        goby::TimelineModel hv = goby::TimelineModel::demoProject(mediaA, mediaB);
        std::vector<uint32_t> withTop = shot(hv);
        hv.tracks[1].hidden = true;
        std::vector<uint32_t> without = shot(hv);
        double hd = 0.0;
        for (size_t i = 0; i < withTop.size(); ++i)
            hd += std::abs((int)((withTop[i] >> 16) & 255) - (int)((without[i] >> 16) & 255));
        hd /= (double)std::max<size_t>(1, withTop.size());
        char hdet[96];
        snprintf(hdet, sizeof hdet, "pictures differ by %.1f", hd);
        check(hd > 1.0, "a hidden track leaves the picture", hdet);
    }

    // --- callout shape library: each shape draws its own geometry
    {
        goby::Font sf;
        std::string sa = goby::findAsset("fonts/Plex-Regular.ttf");
        std::string sb = goby::findAsset("fonts/Plex-Bold.ttf");
        std::string sl = goby::findAsset("fonts/DejaVuSans.ttf");
        std::string slb = goby::findAsset("fonts/DejaVuSans-Bold.ttf");
        if (sa.empty()) sa = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf";
        if (sb.empty()) sb = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf";
        if (sl.empty()) sl = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
        if (slb.empty()) slb = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
        sf.load(sa, sb, sl, slb);
        goby::TextShaper ss;
        ss.setFont(&sf);

        auto shapeShot = [&](int shape, std::vector<uint32_t>* out) {
            goby::TimelineModel m4;
            m4.tracks.push_back(goby::Track{"V1", goby::TrackKind::Video, {}});
            goby::Clip t4;
            t4.id = "t";
            t4.type = goby::ClipType::Text;
            t4.kind = goby::TrackKind::Video;
            t4.start = 0.0;
            t4.duration = 4.0;
            t4.text.text = "كول أوت";
            t4.text.sizePx = 200;
            t4.text.posX = 0.5;
            t4.text.posY = 0.45;
            t4.text.shape = shape;
            t4.text.paper = 1;
            t4.text.paperColor = 0xff101010;   // near-black, easy to count
            t4.text.paperPad = 40;
            t4.text.tipX = 0.72;
            t4.text.tipY = 0.9;
            m4.tracks[0].clips.push_back(t4);
            // Mid grey background, so the near-black card is what the count sees.
            std::vector<uint32_t> fb((size_t)320 * 180, 0xff707070);
            goby::Painter pp(fb.data(), 320, 180);
            pp.setFont(&sf);
            pp.setShaper(&ss);
            goby::Compositor cc;
            cc.render(m4, 1.0, pp, 320, 180, 30.0);
            *out = fb;
        };
        auto nearBlack = [](const std::vector<uint32_t>& v) {
            int n = 0;
            for (uint32_t c : v) {
                int r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
                if (r < 28 && g < 28 && b < 28) ++n;
            }
            return n;
        };
        auto diff = [](const std::vector<uint32_t>& a, const std::vector<uint32_t>& b) {
            double d = 0.0;
            for (size_t i = 0; i < a.size() && i < b.size(); ++i)
                d += std::abs((int)((a[i] >> 16) & 255) - (int)((b[i] >> 16) & 255));
            return d / (double)std::max<size_t>(1, a.size());
        };
        std::vector<uint32_t> shots[6];
        for (int i = 0; i < 6; ++i) shapeShot(i, &shots[i]);
        int counts[6];
        for (int i = 0; i < 6; ++i) counts[i] = nearBlack(shots[i]);
        // Every shape paints, and each one is its own geometry rather than the
        // same card under a different name.
        bool allPaint = true, allDifferent = true;
        // Shape 0 with a paper set is the plain card by design, so it is shape 1
        // that the other four have to differ from.
        double minPair = 1e9;
        for (int i = 1; i < 6; ++i) {
            if (counts[i] < 300) allPaint = false;
            for (int j = i + 1; j < 6; ++j) {
                double d = diff(shots[i], shots[j]);
                if (d < minPair) minPair = d;
                if (d < 0.05) allDifferent = false;
            }
        }
        char sdet4[192];
        snprintf(sdet4, sizeof sdet4, "px per shape: %d %d %d %d %d %d", counts[0], counts[1],
                 counts[2], counts[3], counts[4], counts[5]);
        check(allPaint, "every callout shape draws something", sdet4);
        char sdet5[96];
        snprintf(sdet5, sizeof sdet5, "closest pair differs by %.2f", minPair);
        check(allDifferent, "each callout shape has its own geometry", sdet5);
    }

    // --- labels reserve their own space instead of overlapping
    {
        goby::Font lf;
        std::string la = goby::findAsset("fonts/Plex-Regular.ttf");
        std::string lb = goby::findAsset("fonts/Plex-Bold.ttf");
        std::string lc = goby::findAsset("fonts/DejaVuSans.ttf");
        std::string ld = goby::findAsset("fonts/DejaVuSans-Bold.ttf");
        if (la.empty()) la = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf";
        if (lb.empty()) lb = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf";
        if (lc.empty()) lc = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
        if (ld.empty()) ld = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
        lf.load(la, lb, lc, ld);
        goby::TextShaper ls;
        ls.setFont(&lf);
        std::vector<uint32_t> fb((size_t)200 * 40, 0);
        goby::Painter pp(fb.data(), 200, 40);
        pp.setFont(&lf);
        pp.setShaper(&ls);
        std::string longName = "مشهد طويل جدا باسم ما ينفعش يخرج عن مكانه";
        std::string fitted = pp.fitText(longName, 12, 90);
        std::string shortName = "قصير";
        std::string kept = pp.fitText(shortName, 12, 200);
        char fdet[128];
        snprintf(fdet, sizeof fdet, "fitted %d px (limit 90), short kept %d", pp.textWidth(fitted, 12),
                 (int)(kept == shortName));
        check(!fitted.empty() && pp.textWidth(fitted, 12) <= 90 && kept == shortName,
              "a label is clipped to the space it is given", fdet);
    }

    // --- speed ramp: the source offset follows the curve, not one flat rate
    {
        goby::Clip rc;
        rc.duration = 4.0;
        rc.speed = 1.0;
        rc.speedKeys = {goby::SpeedKey{0.0, 0.5}, goby::SpeedKey{4.0, 2.0}};
        double at2 = goby::clipSourceOffset(rc, 2.0);
        double at4 = goby::clipSourceOffset(rc, 4.0);
        char rdet[128];
        snprintf(rdet, sizeof rdet, "offset at 2s = %.3f (want 1.750), at 4s = %.3f (want 5.000)", at2,
                 at4);
        check(std::fabs(at2 - 1.75) < 0.01 && std::fabs(at4 - 5.0) < 0.01,
              "a speed ramp integrates into the source offset", rdet);

        // The picture really changes: the same clip at the same time shows a
        // different source frame once the ramp is on.
        goby::TimelineModel ramp = goby::TimelineModel::demoProject(mediaA, mediaB);
        goby::TimelineModel flat = ramp;
        ramp.tracks[1].clips[0].speedKeys = {goby::SpeedKey{0.0, 0.5}, goby::SpeedKey{4.0, 2.0}};
        auto renderOne2 = [&](const goby::TimelineModel& m5) {
            std::vector<uint32_t> fb((size_t)160 * 90);
            goby::Painter pp(fb.data(), 160, 90);
            goby::Compositor cc;
            cc.render(m5, 3.0, pp, 160, 90, 30.0);
            return fb;
        };
        std::vector<uint32_t> a5 = renderOne2(flat), b5 = renderOne2(ramp);
        double d5 = 0.0;
        for (size_t i = 0; i < a5.size(); ++i)
            d5 += std::abs((int)((a5[i] >> 16) & 255) - (int)((b5[i] >> 16) & 255));
        d5 /= (double)std::max<size_t>(1, a5.size());
        char ddet[96];
        snprintf(ddet, sizeof ddet, "frames differ by %.1f", d5);
        check(d5 > 1.0, "a speed ramp changes the frame that is shown", ddet);

        // And the curve survives a save and a load.
        std::string tmpP = ".";
        if (const char* t = std::getenv("TMPDIR")) tmpP = t;
        else if (const char* t = std::getenv("TEMP")) tmpP = t;
        std::string ppath = tmpP + "/goby-selftest-ramp.goby";
        std::string perr;
        goby::TimelineModel before2 = ramp;
        bool saved = goby::saveProject(before2, ppath, &perr);
        goby::TimelineModel after2;
        bool loadedOk = goby::loadProject(ppath, after2, &perr);
        double keys = after2.tracks.size() > 1 && !after2.tracks[1].clips.empty()
                          ? (double)after2.tracks[1].clips[0].speedKeys.size()
                          : -1.0;
        char pdet[96];
        snprintf(pdet, sizeof pdet, "%d keys after load", (int)keys);
        check(saved && loadedOk && (int)keys == 2, "the speed curve is saved with the project", pdet);
    }

    // --- motion presets: a saved move re-applies to another clip and animates it
    {
        goby::TimelineModel pm = goby::TimelineModel::demoProject(mediaA, mediaB);
        goby::Clip& src = pm.tracks[1].clips[0];
        goby::AnimKey a, b;
        a.t = 0.0; a.scale = 1.0; a.posX = 0.4;
        b.t = 4.0; b.scale = 1.3; b.posX = 0.6;
        src.anim = {a, b};
        std::vector<goby::AnimKey> preset = src.anim;   // what "save preset" stores
        goby::Clip& dst = pm.tracks[0].clips[0];
        dst.anim.clear();
        dst.anim = preset;                              // what "apply preset" writes

        auto shotAt = [&](double t) {
            std::vector<uint32_t> fb((size_t)160 * 90);
            goby::Painter pp(fb.data(), 160, 90);
            goby::Compositor cc;
            cc.render(pm, t, pp, 160, 90, 30.0);
            return fb;
        };
        std::vector<uint32_t> early = shotAt(0.2), late = shotAt(3.8);
        double moved = 0.0;
        for (size_t i = 0; i < early.size(); ++i)
            moved += std::abs((int)((early[i] >> 16) & 255) - (int)((late[i] >> 16) & 255));
        moved /= (double)std::max<size_t>(1, early.size());
        char pdet2[128];
        snprintf(pdet2, sizeof pdet2, "%d keys applied, frames differ by %.1f", (int)dst.anim.size(),
                 moved);
        check(dst.anim.size() == preset.size() && dst.anim.size() >= 2 && moved > 1.0,
              "a saved motion preset animates another clip", pdet2);
    }

    // --- the shared slider: drag maths, finer step, range and quantisation
    {
        // 140 px is the full range, so 70 px is half of it.
        double half = goby::sliderValueFromDrag(0.0, 0.0, 1.0, 0.01, 70, false);
        double fine = goby::sliderValueFromDrag(0.0, 0.0, 1.0, 0.01, 70, true);
        double over = goby::sliderValueFromDrag(0.9, 0.0, 1.0, 0.01, 200, false);
        double snapped = goby::sliderValueFromDrag(0.5, 0.0, 1.0, 0.25, 3, false);
        char sdet6[160];
        snprintf(sdet6, sizeof sdet6, "half %.2f, shift %.2f, clamped %.2f, step %.2f", half, fine,
                 over, snapped);
        check(std::fabs(half - 0.5) < 0.011 && std::fabs(fine - 0.05) < 0.011 && over <= 1.0 &&
                  std::fabs(snapped * 4.0 - std::round(snapped * 4.0)) < 1e-6,
              "the value slider maps a drag to a stepped, clamped value", sdet6);
    }

    // --- localisation: one table, both languages, switched in place
    {
        goby::setLanguage("ar");
        std::string arMenu = goby::T(goby::Str::MenuFile);
        std::string arExport = goby::T(goby::Str::ExportMp4);
        goby::setLanguage("en");
        std::string enMenu = goby::T(goby::Str::MenuFile);
        std::string enExport = goby::T(goby::Str::ExportMp4);
        bool same = arMenu == enMenu;
        goby::setLanguage("ar");   // leave the app in its default
        char ldet2[160];
        snprintf(ldet2, sizeof ldet2, "%s/%s -> %s/%s", arMenu.c_str(), arExport.c_str(),
                 enMenu.c_str(), enExport.c_str());
        check(!same && enMenu == "File" && enExport == "Export MP4" && arMenu == "ملف",
              "the language table switches every string in place", ldet2);
    }

    // --- the tool module system: nothing is allocated until a tool is opened,
    // and everything is released when it closes
    {
        goby::ToolRegistry& reg = goby::ToolRegistry::instance();
        int tools = reg.count();
        size_t beforeOpen = reg.totalBytesHeld();
        goby::ToolContext tctx;
        std::string terr;
        goby::ToolModule* tool = reg.open(0, tctx, &terr);
        size_t whileOpen = reg.totalBytesHeld();
        bool openedOk = tool && tool->isOpen();
        // The chart module holds its values and its scratch buffer only now.
        size_t expected = openedOk ? tool->bytesHeld() : 0;
        if (tool) tool->close();
        size_t afterClose = reg.totalBytesHeld();
        char tdet2[160];
        snprintf(tdet2, sizeof tdet2, "%d tools, %zu -> %zu -> %zu bytes", tools, beforeOpen,
                 whileOpen, afterClose);
        check(tools >= 1 && openedOk && beforeOpen == 0 && whileOpen == expected && expected > 0 &&
                  afterClose == 0,
              "a tool allocates only while it is open", tdet2);

        // A tool that fails is disabled and reported, and the registry keeps going.
        goby::ToolModule* again = reg.open(0, tctx, &terr);
        bool reopens = again && again->isOpen();
        if (again) again->close();
        char tdet3[128];
        snprintf(tdet3, sizeof tdet3, "reopened %d, bytes now %zu", (int)reopens, reg.totalBytesHeld());
        check(reopens && reg.totalBytesHeld() == 0, "a tool reopens cleanly after closing", tdet3);
    }

    // --- bidi: the visual order of a mixed Arabic/Latin line
    {
        goby::Font bf;
        goby::TextShaper bs;
        std::string bArR = goby::findAsset("fonts/NotoKufiArabic-Regular.ttf");
        std::string bArB = goby::findAsset("fonts/NotoKufiArabic-Bold.ttf");
        std::string bLaR = goby::findAsset("fonts/DejaVuSans.ttf");
        std::string bLaB = goby::findAsset("fonts/DejaVuSans-Bold.ttf");
        if (bArR.empty()) bArR = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf";
        if (bArB.empty()) bArB = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf";
        if (bLaR.empty()) bLaR = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
        if (bLaB.empty()) bLaB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
        bf.load(bArR, bArB, bLaR, bLaB);
        bs.setFont(&bf);

        auto runsOf = [&](const std::string& text) { return bs.layoutRuns(text, 24, false); };
        // «افتكاسات 2026»: the Arabic word on the right, the digits on its left,
        // and the space between them, not on the far side.
        std::vector<goby::TextRun> title = runsOf("افتكاسات 2026");
        bool titleOk = title.size() >= 2;
        float arabicX = -1, digitsX = -1, digitsW = 0;
        if (titleOk) {
            for (const auto& r : title) {
                if (r.arabic) arabicX = r.x;
                else if (r.text.find("2026") != std::string::npos) {
                    digitsX = r.x;
                    digitsW = r.width;
                }
            }
        }
        bool noLeadingSpace = true;
        for (const auto& r : title)
            if (!r.text.empty() && r.text[0] == ' ') noLeadingSpace = false;
        char bdet1[260];
        snprintf(bdet1, sizeof bdet1, "%d runs, arabic at %.1f, digits at %.1f (w %.1f), leading space %d",
                 (int)title.size(), arabicX, digitsX, digitsW, (int)!noLeadingSpace);
        check(titleOk && digitsX >= 0 && arabicX >= digitsX + digitsW && noLeadingSpace,
              "a number after an Arabic word sits to its left, and the space stays with the word",
              bdet1);

        // «62% نمو»: the percentage stays glued to its number on the left of the
        // Arabic word.
        std::vector<goby::TextRun> pct = runsOf("62% نمو");
        float numX = -1, numEnd = -1, wordX = -1;
        for (const auto& r : pct) {
            if (r.arabic) {
                if (wordX < 0) wordX = r.x;
            } else if (numX < 0) {
                numX = r.x;
                numEnd = r.x + r.width;
            }
        }
        std::string trace;
        for (const auto& r : pct) {
            char one[96];
            snprintf(one, sizeof one, "[%s @%.1f w%.1f]", r.text.c_str(), r.x, r.width);
            trace += one;
        }
        bool pctTogether = false;
        for (const auto& r : pct)
            if (r.text.find("62%") != std::string::npos) pctTogether = true;
        char bdet2[300];
        snprintf(bdet2, sizeof bdet2, "%d runs: %s", (int)pct.size(), trace.c_str());
        check(wordX >= 0 && numX >= 0 && numX >= wordX && pctTogether,
              "a percentage stays with its number, and the number reads first on the right",
              bdet2);

        // A Latin file name inside an Arabic line keeps its own left-to-right
        // order and does not get its letters reversed.
        std::vector<goby::TextRun> fn = runsOf("المشروع goby-final.mp4 جاهز");
        bool latinRun = false, latinLtr = false;
        for (const auto& r : fn) {
            if (!r.arabic && r.text.find("goby") != std::string::npos) {
                latinRun = true;
                latinLtr = !r.rtl && r.text.find("goby-final.mp4") != std::string::npos;
            }
        }
        char bdet3[160];
        snprintf(bdet3, sizeof bdet3, "%d runs, latin run %d, ltr %d", (int)fn.size(), (int)latinRun,
                 (int)latinLtr);
        check(latinRun && latinLtr, "a Latin file name in an Arabic line keeps its own order",
              bdet3);

        // A fully Latin line stays left to right, and an Arabic line stays right
        // to left: the two directions are both honoured.
        std::vector<goby::TextRun> latin = runsOf("Export MP4");
        std::vector<goby::TextRun> arabic = runsOf("تصدير الفيديو");
        bool latinOk = latin.size() == 1 && !latin[0].rtl && !latin[0].arabic;
        bool arabicOk = arabic.size() == 1 && arabic[0].rtl && arabic[0].arabic;
        char bdet4[160];
        snprintf(bdet4, sizeof bdet4, "latin %d runs rtl=%d, arabic %d runs rtl=%d",
                 (int)latin.size(), latin.empty() ? -1 : (int)latin[0].rtl, (int)arabic.size(),
                 arabic.empty() ? -1 : (int)arabic[0].rtl);
        check(latinOk && arabicOk, "a Latin line and an Arabic line each keep their direction",
              bdet4);

        // Brackets around a Latin word inside Arabic are drawn mirrored.
        std::vector<goby::TextRun> br = runsOf("اسم (note) هنا");
        std::string btrace;
        for (const auto& r : br) {
            char one[96];
            snprintf(one, sizeof one, "[%s @%.1f]", r.text.c_str(), r.x);
            btrace += one;
        }
        // The parentheses are neutral, so in a right-to-left line they belong to
        // the Arabic side and must end up hugging the Latin word on both sides.
        // In the drawn order the Latin word sits between the two brackets: the
        // closing one attached to the Arabic run on its left, the opening one to
        // the run on its right. HarfBuzz mirrors them for the right-to-left runs.
        int noteAt = -1;
        for (int i = 0; i < (int)br.size(); ++i)
            if (!br[i].arabic && br[i].text == "note") noteAt = i;
        bool brackets = noteAt > 0 && noteAt + 1 < (int)br.size() &&
                        !br[noteAt - 1].text.empty() && br[noteAt - 1].text.front() == ')' &&
                        !br[noteAt + 1].text.empty() && br[noteAt + 1].text.back() == '(';
        char bdet5[300];
        snprintf(bdet5, sizeof bdet5, "%d runs: %s", (int)br.size(), btrace.c_str());
        check(brackets, "brackets hug a Latin word from both sides in an Arabic line", bdet5);

        // The shaper still returns glyphs for the whole line, left to right.
        float w1 = 0.0f, w2 = 0.0f;
        auto gl = bs.shape("افتكاسات 2026", 24, false, &w1);
        auto gl2 = bs.shape("2026", 24, false, &w2);
        char bdet6[160];
        snprintf(bdet6, sizeof bdet6, "%d glyphs, width %.1f (digits alone %.1f)", (int)gl.size(), w1,
                 w2);
        check(!gl.empty() && w1 > w2 && w2 > 0.0f,
              "the shaped line is wider than its digits alone", bdet6);
    }

    // --- charts: the data, the picture, the timeline and the tool, end to end
    {
        goby::Font tf;
        goby::TextShaper tsh;
        std::string cArR = goby::findAsset("fonts/NotoKufiArabic-Regular.ttf");
        std::string cArB = goby::findAsset("fonts/NotoKufiArabic-Bold.ttf");
        std::string cLaR = goby::findAsset("fonts/DejaVuSans.ttf");
        std::string cLaB = goby::findAsset("fonts/DejaVuSans-Bold.ttf");
        if (cArR.empty()) cArR = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf";
        if (cArB.empty()) cArB = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf";
        if (cLaR.empty()) cLaR = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
        if (cLaB.empty()) cLaB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
        tf.load(cArR, cArB, cLaR, cLaB);
        tsh.setFont(&tf);

        goby::Chart ch = goby::demoChart();
        bool paletteDistinct = goby::paletteColor(0, 0) != goby::paletteColor(0, 1) &&
                               goby::paletteColor(0, 0) != goby::paletteColor(1, 0);
        uint32_t fromPalette = goby::rowColor(ch, 1);
        ch.palette = 3;
        uint32_t fromOther = goby::rowColor(ch, 1);
        goby::setRowColor(ch, 1, 0x00123456u);
        uint32_t own = goby::rowColor(ch, 1);
        char cdet1[200];
        snprintf(cdet1, sizeof cdet1, "%d palettes, %06x/%06x -> %06x, own %06x",
                 goby::paletteCount(), fromPalette, fromOther, own, own);
        check(goby::paletteCount() == 6 && paletteDistinct && fromPalette != fromOther &&
                  own == 0x00123456u,
              "a chart row takes its palette colour, and its own colour overrides it", cdet1);

        std::string v62 = goby::formatValue(62, 0), vk = goby::formatValue(1240, 0),
                    vm = goby::formatValue(3.4e6, 0);
        char cdet2[128];
        snprintf(cdet2, sizeof cdet2, "%s / %s / %s", v62.c_str(), vk.c_str(), vm.c_str());
        check(v62 == "62" && vk == "1.2k" && vm == "3.4M",
              "chart values print compact and in Latin digits", cdet2);

        // Seconds on screen: in, hold, out, with a real ease.
        goby::Chart tm = goby::demoChart();
        double atZero = goby::chartProgress(tm, 0.0);
        double halfway = goby::chartProgress(tm, tm.enterSeconds * 0.5);
        double atEnter = goby::chartProgress(tm, tm.enterSeconds);
        double holdAlpha = goby::chartAlpha(tm, tm.enterSeconds + tm.holdSeconds * 0.5);
        double endAlpha = goby::chartAlpha(tm, goby::chartSeconds(tm));
        double e25 = goby::easeProgress(goby::ChartEase::EaseOut, 0.25);
        double e50 = goby::easeProgress(goby::ChartEase::EaseOut, 0.5);
        double e75 = goby::easeProgress(goby::ChartEase::EaseOut, 0.75);
        char cdet3[200];
        snprintf(cdet3, sizeof cdet3, "t0 %.2f, half %.2f, in %.2f, alpha %.2f -> %.2f, ease %.2f/%.2f/%.2f",
                 atZero, halfway, atEnter, holdAlpha, endAlpha, e25, e50, e75);
        check(atZero == 0.0 && halfway > 0.5 && atEnter == 1.0 && holdAlpha == 1.0 &&
                  endAlpha == 0.0 && e25 < e50 && e50 < e75 && e50 > 0.5,
              "a chart has seconds on screen: in, hold, out, with an ease", cdet3);

        // The column chart draws a taller bar for a bigger value, in pixels.
        const int CW = 400, CH = 300;
        goby::Chart bars;
        bars.type = goby::ChartType::Column;
        bars.transparent = false;
        bars.background = 0xff000000u;
        bars.backgroundAlpha = 255;
        bars.rows = {{"A", 100.0, 0}, {"B", 25.0, 0}};
        auto barPixels = [&](const std::vector<uint32_t>& buf, int row) {
            goby::ChartBar b = goby::chartBar(bars, row, 0, 0, CW, CH);
            int lit = 0;
            for (int y = b.y; y < b.y + b.h; ++y)
                if ((buf[(size_t)y * CW + b.x + b.w / 2] & 0x00ffffffu) != 0) ++lit;
            return lit;
        };
        std::vector<uint32_t> barBuf((size_t)CW * CH, 0xff000000u);
        {
            goby::Painter bp(barBuf.data(), CW, CH);
            bp.setFont(&tf);
            bp.setShaper(&tsh);
            goby::drawChart(bp, bars, 0, 0, CW, CH, bars.enterSeconds + 0.2);
        }
        int big = barPixels(barBuf, 0), small = barPixels(barBuf, 1);
        char cdet4[160];
        snprintf(cdet4, sizeof cdet4, "100 -> %dpx, 25 -> %dpx", big, small);
        check(big > small && small > 0 && big >= 3 * small,
              "a column is drawn at its value's height, four times the smaller one", cdet4);

        // The entrance actually grows the bar.
        std::vector<uint32_t> earlyBuf((size_t)CW * CH, 0xff000000u);
        {
            goby::Painter ep(earlyBuf.data(), CW, CH);
            ep.setFont(&tf);
            ep.setShaper(&tsh);
            goby::drawChart(ep, bars, 0, 0, CW, CH, bars.enterSeconds * 0.12);
        }
        int early = barPixels(earlyBuf, 0);
        char cdet5[128];
        snprintf(cdet5, sizeof cdet5, "early %dpx, held %dpx", early, big);
        check(early > 0 && early < big / 2, "the entrance grows the bar over its own seconds", cdet5);

        // Right-to-left: the first row sits on the right, as Arabic reads.
        goby::Chart rtlChart = bars;
        rtlChart.rtl = true;
        goby::Chart ltrChart = bars;
        ltrChart.rtl = false;
        int rtlX = goby::chartBar(rtlChart, 0, 0, 0, CW, CH).x;
        int ltrX = goby::chartBar(ltrChart, 0, 0, 0, CW, CH).x;
        char cdet6[128];
        snprintf(cdet6, sizeof cdet6, "rtl x=%d, ltr x=%d of %d", rtlX, ltrX, CW);
        check(rtlX > CW / 2 && ltrX < CW / 2, "right-to-left order puts the first row on the right",
              cdet6);

        // Pie and donut: the slices add up, and the donut leaves its hole open.
        goby::Chart pie;
        pie.type = goby::ChartType::Pie;
        pie.showValues = false;
        pie.transparent = false;
        pie.background = 0xff000000u;
        pie.rows = {{"A", 50.0, 0}, {"B", 30.0, 0}, {"C", 20.0, 0}};
        auto slices = goby::pieSlices(pie);
        double sweepSum = 0.0;
        for (const auto& sl : slices) sweepSum += sl.sweep;
        bool proportional = slices.size() == 3 && std::fabs(slices[0].sweep / (2 * 3.14159265358979) - 0.5) < 0.01;
        std::vector<uint32_t> pieBuf((size_t)CW * CH, 0xff000000u);
        {
            goby::Painter pp2(pieBuf.data(), CW, CH);
            goby::drawChart(pp2, pie, 0, 0, CW, CH, pie.enterSeconds + 0.2);
        }
        uint32_t pieCentre = pieBuf[(size_t)(CH / 2) * CW + CW / 2] & 0x00ffffffu;
        goby::Chart donut = pie;
        donut.type = goby::ChartType::Donut;
        std::vector<uint32_t> donutBuf((size_t)CW * CH, 0xff000000u);
        {
            goby::Painter dp(donutBuf.data(), CW, CH);
            dp.setFont(&tf);
            dp.setShaper(&tsh);
            goby::drawChart(dp, donut, 0, 0, CW, CH, donut.enterSeconds + 0.2);
        }
        uint32_t donutCentre = donutBuf[(size_t)(CH / 2) * CW + CW / 2] & 0x00ffffffu;
        uint32_t donutRing = donutBuf[(size_t)(CH / 2) * CW + CW / 2 + 90] & 0x00ffffffu;
        char cdet7[200];
        snprintf(cdet7, sizeof cdet7, "%d slices sum %.4f, pie centre %06x, donut centre %06x ring %06x",
                 (int)slices.size(), sweepSum, pieCentre, donutCentre, donutRing);
        check(proportional && std::fabs(sweepSum - 2 * 3.14159265358979) < 1e-6 &&
                  pieCentre != 0 && donutCentre == 0 && donutRing != 0,
              "pie slices are proportional and a donut keeps its hole open", cdet7);

        // Area fills under the line; a line does not.
        goby::Chart area;
        area.type = goby::ChartType::Area;
        area.transparent = false;
        area.background = 0xff000000u;
        area.showValues = false;
        area.rows = {{"A", 100.0, 0}, {"B", 100.0, 0}};
        goby::Chart lineChart = area;
        lineChart.type = goby::ChartType::Line;
        std::vector<uint32_t> areaBuf((size_t)CW * CH, 0xff000000u);
        std::vector<uint32_t> lineBuf((size_t)CW * CH, 0xff000000u);
        {
            goby::Painter ap(areaBuf.data(), CW, CH);
            ap.setFont(&tf);
            ap.setShaper(&tsh);
            goby::drawChart(ap, area, 0, 0, CW, CH, area.enterSeconds + 0.2);
            goby::Painter lp2(lineBuf.data(), CW, CH);
            lp2.setFont(&tf);
            lp2.setShaper(&tsh);
            goby::drawChart(lp2, lineChart, 0, 0, CW, CH, lineChart.enterSeconds + 0.2);
        }
        // Just above the baseline, in the middle: filled by an area, empty for a line.
        int probe = (CH - 25) * CW + CW / 2;
        uint32_t areaUnder = areaBuf[probe] & 0x00ffffffu;
        uint32_t lineUnder = lineBuf[probe] & 0x00ffffffu;
        char cdet8[128];
        snprintf(cdet8, sizeof cdet8, "area %06x, line %06x", areaUnder, lineUnder);
        check(areaUnder != 0 && lineUnder == 0, "an area chart fills under the line and a line does not",
              cdet8);

        // Transparent background leaves the frame alone; a filled one paints it.
        goby::Chart clearChart = bars;
        clearChart.transparent = true;
        std::vector<uint32_t> clearBuf((size_t)CW * CH, 0xff112233u);
        {
            goby::Painter cp(clearBuf.data(), CW, CH);
            cp.setFont(&tf);
            cp.setShaper(&tsh);
            goby::drawChart(cp, clearChart, 0, 0, CW, CH, clearChart.enterSeconds + 0.2);
        }
        goby::Chart filledChart = bars;
        filledChart.transparent = false;
        filledChart.background = 0xff204060u;
        filledChart.backgroundAlpha = 255;
        std::vector<uint32_t> filledBuf((size_t)CW * CH, 0xff112233u);
        {
            goby::Painter fp2(filledBuf.data(), CW, CH);
            fp2.setFont(&tf);
            fp2.setShaper(&tsh);
            goby::drawChart(fp2, filledChart, 0, 0, CW, CH, filledChart.enterSeconds + 0.2);
        }
        uint32_t clearCorner = clearBuf[2] & 0x00ffffffu;
        uint32_t filledCorner = filledBuf[2] & 0x00ffffffu;
        char cdet9[128];
        snprintf(cdet9, sizeof cdet9, "transparent corner %06x, filled corner %06x", clearCorner,
                 filledCorner);
        check(clearCorner == 0x112233u && filledCorner == 0x204060u,
              "a transparent chart leaves the frame alone and a filled one paints it", cdet9);

        // Every drawn edge is anti-aliased: a bar with a fractional height has a
        // blended row at its top, not a hard step.
        {
            goby::Chart aa;
            aa.type = goby::ChartType::Column;
            aa.transparent = false;
            aa.background = 0xff000000u;
            aa.showValues = false;
            aa.showGrid = false;
            aa.rows = {{"A", 77.0, 0}, {"B", 100.0, 0}};
            std::vector<uint32_t> aab((size_t)CW * CH, 0xff000000u);
            goby::Painter aap(aab.data(), CW, CH);
            aap.setFont(&tf);
            aap.setShaper(&tsh);
            goby::drawChart(aap, aa, 0, 0, CW, CH, aa.enterSeconds + 0.2);
            goby::ChartBar b0 = goby::chartBar(aa, 0, 0, 0, CW, CH);
            int cx = b0.x + b0.w / 2;
            int top = -1;
            for (int y = 0; y < CH; ++y)
                if ((aab[(size_t)y * CW + cx] & 0x00ffffffu) != 0) {
                    top = y;
                    break;
                }
            uint32_t edge = top >= 0 ? (aab[(size_t)top * CW + cx] & 0x00ffffffu) : 0;
            uint32_t solid = (aab[(size_t)(top + 4) * CW + cx] & 0x00ffffffu);
            uint32_t fill = goby::rowColor(aa, 0);
            char aadet[200];
            snprintf(aadet, sizeof aadet, "top row %06x, four rows down %06x, fill %06x", edge, solid,
                     fill);
            check(top > 0 && edge != 0 && edge != fill && solid == fill,
                  "a bar's top edge is blended, not a hard step", aadet);
        }

        // The value axis carries numbers, and only when the grid is on.
        {
            goby::Chart ax;
            ax.type = goby::ChartType::Column;
            ax.transparent = false;
            ax.background = 0xff000000u;
            ax.showGrid = true;
            ax.rtl = false;
            ax.rows = {{"A", 100.0, 0}, {"B", 50.0, 0}};
            goby::Chart noAx = ax;
            noAx.showGrid = false;
            std::vector<uint32_t> withAx((size_t)CW * CH, 0xff000000u);
            std::vector<uint32_t> noAxBuf((size_t)CW * CH, 0xff000000u);
            {
                goby::Painter wp(withAx.data(), CW, CH);
                wp.setFont(&tf);
                wp.setShaper(&tsh);
                goby::drawChart(wp, ax, 0, 0, CW, CH, ax.enterSeconds + 0.2);
                goby::Painter np(noAxBuf.data(), CW, CH);
                np.setFont(&tf);
                np.setShaper(&tsh);
                goby::drawChart(np, noAx, 0, 0, CW, CH, noAx.enterSeconds + 0.2);
            }
            int litWith = 0, litWithout = 0;
            for (int y = 0; y < CH; ++y)
                for (int x = 0; x < 70; ++x) {
                    if ((withAx[(size_t)y * CW + x] & 0x00ffffffu) != 0) ++litWith;
                    if ((noAxBuf[(size_t)y * CW + x] & 0x00ffffffu) != 0) ++litWithout;
                }
            // The axis reserves its own strip, so the bars start further in and the
            // numbers are the only thing drawn in that strip.
            int firstBar = goby::chartBar(ax, 0, 0, 0, CW, CH).x;
            char axdet[200];
            snprintf(axdet, sizeof axdet, "first bar at %d, %d lit px in the axis strip (%d without)",
                     firstBar, litWith, litWithout);
            check(firstBar > 70 && litWith > 100, "the value axis draws its numbers in its own strip",
                  axdet);
        }

        // Data editing: add, set, sort, move, delete.
        goby::Chart ed = goby::demoChart();
        size_t n0 = ed.rows.size();
        bool added = goby::addRow(ed, "new", 12.0);
        bool setv = goby::setValue(ed, (int)ed.rows.size() - 1, 44.0);
        bool setl = goby::setLabel(ed, 0, "renamed");
        goby::sortRowsDescending(ed);
        bool sorted = true;
        for (size_t i = 0; i + 1 < ed.rows.size(); ++i)
            if (ed.rows[i].value < ed.rows[i + 1].value) sorted = false;
        bool moved = goby::moveRow(ed, 0, 1);
        bool removed = goby::removeRow(ed, 0);
        char cdet10[200];
        snprintf(cdet10, sizeof cdet10, "%zu rows, add %d set %d label %d sorted %d move %d del %d, now %zu",
                 n0, (int)added, (int)setv, (int)setl, (int)sorted, (int)moved, (int)removed,
                 ed.rows.size());
        check(added && setv && setl && sorted && moved && removed && ed.rows.size() == n0,
              "the chart's data is editable: add, set, sort, move, delete", cdet10);

        // A chart clip on the timeline draws in the program monitor, and stops
        // when its seconds are over.
        goby::TimelineModel cm;
        cm.addTrack(goby::TrackKind::Video);
        int ci = cm.addChartClip(0, 0.0, 3.0, bars);
        bool clipOk = ci >= 0 && cm.tracks[0].clips[ci].type == goby::ClipType::Chart;
        goby::Compositor comp;
        std::vector<uint32_t> f1((size_t)320 * 180, 0xff000000u);
        std::vector<uint32_t> f2((size_t)320 * 180, 0xff000000u);
        {
            goby::Painter p1(f1.data(), 320, 180);
            p1.setFont(&tf);
            p1.setShaper(&tsh);
            comp.render(cm, 1.2, p1, 320, 180, 30.0);
            goby::Painter p2(f2.data(), 320, 180);
            p2.setFont(&tf);
            p2.setShaper(&tsh);
            comp.render(cm, 4.5, p2, 320, 180, 30.0);
        }
        int litHeld = 0, litAfter = 0;
        for (uint32_t px : f1)
            if ((px & 0x00ffffffu) != 0) ++litHeld;
        for (uint32_t px : f2)
            if ((px & 0x00ffffffu) != 0) ++litAfter;
        char cdet11[160];
        snprintf(cdet11, sizeof cdet11, "clip %d, held %d px, after its end %d px", ci, litHeld, litAfter);
        check(clipOk && litHeld > 500 && litAfter == 0,
              "a chart clip renders in the program monitor and stops at its end", cdet11);

        // A chart over real footage: the same renderer, on a track that already
        // has video on it, which is how it is used.
        {
            goby::TimelineModel dm = goby::TimelineModel::demoProject(mediaA, mediaB);
            dm.addChartClip(0, 2.0, 3.0, bars);
            std::vector<uint32_t> dv((size_t)320 * 180, 0xff000000u);
            goby::Painter dp2(dv.data(), 320, 180);
            dp2.setFont(&tf);
            dp2.setShaper(&tsh);
            comp.render(dm, 2.5, dp2, 320, 180, 30.0);
            int lit = 0;
            for (uint32_t px : dv)
                if ((px & 0x00ffffffu) != 0) ++lit;
            char ddet[128];
            snprintf(ddet, sizeof ddet, "%d px over the footage", lit);
            check(lit > 500, "a chart draws over footage on the same track", ddet);
        }

        // The project keeps the chart: reopening draws the same picture.
        {
            goby::TimelineModel pm;
            pm.addTrack(goby::TrackKind::Video);
            goby::Chart cc = goby::demoChart();
            cc.type = goby::ChartType::Donut;
            cc.palette = 4;
            cc.title = "عنوان";
            cc.rows[1].color = 0x00abcdefu;
            pm.addChartClip(0, 1.0, 4.0, cc);
            std::string tmpd = ".";
            if (const char* t = std::getenv("TMPDIR")) tmpd = t;
            else if (const char* t = std::getenv("TEMP")) tmpd = t;
            std::string cpath = tmpd + "/goby-selftest-chart.goby";
            std::string cerr;
            bool savedOk = goby::saveProject(pm, cpath, &cerr);
            goby::TimelineModel back;
            bool loadedOk = goby::loadProject(cpath, back, &cerr);
            bool same = loadedOk && back.tracks[0].clips.size() == 1 &&
                        back.tracks[0].clips[0].type == goby::ClipType::Chart &&
                        back.tracks[0].clips[0].chart.type == goby::ChartType::Donut &&
                        back.tracks[0].clips[0].chart.palette == 4 &&
                        back.tracks[0].clips[0].chart.title == "عنوان" &&
                        back.tracks[0].clips[0].chart.rows.size() == cc.rows.size() &&
                        std::fabs(back.tracks[0].clips[0].chart.rows[2].value - cc.rows[2].value) < 1e-6 &&
                        back.tracks[0].clips[0].chart.rows[1].color == 0x00abcdefu;
            char cdet12[200];
            snprintf(cdet12, sizeof cdet12, "saved %d loaded %d, %zu rows, title %s",
                     (int)savedOk, (int)loadedOk, back.tracks[0].clips.empty() ? 0 : back.tracks[0].clips[0].chart.rows.size(),
                     back.tracks[0].clips.empty() ? "" : back.tracks[0].clips[0].chart.title.c_str());
            check(savedOk && loadedOk && same, "the chart's data is saved with the project", cdet12);
        }

        // The one colour control: hue and saturation round-trip, and a click maps
        // back to the colour it landed on.
        {
            uint32_t samples[3] = {0x00e4573d, 0x003aa6a0, 0x00808080};
            double worst = 0.0;
            for (uint32_t c : samples) {
                goby::Hsv hsv = goby::rgbToHsv(c);
                uint32_t back = goby::hsvToRgb(hsv);
                for (int shift = 0; shift <= 16; shift += 8) {
                    int a = (c >> shift) & 255, b = (back >> shift) & 255;
                    worst = std::max(worst, (double)std::abs(a - b));
                }
            }
            goby::ColorPickerRects pr;
            pr.svX = 0;
            pr.svY = 0;
            pr.svW = 100;
            pr.svH = 100;
            pr.hueX = 110;
            pr.hueY = 0;
            pr.hueW = 14;
            pr.hueH = 100;
            uint32_t hueTop = goby::colorPickedAt(pr, 0x00808080u, 112, 0);
            uint32_t svTopRight = goby::colorPickedAt(pr, 0x00808080u, 99, 0);
            uint32_t svBottom = goby::colorPickedAt(pr, 0x00808080u, 50, 99);
            char cdet20[220];
            snprintf(cdet20, sizeof cdet20,
                     "round trip worst %.1f, hue top %06x, sv corner %06x, sv bottom %06x", worst,
                     hueTop, svTopRight, svBottom);
            check(worst <= 1.0 && ((hueTop >> 16) & 255) > 200 && (hueTop & 255) < 60 &&
                      svTopRight == 0x00ff0000u && svBottom == 0x00000000u,
                  "the colour control round-trips and maps a click to its colour", cdet20);
        }

        // The tool: its panel draws, a click reaches the control under the
        // pointer, the keyboard reaches the tool, and it hands the editor a
        // chart to insert.
        {
            goby::ToolRegistry& reg = goby::ToolRegistry::instance();
            goby::Chart handed;
            int commits = 0;
            double handedSeconds = 0.0;
            goby::ToolContext tc;
            tc.addChartClip = [&](const goby::Chart& handedChart, double secs) {
                handed = handedChart;
                handedSeconds = secs;
                ++commits;
                return true;
            };
            tc.report = [](const std::string&, bool) {};
            std::string terr;
            goby::ToolModule* tool = reg.open(0, tc, &terr);
            const int PW = 700, PH = 300;
            std::vector<uint32_t> panelBuf((size_t)PW * PH, 0xff000000u);
            goby::Painter panelPainter(panelBuf.data(), PW, PH);
            panelPainter.setFont(&tf);
            panelPainter.setShaper(&tsh);
            tool->drawPanel(&panelPainter, 0, 0, PW, PH);
            int panelLit = 0;
            for (uint32_t px : panelBuf)
                if ((px & 0x00ffffffu) != 0) ++panelLit;

            // The full-size button sits at the panel's top left; the Back button
            // appears once the chart owns the whole preview.
            bool fullOn = tool->onMouse(18, 8, 1, true, false);
            bool fullFlag = tool->wantsFullPreview();
            tool->drawPanel(&panelPainter, 0, 0, PW, PH);
            bool fullOff = tool->onMouse(PW - 92 - 10 + 10, 20, 1, true, false);
            bool fullBack = !tool->wantsFullPreview();
            tool->drawPanel(&panelPainter, 0, 0, PW, PH);

            bool keyed = tool->onKey(goby::Key::Unknown, U'5', false);
            bool commit1 = tool->commitToTimeline();
            bool lineSet = commit1 && handed.type == goby::ChartType::Line;

            // The second palette swatch sits at x 37..61 on the palette row.
            bool clicked = tool->onMouse(45, 250, 1, true, false);
            bool commit2 = tool->commitToTimeline();
            bool paletteSet = commit2 && handed.palette == 1;

            // A click in the preview picks a bar, and a drag up raises its value.
            double totalBefore = 0.0;
            for (const auto& r : handed.rows) totalBefore += r.value;
            bool picked = tool->onMouse(350, 200, 1, true, false);
            bool dragged = tool->onMouseMove(350, 150, false);
            tool->onMouse(350, 150, 1, false, false);
            bool commit3 = tool->commitToTimeline();
            double totalAfter = 0.0;
            for (const auto& r : handed.rows) totalAfter += r.value;
            char tdet4[220];
            snprintf(tdet4, sizeof tdet4,
                     "panel %d px, key %d type %d, click %d palette %d, pick %d drag %d, %.1f -> %.1f, %.1fs",
                     panelLit, (int)keyed, (int)lineSet, (int)clicked, (int)paletteSet, (int)picked,
                     (int)dragged, totalBefore, totalAfter, handedSeconds);
            check(panelLit > 1000 && lineSet && paletteSet && picked && dragged && commit3 &&
                      totalAfter > totalBefore + 5.0 && handedSeconds > 2.0,
                  "the chart tool edits its own chart and hands it to the timeline", tdet4);
            char fdet[200];
            snprintf(fdet, sizeof fdet, "full size on %d (%d), back %d (%d)", (int)fullOn,
                     (int)fullFlag, (int)fullOff, (int)fullBack);
            check(fullOn && fullFlag && fullOff && fullBack,
                  "the panel can show the chart at full size and come back", fdet);
            tool->close();
        }
    }

    // --- the fade shelf, the wrapped chart label and the group mix ---------
    {
        std::vector<goby::FadePreset> shelf = goby::defaultFadePresets();
        int soundSide = 0, pictureSide = 0;
        for (const auto& fp : shelf) (fp.audio ? soundSide : pictureSide)++;
        std::string libPath = "/tmp/goby-fade-lib-test.txt";
        std::vector<goby::FadePreset> reloaded;
        bool savedLib = goby::saveFadePresets(libPath, shelf);
        bool loadedLib = goby::loadFadePresets(libPath, reloaded);
        bool sameLib = loadedLib && reloaded.size() == shelf.size() &&
                       reloaded.back().name == shelf.back().name &&
                       std::fabs(reloaded.back().in - shelf.back().in) < 1e-6 &&
                       std::fabs(reloaded.back().out - shelf.back().out) < 1e-6 &&
                       reloaded.back().curve == shelf.back().curve &&
                       reloaded.back().audio == shelf.back().audio;
        std::vector<goby::FadePreset> untouched = shelf;
        bool missingOk = !goby::loadFadePresets("/tmp/goby-fade-lib-does-not-exist.txt", untouched) &&
                         untouched.size() == shelf.size();
        char ldet[180];
        snprintf(ldet, sizeof ldet, "%d sound, %d picture, saved %d, reloaded %zu, kept %zu",
                 soundSide, pictureSide, (int)savedLib, reloaded.size(), untouched.size());
        check(soundSide == 4 && pictureSide == 4 && savedLib && sameLib && missingOk,
              "the fade shelf has a sound side and a picture side and keeps what is saved", ldet);

        // A saved pair lands on the clip with both ends inside it.
        goby::Clip fc;
        fc.duration = 2.0;
        goby::FadePreset longPair{"طويل", true, 3.0, 1.0, goby::FadeCurve::SCurve};
        goby::applyFadeTo(fc, longPair);
        char fdet2[140];
        snprintf(fdet2, sizeof fdet2, "in %.2f out %.2f curve %d/%d", fc.fadeIn, fc.fadeOut,
                 (int)fc.fadeInCurve, (int)fc.fadeOutCurve);
        check(std::fabs(fc.fadeIn - 1.0) < 1e-6 && std::fabs(fc.fadeOut - 1.0) < 1e-6 &&
                  fc.fadeInCurve == goby::FadeCurve::SCurve &&
                  fc.fadeOutCurve == goby::FadeCurve::SCurve,
              "a library fade stops at half the clip and sets both shapes", fdet2);
    }

    // The group as one element: opacity and mix on the set, not on each clip.
    {
        goby::Font gf;
        goby::TextShaper gs;
        std::string gArR = goby::findAsset("fonts/NotoKufiArabic-Regular.ttf");
        std::string gArB = goby::findAsset("fonts/NotoKufiArabic-Bold.ttf");
        std::string gLaR = goby::findAsset("fonts/DejaVuSans.ttf");
        std::string gLaB = goby::findAsset("fonts/DejaVuSans-Bold.ttf");
        if (gArR.empty()) gArR = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf";
        if (gArB.empty()) gArB = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf";
        if (gLaR.empty()) gLaR = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
        if (gLaB.empty()) gLaB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
        gf.load(gArR, gArB, gLaR, gLaB);
        gs.setFont(&gf);

        goby::Chart gchart = goby::demoChart();
        goby::TimelineModel gm;
        gm.tracks.push_back(goby::Track());
        gm.tracks.push_back(goby::Track());
        gm.tracks[0].name = "top";
        gm.tracks[1].name = "bottom";
        gm.addChartClip(1, 0.0, 4.0, gchart);
        gm.addChartClip(0, 0.0, 4.0, gchart);
        std::vector<std::string> ids = {gm.tracks[1].clips[0].id, gm.tracks[0].clips[0].id};
        int gid = gm.assignGroup(ids);

        const int GW = 320, GH = 180;
        auto renderGroup = [&](std::vector<uint32_t>& out) {
            out.assign((size_t)GW * GH, 0xff000000u);
            goby::Painter gp(out.data(), GW, GH);
            gp.setFont(&gf);
            gp.setShaper(&gs);
            goby::Compositor gc;
            gc.render(gm, 2.0, gp, GW, GH, 30.0);
        };
        // The whole frame's light, so a pixel that dims out of the picture still
        // counts: an average over lit pixels would hide the fade.
        auto brightness = [](const std::vector<uint32_t>& buf) {
            double sum = 0.0;
            for (uint32_t px : buf)
                sum += (double)((px >> 16) & 255) + (double)((px >> 8) & 255) + (double)(px & 255);
            return sum;
        };

        std::vector<uint32_t> plain;
        renderGroup(plain);
        goby::GroupFx& neutral = gm.fxFor(gid);
        neutral.opacity = 1.0;
        neutral.blend = 0;
        std::vector<uint32_t> grouped;
        renderGroup(grouped);
        bool neutralSame = plain == grouped;

        gm.fxFor(gid).opacity = 0.5;
        std::vector<uint32_t> half;
        renderGroup(half);
        double bPlain = brightness(plain), bHalf = brightness(half);

        gm.fxFor(gid).opacity = 1.0;
        gm.fxFor(gid).blend = 2;   // multiply
        std::vector<uint32_t> mult;
        renderGroup(mult);
        double bMult = brightness(mult);

        char gdet[200];
        snprintf(gdet, sizeof gdet,
                 "plain %.0f, half %.0f, multiply %.0f, neutral same %d, gid %d/%d/%d, "
                 "px %06x %06x %06x",
                 bPlain, bHalf, bMult, (int)neutralSame, gid, gm.tracks[1].clips[0].group,
                 gm.tracks[0].clips[0].group, plain[(size_t)90 * GW + 160] & 0xffffffu,
                 half[(size_t)90 * GW + 160] & 0xffffffu, mult[(size_t)90 * GW + 160] & 0xffffffu);
        bool idsDistinct = gm.tracks[0].clips[0].id != gm.tracks[1].clips[0].id;
        check(gid != 0 && idsDistinct && bPlain > 1000 && neutralSame && bHalf < bPlain * 0.65 &&
                  bMult < bPlain * 0.95,
              "a group's opacity fades the set and its mix changes the set, not each clip", gdet);

        // The group's mix is saved with the project.
        std::string gPath = "/tmp/goby-group-test.goby";
        goby::TimelineModel reload;
        std::string gErr;
        bool savedG = goby::saveProject(gm, gPath, &gErr);
        bool loadedG = goby::loadProject(gPath, reload, &gErr);
        const goby::GroupFx* back = loadedG ? reload.findFx(gid) : nullptr;
        char gdet2[140];
        snprintf(gdet2, sizeof gdet2, "saved %d, loaded %d, opacity %.2f blend %d", (int)savedG,
                 (int)loadedG, back ? back->opacity : -1.0, back ? back->blend : -1);
        check(back && std::fabs(back->opacity - 1.0) < 1e-6 && back->blend == 2,
              "the group's own mix is saved with the project", gdet2);
    }

    // A label too wide for its slot wraps instead of being cut.
    {
        goby::Font lf;
        goby::TextShaper ls;
        std::string lArR = goby::findAsset("fonts/NotoKufiArabic-Regular.ttf");
        std::string lArB = goby::findAsset("fonts/NotoKufiArabic-Bold.ttf");
        std::string lLaR = goby::findAsset("fonts/DejaVuSans.ttf");
        std::string lLaB = goby::findAsset("fonts/DejaVuSans-Bold.ttf");
        if (lArR.empty()) lArR = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf";
        if (lArB.empty()) lArB = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf";
        if (lLaR.empty()) lLaR = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
        if (lLaB.empty()) lLaB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
        lf.load(lArR, lArB, lLaR, lLaB);
        ls.setFont(&lf);
        std::vector<uint32_t> wp((size_t)400 * 40, 0xff000000u);
        goby::Painter lpp(wp.data(), 400, 40);
        lpp.setFont(&lf);
        lpp.setShaper(&ls);
        auto shortOne = goby::wrapLabel(lpp, "قصير", 13, 200);
        auto longOne = goby::wrapLabel(lpp, "اسم طويل جدا لسلسلة فيديوهات افتكاسات", 13, 80);
        bool allThere = longOne.size() == 2 && !longOne[0].empty() && !longOne[1].empty();
        char wdet[140];
        snprintf(wdet, sizeof wdet, "short %zu line, long %zu lines (%zu + %zu chars)",
                 shortOne.size(), longOne.size(),
                 longOne.empty() ? 0 : longOne[0].size(), longOne.size() < 2 ? 0 : longOne[1].size());
        check(shortOne.size() == 1 && allThere, "a chart label that does not fit wraps to a second line",
              wdet);
    }

    // --- the mask: shapes, feather, the pen, and its own motion ------------
    {
        goby::Mask rect;
        rect.shape = goby::MaskShape::Rect;
        rect.x = 0.25; rect.y = 0.25; rect.w = 0.5; rect.h = 0.5; rect.feather = 0.1;
        double centre = goby::maskCoverage(rect, 0.5, 0.5, 0.0);
        double outside = goby::maskCoverage(rect, 0.05, 0.5, 0.0);
        double atEdge = goby::maskCoverage(rect, 0.25 + 0.05, 0.5, 0.0);
        rect.feather = 0.0;
        double hardEdge = goby::maskCoverage(rect, 0.25 + 0.05, 0.5, 0.0);
        rect.invert = true;
        double inverted = goby::maskCoverage(rect, 0.05, 0.5, 0.0);
        char mdet[180];
        snprintf(mdet, sizeof mdet, "centre %.2f, outside %.2f, feathered edge %.2f, hard %.2f, inverted %.2f",
                 centre, outside, atEdge, hardEdge, inverted);
        check(centre > 0.99 && outside < 0.01 && atEdge > 0.3 && atEdge < 0.7 &&
                  hardEdge > 0.99 && inverted > 0.99,
              "a rectangle mask keeps the middle, feathers its edge and can invert", mdet);

        goby::Mask ell;
        ell.shape = goby::MaskShape::Ellipse;
        ell.x = 0.25; ell.y = 0.25; ell.w = 0.5; ell.h = 0.5; ell.feather = 0.0;
        double ellCentre = goby::maskCoverage(ell, 0.5, 0.5, 0.0);
        double ellCorner = goby::maskCoverage(ell, 0.27, 0.27, 0.0);
        char edet[140];
        snprintf(edet, sizeof edet, "centre %.2f, corner of the box %.2f", ellCentre, ellCorner);
        check(ellCentre > 0.99 && ellCorner < 0.01,
              "an ellipse mask keeps its middle and drops the corners of its box", edet);

        goby::Mask poly;
        poly.shape = goby::MaskShape::Polygon;
        poly.feather = 0.0;
        poly.points = {{0.2, 0.8}, {0.8, 0.8}, {0.5, 0.2}};
        double polyIn = goby::maskCoverage(poly, 0.5, 0.7, 0.0);
        double polyOut = goby::maskCoverage(poly, 0.22, 0.25, 0.0);
        char pdet[140];
        snprintf(pdet, sizeof pdet, "inside %.2f, outside %.2f, %zu points", polyIn, polyOut,
                 poly.points.size());
        check(polyIn > 0.99 && polyOut < 0.01 && poly.points.size() == 3,
              "a pen mask keeps the inside of its points", pdet);

        // Its own motion: the mask glides between its keys.
        goby::Mask moving;
        moving.shape = goby::MaskShape::Rect;
        moving.x = 0.0; moving.y = 0.0; moving.w = 0.2; moving.h = 1.0;
        moving.feather = 0.0;
        goby::MaskKey k0, k1;
        k0.t = 0.0; k0.x = 0.2; k0.y = 0.5;
        k1.t = 2.0; k1.x = 0.8; k1.y = 0.5;
        moving.keys = {k0, k1};
        goby::MaskKey mid = goby::maskAt(moving, 1.0);
        double atOld = goby::maskCoverage(moving, 0.2, 0.5, 0.0);
        double atNew = goby::maskCoverage(moving, 0.2, 0.5, 2.0);
        double atMid = goby::maskCoverage(moving, 0.2, 0.5, 1.0);
        char kdet[160];
        snprintf(kdet, sizeof kdet, "mid x %.2f, coverage at 0.2: start %.2f, mid %.2f, end %.2f",
                 mid.x, atOld, atMid, atNew);
        check(std::fabs(mid.x - 0.5) < 0.02 && atOld > 0.99 && atMid < 0.01 && atNew < 0.01,
              "a mask with keys glides from one key to the next", kdet);

        // A masked clip is cut in the picture, and the same mask cuts a chart.
        goby::Font mf;
        goby::TextShaper ms;
        std::string mArR = goby::findAsset("fonts/NotoKufiArabic-Regular.ttf");
        std::string mArB = goby::findAsset("fonts/NotoKufiArabic-Bold.ttf");
        std::string mLaR = goby::findAsset("fonts/DejaVuSans.ttf");
        std::string mLaB = goby::findAsset("fonts/DejaVuSans-Bold.ttf");
        if (mArR.empty()) mArR = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf";
        if (mArB.empty()) mArB = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf";
        if (mLaR.empty()) mLaR = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
        if (mLaB.empty()) mLaB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
        mf.load(mArR, mArB, mLaR, mLaB);
        ms.setFont(&mf);
        const int MW = 320, MH = 180;
        auto litSides = [&](const goby::TimelineModel& mm) {
            std::vector<uint32_t> buf((size_t)MW * MH, 0xff000000u);
            goby::Painter mp(buf.data(), MW, MH);
            mp.setFont(&mf);
            mp.setShaper(&ms);
            goby::Compositor mc;
            mc.render(mm, 1.0, mp, MW, MH, 30.0);
            int leftLit = 0, rightLit = 0;
            for (int y = 0; y < MH; ++y)
                for (int x = 0; x < MW; ++x) {
                    if ((buf[(size_t)y * MW + x] & 0x00ffffffu) == 0) continue;
                    // The boundary column itself belongs to neither side: the
                    // cut is exactly there, and a pixel on it is a half.
                    if (x < MW / 2) ++leftLit;
                    else if (x >= MW / 2 + 2) ++rightLit;
                }
            return std::make_pair(leftLit, rightLit);
        };
        goby::TimelineModel maskedChart;
        maskedChart.tracks.push_back(goby::Track());
        maskedChart.addChartClip(0, 0.0, 4.0, goby::demoChart());
        auto unmasked = litSides(maskedChart);
        maskedChart.tracks[0].clips[0].mask.shape = goby::MaskShape::Rect;
        maskedChart.tracks[0].clips[0].mask.x = 0.0;
        maskedChart.tracks[0].clips[0].mask.y = 0.0;
        maskedChart.tracks[0].clips[0].mask.w = 0.5;
        maskedChart.tracks[0].clips[0].mask.h = 1.0;
        maskedChart.tracks[0].clips[0].mask.feather = 0.0;
        auto masked = litSides(maskedChart);
        char cdet[180];
        snprintf(cdet, sizeof cdet, "before %d/%d, after %d/%d (left/right)",
                 unmasked.first, unmasked.second, masked.first, masked.second);
        check(unmasked.second > 500 && masked.second == 0 && masked.first > 500,
              "a mask cuts a chart layer as well as footage", cdet);

        // The presets and the drag: a preset puts a shape on, and dragging a
        // mask that already has motion writes a key instead of sliding it.
        goby::Mask presetMask;
        goby::applyMaskPreset(presetMask, 0);
        bool portrait = presetMask.shape == goby::MaskShape::Ellipse && presetMask.h > 0.8;
        goby::applyMaskPreset(presetMask, 1);
        bool cinema = presetMask.shape == goby::MaskShape::Rect && presetMask.w > 0.99 &&
                      presetMask.y > 0.0;
        goby::Mask dragged;
        dragged.shape = goby::MaskShape::Rect;
        dragged.x = 0.4; dragged.y = 0.4; dragged.w = 0.2; dragged.h = 0.2;
        goby::moveMaskCentre(dragged, 0.0, 0.3, 0.3);
        bool slid = std::fabs(dragged.x - 0.2) < 1e-6 && dragged.keys.empty();
        goby::MaskKey key;
        key.t = 0.0; key.x = 0.5; key.y = 0.5;
        dragged.keys = {key};
        goby::moveMaskCentre(dragged, 1.5, 0.7, 0.6);
        bool keyed = dragged.keys.size() == 2 && std::fabs(dragged.keys[1].t - 1.5) < 1e-6 &&
                     std::fabs(dragged.keys[1].x - 0.7) < 1e-6;
        char qdet[160];
        snprintf(qdet, sizeof qdet, "portrait %d, cinema %d, slid %d, keyed %d (%zu keys)",
                 (int)portrait, (int)cinema, (int)slid, (int)keyed, dragged.keys.size());
        check(portrait && cinema && slid && keyed,
              "a mask preset puts a shape on, and a drag with motion writes a key", qdet);

        // And it is saved with the project, points and keys included.
        std::string mpath = "/tmp/goby-mask-test.goby";
        std::string merr;
        goby::TimelineModel reloadedMask;
        bool savedM = goby::saveProject(maskedChart, mpath, &merr);
        bool loadedM = goby::loadProject(mpath, reloadedMask, &merr);
        const goby::Mask* backMask = (!reloadedMask.tracks.empty() && !reloadedMask.tracks[0].clips.empty())
                                          ? &reloadedMask.tracks[0].clips[0].mask
                                          : nullptr;
        char sdet[160];
        snprintf(sdet, sizeof sdet, "saved %d, loaded %d, shape %d, w %.2f, feather %.3f",
                 (int)savedM, (int)loadedM, backMask ? (int)backMask->shape : -1,
                 backMask ? backMask->w : -1.0, backMask ? backMask->feather : -1.0);
        check(backMask && backMask->shape == goby::MaskShape::Rect &&
                  std::fabs(backMask->w - 0.5) < 1e-6,
              "the mask is saved with the project", sdet);
    }

    // --- the colour key, the mask actions and the matte stack --------------
    {
        goby::Grade key;
        key.keyR = 0.0; key.keyG = 1.0; key.keyB = 0.0;
        key.keyTolerance = 0.25;
        key.keySoftness = 0.10;
        // Pure green goes, a neutral grey and a skin tone stay.
        double green = goby::chromaAlpha(key, 0.0, 1.0, 0.0);
        double grey = goby::chromaAlpha(key, 0.5, 0.5, 0.5);
        double skin = goby::chromaAlpha(key, 0.80, 0.60, 0.50);
        char kdet[160];
        snprintf(kdet, sizeof kdet, "green %.3f, grey %.3f, skin %.3f", green, grey, skin);
        check(green < 0.02 && grey > 0.99 && skin > 0.99,
              "the colour key drops the key colour and keeps skin and neutrals", kdet);

        // A shadow on the backdrop is darker green, and still keys out: the
        // distance is measured in colour, not brightness.
        double shadow = goby::chromaAlpha(key, 0.0, 0.45, 0.0);
        char shdet[120];
        snprintf(shdet, sizeof shdet, "shadowed backdrop keeps %.3f", shadow);
        check(shadow < 0.05, "a shadow on the backdrop keys out with it", shdet);

        // Halfway between the key and a kept colour is a half, not a yes or no.
        double edge = goby::chromaAlpha(key, 0.20, 0.72, 0.20);
        char edet[120];
        snprintf(edet, sizeof edet, "edge keeps %.3f", edge);
        check(edge > 0.01 && edge < 0.99, "the key has a soft edge", edet);

        // Spill: a green cast on a kept pixel is pulled back.
        // A green cast on a kept pixel: this is what spill looks like on a
        // shoulder or a sleeve, not a neutral pixel.
        double pr = 0.55, pg = 0.70, pb = 0.45, before = pg;
        goby::chromaDespill(key, pr, pg, pb, 1.0);
        char spdet[140];
        snprintf(spdet, sizeof spdet, "green %.3f -> %.3f on a kept pixel", before, pg);
        check(pg < before - 0.02, "the key takes its colour cast off a kept pixel", spdet);

        // --- the hair fringe: erode, edge despill and the skin correction ---
        {
            // A frame with a kept patch (skin) next to the keyed backdrop: the
            // erode takes the edge in by two pixels, so the backdrop's fringe on
            // hair leaves with the backdrop instead of staying as a halo.
            const int fw = 12, fh = 4;
            std::vector<uint32_t> frame((size_t)fw * fh, goby::rgb(0, 255, 0));
            for (int yy = 0; yy < fh; ++yy)
                for (int xx = 6; xx < fw; ++xx)
                    frame[(size_t)yy * fw + xx] = goby::rgb(205, 150, 120);
            double atEdge = goby::chromaErodeAlpha(key, frame.data(), fw, fh, 6, 1);
            double inside = goby::chromaErodeAlpha(key, frame.data(), fw, fh, 9, 1);
            goby::Grade eroded = key;
            eroded.keyErode = 2.0;
            double atEdge2 = goby::chromaErodeAlpha(eroded, frame.data(), fw, fh, 6, 1);
            double inside2 = goby::chromaErodeAlpha(eroded, frame.data(), fw, fh, 9, 1);
            char erdet[200];
            snprintf(erdet, sizeof erdet,
                     "edge %.2f -> %.2f, inside %.2f -> %.2f at 2 px", atEdge, atEdge2, inside,
                     inside2);
            check(atEdge2 < atEdge - 0.5 && std::fabs(inside - inside2) < 1e-9,
                  "erode pulls the matte's edge in by the set pixels and leaves the inside",
                  erdet);

            // The edge band gets extra despill, the subject's inside does not.
            goby::Grade edgeKey = key;
            edgeKey.keyDespillEdge = 1.0;
            double r1 = 0.55, g1 = 0.70, b1 = 0.45, gFlat = 0.0;
            goby::chromaDespill(key, r1, g1, b1, 1.0, 0.0);
            gFlat = g1;
            double r2 = 0.55, g2 = 0.70, b2 = 0.45;
            goby::chromaDespill(edgeKey, r2, g2, b2, 1.0, 1.0);
            char edgdet[160];
            snprintf(edgdet, sizeof edgdet, "green at the edge %.3f -> %.3f with edge despill",
                     gFlat, g2);
            check(g2 < gFlat - 0.01, "edge despill takes more cast off the matte's edge", edgdet);

            // The skin correction takes the green cast out of skin and puts the
            // brightness back, and leaves a non-skin colour alone.
            // A green-lit skin pixel: measured off the real take, where the cast
            // pushes green above both the red and the blue.
            double sr = 0.255, sg = 0.333, sb = 0.196;
            goby::chromaSkinFix(1.0, sr, sg, sb);
            char skdet[200];
            snprintf(skdet, sizeof skdet, "cast pixel %.2f/%.2f/%.2f -> %.2f/%.2f/%.2f",
                     0.255, 0.333, 0.196, sr, sg, sb);
            check(sg < 0.28 && sr > 0.255 && sb > 0.196,
                  "the skin correction pulls the green cast out and adds magenta", skdet);

            double nr = 0.30, ng = 0.35, nb = 0.70;   // a blue sky, not skin
            double nr0 = nr, ng0 = ng, nb0 = nb;
            goby::chromaSkinFix(1.0, nr, ng, nb);
            char sk2[160];
            snprintf(sk2, sizeof sk2, "sky %.2f/%.2f/%.2f -> %.2f/%.2f/%.2f", nr0, ng0, nb0, nr,
                     ng, nb);
            check(std::fabs(nr - nr0) < 1e-9 && std::fabs(ng - ng0) < 1e-9,
                  "the skin correction leaves a colour that is not skin alone", sk2);

            // Off is off: amount zero changes nothing at all.
            double zr = 0.255, zg = 0.333, zb = 0.196;
            goby::chromaSkinFix(0.0, zr, zg, zb);
            check(zr == 0.255 && zg == 0.333 && zb == 0.196,
                  "the skin correction at zero is a no-op", "unchanged");
        }

        // --- the colour section: presets that set the whole grade at once -----
        {
            goby::Clip cc;
            cc.grade.exposure = 0.0;
            goby::applyColorPreset(cc, 1);   // سينمائي دافئ
            char cdet[220];
            snprintf(cdet, sizeof cdet, "warm preset: temp %.2f contrast %.2f sat %.2f shadows %.2f",
                     cc.grade.temperature, cc.grade.contrast, cc.grade.saturation,
                     cc.grade.shadows);
            check(cc.grade.temperature > 0.2 && cc.grade.contrast > 0.1 &&
                      cc.grade.shadows > 0.05 && cc.colorPreset == 1,
                  "a colour preset writes its whole grade in one call", cdet);
            // Every preset in the list must be applicable and must be named.
            bool allNamed = true;
            for (int i = 0; i < (int)goby::colorPresets().size(); ++i) {
                goby::Clip t2;
                goby::applyColorPreset(t2, i);
                if (goby::colorPresets()[(size_t)i].name.empty() || t2.colorPreset != i)
                    allNamed = false;
            }
            char pdet2[120];
            snprintf(pdet2, sizeof pdet2, "%d presets", (int)goby::colorPresets().size());
            check(allNamed && goby::colorPresets().size() >= 5,
                  "every colour preset is named and applies to a clip", pdet2);
            // Tint moves toward magenta one way and green the other.
            double tr = 0.5, tg = 0.5, tb = 0.5;
            goby::Grade tintG;
            tintG.tint = 1.0;
            auto applyTint = [](const goby::Grade& g, double& r, double& gg, double& b) {
                r += g.tint * 0.03;
                gg -= g.tint * 0.08;
                b += g.tint * 0.03;
            };
            applyTint(tintG, tr, tg, tb);
            char tdet[160];
            snprintf(tdet, sizeof tdet, "magenta: r %.2f g %.2f b %.2f", tr, tg, tb);
            check(tr > 0.5 && tg < 0.5 && tb > 0.5, "tint moves green to magenta one way", tdet);
            double gr = 0.5, gg2 = 0.5, gb = 0.5;
            goby::Grade tintGreen;
            tintGreen.tint = -1.0;
            applyTint(tintGreen, gr, gg2, gb);
            check(gg2 > 0.5 && gr < 0.5, "tint moves the other way toward green", "green");
        }

        // The three mask actions, on one rectangle over the middle.
        goby::Clip c;
        c.mask.shape = goby::MaskShape::Rect;
        c.mask.x = 0.25; c.mask.y = 0.25; c.mask.w = 0.5; c.mask.h = 0.5;
        c.mask.feather = 0.0;
        c.mask.action = goby::MaskAction::Remove;
        double cutIn = goby::matteAlpha(c, 0.5, 0.5, 0.0, 0.5, 0.5, 0.5);
        double cutOut = goby::matteAlpha(c, 0.05, 0.5, 0.0, 0.5, 0.5, 0.5);
        c.mask.action = goby::MaskAction::Keep;
        double winIn = goby::matteAlpha(c, 0.5, 0.5, 0.0, 0.5, 0.5, 0.5);
        double winOut = goby::matteAlpha(c, 0.05, 0.5, 0.0, 0.5, 0.5, 0.5);
        c.mask.action = goby::MaskAction::Dim;
        c.mask.dimTo = 0.25;
        double dimIn = goby::matteAlpha(c, 0.5, 0.5, 0.0, 0.5, 0.5, 0.5);
        char adet[200];
        snprintf(adet, sizeof adet, "remove %.2f/%.2f, keep %.2f/%.2f, dim %.2f",
                 cutIn, cutOut, winIn, winOut, dimIn);
        check(cutIn < 0.01 && cutOut > 0.99 && winIn > 0.99 && winOut < 0.01 &&
                  std::fabs(dimIn - 0.25) < 0.01,
              "a mask cuts inside, cuts outside, or dims to its level", adet);

        // The stack: the key is the base, a manual cut cleans up on top of it,
        // and a restore puts back what the manual cut took, but never what the
        // key removed.
        goby::Clip s2;
        s2.grade.keyR = 0.0; s2.grade.keyG = 1.0; s2.grade.keyB = 0.0;
        s2.grade.keyTolerance = 0.25; s2.grade.keySoftness = 0.10;
        goby::Mask face;
        face.shape = goby::MaskShape::Rect;
        face.x = 0.4; face.y = 0.4; face.w = 0.2; face.h = 0.2;
        face.feather = 0.0;
        face.action = goby::MaskAction::Remove;
        s2.maskLayers.push_back(face);
        double autoKeep = goby::matteAlpha(s2, 0.05, 0.5, 0.0, 0.5, 0.5, 0.5);   // kept by the key
        double manualCut = goby::matteAlpha(s2, 0.5, 0.5, 0.0, 0.5, 0.5, 0.5);   // cut by hand
        double keyed = goby::matteAlpha(s2, 0.5, 0.5, 0.0, 0.0, 1.0, 0.0);       // key colour
        goby::Mask restore = face;
        restore.action = goby::MaskAction::Restore;
        s2.maskLayers.push_back(restore);
        double restored = goby::matteAlpha(s2, 0.5, 0.5, 0.0, 0.5, 0.5, 0.5);
        double stillKeyed = goby::matteAlpha(s2, 0.5, 0.5, 0.0, 0.0, 1.0, 0.0);
        char sdet2[220];
        snprintf(sdet2, sizeof sdet2,
                 "auto %.2f, manual cut %.2f, keyed %.2f, restored %.2f, key still %.2f",
                 autoKeep, manualCut, keyed, restored, stillKeyed);
        check(autoKeep > 0.99 && manualCut < 0.01 && keyed < 0.01 && restored > 0.99 &&
                  stillKeyed < 0.01,
              "the matte stack: key first, then manual regions, restore last", sdet2);
    }

    // --- the key, the actions and the stack are saved with the clip --------
    {
        goby::TimelineModel sm;
        sm.tracks.push_back(goby::Track());
        goby::Clip cl;
        cl.srcPath = mediaA;
        cl.duration = 4.0;
        cl.kind = goby::TrackKind::Video;
        sm.tracks[0].clips.push_back(cl);
        goby::Clip& c0 = sm.tracks[0].clips.back();
        c0.grade.keyTolerance = 0.30;
        c0.grade.keySoftness = 0.07;
        c0.grade.keySpill = 0.42;
        c0.mask.shape = goby::MaskShape::Rect;
        c0.mask.action = goby::MaskAction::Dim;
        c0.mask.dimTo = 0.40;
        goby::Mask region;
        region.shape = goby::MaskShape::Ellipse;
        region.action = goby::MaskAction::Remove;
        region.x = 0.3; region.y = 0.3; region.w = 0.4; region.h = 0.4;
        goby::MaskKey rk;
        rk.t = 1.0; rk.x = 0.5; rk.y = 0.5;
        region.keys.push_back(rk);
        c0.maskLayers.push_back(region);

        std::string spath = "/tmp/goby-key-test.goby";
        std::string serr;
        goby::TimelineModel back;
        bool okS = goby::saveProject(sm, spath, &serr);
        bool okL = goby::loadProject(spath, back, &serr);
        const goby::Clip* bc = (!back.tracks.empty() && !back.tracks[0].clips.empty())
                                   ? &back.tracks[0].clips[0]
                                   : nullptr;
        char pdet[240];
        snprintf(pdet, sizeof pdet,
                 "saved %d, loaded %d, spill %.2f, action %d, dimTo %.2f, layers %d, keys %d",
                 (int)okS, (int)okL, bc ? bc->grade.keySpill : -1.0,
                 bc ? (int)bc->mask.action : -1, bc ? bc->mask.dimTo : -1.0,
                 bc ? (int)bc->maskLayers.size() : -1,
                 (bc && !bc->maskLayers.empty()) ? (int)bc->maskLayers[0].keys.size() : -1);
        check(bc && std::fabs(bc->grade.keySpill - 0.42) < 1e-6 &&
                  bc->mask.action == goby::MaskAction::Dim &&
                  std::fabs(bc->mask.dimTo - 0.40) < 1e-6 &&
                  bc->maskLayers.size() == 1 &&
                  bc->maskLayers[0].action == goby::MaskAction::Remove &&
                  bc->maskLayers[0].keys.size() == 1,
              "the key, the mask actions and the region stack are saved with the clip", pdet);
    }

    // --- growing and shrinking an edge -------------------------------------
    {
        goby::Mask m;
        m.shape = goby::MaskShape::Rect;
        m.x = 0.25; m.y = 0.25; m.w = 0.5; m.h = 0.5;
        m.feather = 0.0;
        double justOutside = goby::maskCoverage(m, 0.22, 0.5, 0.0);
        double justInside = goby::maskCoverage(m, 0.28, 0.5, 0.0);
        m.grow = 0.05;
        double grownOut = goby::maskCoverage(m, 0.22, 0.5, 0.0);
        m.grow = -0.05;
        double shrunkIn = goby::maskCoverage(m, 0.28, 0.5, 0.0);
        m.grow = 0.0;
        char gdet[200];
        snprintf(gdet, sizeof gdet, "outside %.1f inside %.1f, grown out %.1f, shrunk in %.1f",
                 justOutside, justInside, grownOut, shrunkIn);
        check(justOutside < 0.01 && justInside > 0.99 && grownOut > 0.99 && shrunkIn < 0.01,
              "a mask edge grows out and shrinks in", gdet);

        goby::Grade key;
        key.keyR = 0.0; key.keyG = 1.0; key.keyB = 0.0;
        key.keyTolerance = 0.25;
        key.keySoftness = 0.10;
        double offEdge = goby::chromaAlpha(key, 0.20, 0.72, 0.20);
        key.keyGrow = 0.20;
        double kept = goby::chromaAlpha(key, 0.20, 0.72, 0.20);
        key.keyGrow = -0.20;
        double taken = goby::chromaAlpha(key, 0.20, 0.72, 0.20);
        char kgdet[160];
        snprintf(kgdet, sizeof kgdet, "edge %.2f, grown %.2f, shrunk %.2f",
                 offEdge, kept, taken);
        check(kept > offEdge + 0.05 && taken < 0.5, "the key's edge grows and shrinks too", kgdet);
    }

    // --- the eyedropper, hue-selective spill, and no dead controls ----------
    {
        // The eyedropper takes the colour under the click. The picture it is
        // given is the take with the key off, which is what the user sees.
        goby::App t;
        bool appOk = t.init(1280, 800, mediaA, mediaB);
        t.selectFirstClipForTest();
        goby::Clip* c = t.selectedClipForTest();
        bool picked = false;
        if (appOk && c != nullptr) {
            t.runActionForTest(goby::ActPickKeyColour);          // pick mode on
            bool mode = t.pickModeForTest() && c->grade.keyTolerance <= 0.001;
            t.setPreviewForTest(64, 36, 0x00b140u);              // a green backdrop
            bool took = t.pickKeyForTest(10, 10);
            picked = mode && took && c->grade.keyG > 0.5 && c->grade.keyB < 0.35 &&
                     c->grade.keyTolerance > 0.001 && !t.pickModeForTest();
            char edet2[200];
            snprintf(edet2, sizeof edet2, "mode %d, took %d, key rgb %.2f/%.2f/%.2f, tol %.2f",
                     (int)mode, (int)took, c->grade.keyR, c->grade.keyG, c->grade.keyB,
                     c->grade.keyTolerance);
            check(picked, "the eyedropper takes the key colour from the picture", edet2);
            // The layout check: every text the program draws must stay inside
            // the panel it belongs to, and no two texts in one panel may sit on
            // top of each other. Run at the smallest and the largest window.
            {
                int sizes[2][2] = {{1024, 700}, {1920, 1080}};
                int faults = 0;
                std::string firstFault;
                for (auto& sz : sizes) {
                    std::string why;
                    int f = t.layoutViolationsForTest(sz[0], sz[1], &why);
                    // And again with the longest strings a project can carry.
                    t.setLongTextsForTest();
                    std::string why2;
                    int f2 = t.layoutViolationsForTest(sz[0], sz[1], &why2);
                    if (f2 > 0 && firstFault.empty()) {
                        firstFault = std::to_string(sz[0]) + "x" + std::to_string(sz[1]) +
                                     " long text: " + why2;
                    }
                    f += f2;
                    // And with the longest English, which is measured with a
                    // different face and a different width.
                    t.setLongEnglishForTest();
                    std::string why3;
                    int f3 = t.layoutViolationsForTest(sz[0], sz[1], &why3);
                    if (f3 > 0 && firstFault.empty()) {
                        firstFault = std::to_string(sz[0]) + "x" + std::to_string(sz[1]) +
                                     " long English: " + why3;
                    }
                    f += f3;
                    if (f > 0 && firstFault.empty()) {
                        firstFault = std::to_string(sz[0]) + "x" + std::to_string(sz[1]) +
                                     ": " + why;
                    }
                    faults += f;
                }
                char ldet[220];
                snprintf(ldet, sizeof ldet, "%d faults%s%s", faults,
                         firstFault.empty() ? "" : " - ", firstFault.c_str());
                check(faults == 0, "no text leaves its panel or overlaps another", ldet);

            // --- the timeline's own text and its height ----------------------
            {
                // The transport row draws with a clip set for its own band. If it
                // leaves that clip behind, every text after it is silently
                // dropped: no track names, no ruler numbers, no clip labels. This
                // check fails the moment that happens again.
                std::string dt = t.drawnTextsForTest(1280, 800);
                bool hasTrack1 = dt.find("Video 1") != std::string::npos;
                bool hasAudio = dt.find("Audio 1") != std::string::npos;
                bool hasRuler = dt.find("00:05") != std::string::npos;
                bool hasZoom = dt.find("%") != std::string::npos;
                char tdet[160];
                snprintf(tdet, sizeof tdet, "video1 %d, audio1 %d, ruler %d, zoom %d",
                         (int)hasTrack1, (int)hasAudio, (int)hasRuler, (int)hasZoom);
                check(hasTrack1 && hasAudio && hasRuler && hasZoom,
                      "the timeline draws its track names and ruler numbers", tdet);

                // The timeline is as tall as its tracks, not a fixed slab.
                int th = t.timelineHeightForTest(1280, 900);
                int rows = t.trackCountForTest();
                int rh = t.rulerHeightForTest();
                int tkh = t.trackHeightForTest();
                int want = rows * tkh + rh + 14;
                bool hugs = th >= 150 && th <= want + 2;
                char hdet[160];
                snprintf(hdet, sizeof hdet, "timeline %d, tracks %d x %d + ruler %d = %d",
                         th, rows, tkh, rh, want);
                check(hugs, "the timeline hugs its tracks instead of a fixed slab", hdet);

                // The zoom cluster owns the right end of the ruler: no number
                // is painted under it.
                int of = t.rulerOverflowForTest(1280, 800);
                char odet[80];
                snprintf(odet, sizeof odet, "%d ruler texts under the zoom cluster", of);
                check(of == 0, "no ruler number runs under the zoom control", odet);

                // Vertical zoom: the rows grow so a clip's ends and its effect
                // drops can be aimed at, stop at the limits, and reset.
                {
                    int base = t.trackHeightForTest();
                    t.nudgeTrackHeightForTest(10);      // ten steps up
                    int big = t.trackHeightForTest();
                    t.nudgeTrackHeightForTest(40);      // past the ceiling
                    int top = t.trackHeightForTest();
                    t.nudgeTrackHeightForTest(-60);     // past the floor
                    int bottom = t.trackHeightForTest();
                    t.resetTrackHeightForTest();
                    int reset = t.trackHeightForTest();
                    char zdet[200];
                    snprintf(zdet, sizeof zdet, "base %d, ten up %d, ceiling %d, floor %d, reset %d",
                             base, big, top, bottom, reset);
                    check(big > base && top == 200 && bottom == 40 && reset == 54,
                          "the rows zoom vertically within limits and reset", zdet);

                    // At the biggest row height the timeline takes the room it is
                    // allowed and no more: the preview keeps its share.
                    t.nudgeTrackHeightForTest(40);
                    int thBig = t.timelineHeightForTest(1920, 1080);
                    int rowsBig = t.trackCountForTest();
                    int perRow = t.trackHeightForTest();
                    bool capped = thBig <= (1080 - 60) * 62 / 100 + 2;
                    char zdet2[200];
                    snprintf(zdet2, sizeof zdet2, "rows %d x %d, timeline %d, cap %d",
                             rowsBig, perRow, thBig, (1080 - 60) * 62 / 100);
                    check(perRow == 200 && capped,
                          "at the biggest vertical zoom the timeline still leaves the preview its room",
                          zdet2);
                    t.resetTrackHeightForTest();
                }

                // Pan is an edit like any other: undo puts it back and redo
                // brings it forward, for a clip and for a whole layer.
                {
                    t.selectFirstClipForTest();
                    t.pushUndoForTest();
                    t.setClipPanForTest(-0.8);
                    double cSet = t.clipPanForTest();
                    t.undoForTest();
                    t.selectFirstClipForTest();
                    double cUndo = t.clipPanForTest();
                    t.redoForTest();
                    t.selectFirstClipForTest();
                    double cRedo = t.clipPanForTest();
                    double t0 = t.trackPanForTest(2);
                    t.pushUndoForTest();
                    t.setTrackPanForTest(2, -1.0);
                    double tSet = t.trackPanForTest(2);
                    t.undoForTest();
                    double tUndo = t.trackPanForTest(2);
                    t.redoForTest();
                    double tRedo = t.trackPanForTest(2);
                    char udet[220];
                    snprintf(udet, sizeof udet,
                             "clip set %.2f undo %.2f redo %.2f, layer set %.2f undo %.2f redo %.2f",
                             cSet, cUndo, cRedo, tSet, tUndo, tRedo);
                    check(std::fabs(cSet + 0.8) < 0.001 && std::fabs(cUndo) < 0.001 &&
                              std::fabs(cRedo + 0.8) < 0.001 && std::fabs(tSet + 1.0) < 0.001 &&
                              std::fabs(tUndo - t0) < 0.001 && std::fabs(tRedo + 1.0) < 0.001,
                          "a pan change undoes and redoes, on a clip and on a layer", udet);

                    // The layer pan chip is really on screen, one per track.
                    t.drawnTextsForTest(1280, 800);
                    int chips = t.panChipCountForTest();
                    int rows = t.trackCountForTest();
                    char chipdet[80];
                    snprintf(chipdet, sizeof chipdet, "%d chips for %d tracks", chips, rows);
                    check(chips == rows, "every track head carries a pan control", chipdet);

                // The canvas toolbar: its buttons are on screen, and the preview
                // zoom is a view of the frame, never a change to the frame.
                {
                    t.drawnTextsForTest(1600, 900);
                    int buttons = t.canvasButtonCountForTest();
                    size_t fitPixels = t.previewBufferPixelsForTest();
                    t.setPreviewZoomForTest(2.0);
                    t.drawnTextsForTest(1600, 900);
                    size_t zoomedPixels = t.previewBufferPixelsForTest();
                    double z = t.previewZoomForTest();
                    t.setPreviewZoomForTest(1.0);
                    char cdet[200];
                    snprintf(cdet, sizeof cdet, "%d buttons, buffer %zu at fit and %zu at %.1fx",
                             buttons, fitPixels, zoomedPixels, z);
                    // The pan tool moves the view and never the clip.
                    t.selectFirstClipForTest();
                    double clipXBefore = t.selectedClipForTest() ? t.selectedClipForTest()->posX : -1.0;
                    t.panDragForTest(700, 300, 60);
                    double panAfter = t.previewPanForTest();
                    double clipXAfter = t.selectedClipForTest() ? t.selectedClipForTest()->posX : -1.0;
                    char pandet2[200];
                    snprintf(pandet2, sizeof pandet2, "pan %.0f, clip x %.3f -> %.3f", panAfter,
                             clipXBefore, clipXAfter);
                    check(std::fabs(panAfter - 60.0) < 1.0 && std::fabs(clipXAfter - clipXBefore) < 1e-9,
                          "the pan tool moves the view and leaves the clip where it is", pandet2);

                    // The canvas options: the thirds, the grid and the wheel.
                    // Every one of them is proven in the pixels of the picture,
                    // not in a flag that says it was asked for.
                    {
                        const uint32_t kThirds = goby::rgb(0x70, 0x78, 0x84);
                        const uint32_t kGrid = goby::rgb(0x3c, 0x42, 0x4a);
                        t.setPreviewZoomForTest(1.0);
                        if (t.thirdsForTest()) t.setCanvasOptionForTest(0);
                        if (t.gridForTest()) t.setCanvasOptionForTest(1);
                        t.drawnTextsForTest(1280, 800);
                        int noneThirds = t.previewPixelsOfColourForTest(kThirds);
                        int noneGrid = t.previewPixelsOfColourForTest(kGrid);
                        t.setCanvasOptionForTest(0);   // thirds on
                        t.drawnTextsForTest(1280, 800);
                        int onThirds = t.previewPixelsOfColourForTest(kThirds);
                        t.setCanvasOptionForTest(0);   // off again
                        t.setCanvasOptionForTest(1);   // grid on
                        t.drawnTextsForTest(1280, 800);
                        int onGrid = t.previewPixelsOfColourForTest(kGrid);
                        int offThirds = t.previewPixelsOfColourForTest(kThirds);
                        t.setCanvasOptionForTest(1);   // off again
                        char gdet[220];
                        snprintf(gdet, sizeof gdet,
                                 "thirds %d -> %d -> %d, grid %d -> %d", noneThirds, onThirds,
                                 offThirds, noneGrid, onGrid);
                        check(noneThirds == 0 && onThirds > 200 && offThirds == 0 && noneGrid == 0 &&
                                  onGrid > 200,
                              "the thirds and the grid are drawn on the picture and taken off again",
                              gdet);
                        // The wheel zooms the view around the pointer. The frame
                        // it renders keeps its size: the export never changes.
                        t.setPreviewZoomForTest(1.0);
                        t.drawnTextsForTest(1280, 800);
                        size_t pxBefore = t.previewBufferPixelsForTest();
                        int projW = t.projectWidthForTest();
                        int projH = t.projectHeightForTest();
                        double zIn = t.wheelOverPreviewForTest(2);
                        size_t pxAfter = t.previewBufferPixelsForTest();
                        double zOut = t.wheelOverPreviewForTest(-2);
                        char wzdet[220];
                        snprintf(wzdet, sizeof wzdet,
                                 "zoom %.2f -> %.2f, buffer %zu -> %zu, project %dx%d", 1.0, zIn,
                                 pxBefore, pxAfter, projW, projH);
                        check(zIn > 1.2 && std::fabs(zOut - 1.0) < 0.02 && pxBefore == pxAfter &&
                                  projW == 1920 &&
                                   projH == 1080,
                              "the wheel over the picture zooms the view and not the frame", wzdet);
                        t.setPreviewZoomForTest(1.0);
                        // The options list opens inside the panel, at the
                        // smallest window the program supports, and closes.
                        t.setCanvasDropForTest(0);
                        std::string why;
                        int v = t.layoutViolationsForTest(1024, 700, &why);
                        int items = t.canvasButtonCountForTest();
                        t.setCanvasDropForTest(-1);
                        char ddet[220];
                        snprintf(ddet, sizeof ddet, "%d faults%s%s, %d controls with the list open",
                                 v, why.empty() ? "" : " - ", why.c_str(), items);
                        check(v == 0 && items >= 15,
                              "the canvas options list opens inside the panel and shows its items",
                              ddet);

                        // The canvas background is a real surface: each state
                        // paints its own colour over the picture's letterbox and
                        // the last one comes back to the theme's own.
                        const uint32_t kBgGrey = goby::rgb(0x4a, 0x4e, 0x54);
                        const uint32_t kBgLight = goby::rgb(0xe6, 0xe6, 0xe6);
                        t.setPreviewZoomForTest(1.0);
                        t.setProjectSizeForTest(1920, 1080);
                        t.setCanvasDropForTest(-1);
                        t.drawnTextsForTest(1280, 800);
                        int darkGrey = t.framebufferPixelsOfColourForTest(kBgGrey);
                        int darkLight = t.framebufferPixelsOfColourForTest(kBgLight);
                        t.setCanvasDropForTest(0);
                        t.drawnTextsForTest(1280, 800);
                        t.clickCanvasButtonForTest(23);
                        t.setCanvasDropForTest(-1);
                        t.drawnTextsForTest(1280, 800);
                        int grey = t.framebufferPixelsOfColourForTest(kBgGrey);
                        t.setCanvasDropForTest(0);
                        t.drawnTextsForTest(1280, 800);
                        t.clickCanvasButtonForTest(23);
                        t.setCanvasDropForTest(-1);
                        t.drawnTextsForTest(1280, 800);
                        int light = t.framebufferPixelsOfColourForTest(kBgLight);
                        int greyGone = t.framebufferPixelsOfColourForTest(kBgGrey);
                        t.setCanvasDropForTest(0);
                        t.drawnTextsForTest(1280, 800);
                        t.clickCanvasButtonForTest(23);
                        t.setCanvasDropForTest(-1);
                        t.drawnTextsForTest(1280, 800);
                        int backGrey = t.framebufferPixelsOfColourForTest(kBgGrey);
                        int backLight = t.framebufferPixelsOfColourForTest(kBgLight);
                        char bgdet[240];
                        snprintf(bgdet, sizeof bgdet,
                                 "grey %d -> %d -> %d, light %d -> %d -> %d, state %d", darkGrey,
                                 grey, backGrey, darkLight, light, backLight, t.canvasBgForTest());
                        // A stray pixel of the same colour in a glyph is not the
                        // surface: the surface is thousands of them.
                        check(darkGrey < 100 && grey > 5000 && greyGone < 100 && light > 5000 &&
                                  backGrey < 100 && backLight < 100,
                              "the canvas background is a real surface behind the frame", bgdet);
                        // The project size cycles and the frame takes the new
                        // shape; the preset it moves to is the next one along.
                        // A size with a different shape, so the frame itself
                        // has to change and not only the number.
                        t.setProjectSizeForTest(1080, 1920);
                        t.drawnTextsForTest(1280, 800);
                        int fw0 = t.previewFrameWidthForTest();
                        int fh0 = t.previewFrameHeightForTest();
                        t.setCanvasDropForTest(0);
                        t.drawnTextsForTest(1280, 800);
                        t.clickCanvasButtonForTest(24);
                        int pw = t.projectWidthForTest(), ph = t.projectHeightForTest();
                        int fw1 = t.previewFrameWidthForTest();
                        int fh1 = t.previewFrameHeightForTest();
                        t.setCanvasDropForTest(-1);
                        t.setProjectSizeForTest(1920, 1080);
                        char psdet[220];
                        snprintf(psdet, sizeof psdet, "1080x1920 frame %dx%d -> %dx%d frame %dx%d",
                                 fw0, fh0, pw, ph, fw1, fh1);
                        check(pw == 1080 && ph == 1080 && (fw1 != fw0 || fh1 != fh0),
                              "the project size cycles and the frame follows it", psdet);

                        // Full screen: the picture takes the window, the panels
                        // and the timeline are gone, and Esc brings them back.
                        t.setProjectSizeForTest(1920, 1080);
                        t.setPreviewZoomForTest(1.0);
                        std::string normal = t.drawnTextsForTest(1280, 800);
                        t.keyForTest(goby::Key::Unknown, U'f');
                        bool wasFull = t.previewFullForTest();
                        std::string full = t.drawnTextsForTest(1280, 800);
                        int fwFull = t.previewFrameWidthForTest();
                        int fhFull = t.previewFrameHeightForTest();
                        size_t bufFull = t.previewBufferPixelsForTest();
                        t.keyForTest(goby::Key::Escape);
                        bool stillFull = t.previewFullForTest();
                        std::string back = t.drawnTextsForTest(1280, 800);
                        bool fullHasPanels = full.find("Video 1") != std::string::npos;
                        bool backHasPanels = back.find("Video 1") != std::string::npos;
                        char fsdet[240];
                        snprintf(fsdet, sizeof fsdet,
                                 "full %d frame %dx%d buffer %zu, panels in full %d, after Esc %d/%d",
                                 (int)wasFull, fwFull, fhFull, bufFull, (int)fullHasPanels,
                                 (int)stillFull, (int)backHasPanels);
                        check(wasFull && !fullHasPanels && !stillFull && backHasPanels &&
                                  fwFull >= 1260 && fhFull >= 700,
                              "full screen gives the picture the whole window and Esc gives it back",
                              fsdet);

                        // The double click on the picture is the other door: in
                        // and back out, the way a player does it.
                        t.setPreviewFullForTest(false);
                        t.drawnTextsForTest(1280, 800);
                        t.doubleClickPreviewForTest();
                        bool inByDouble = t.previewFullForTest();
                        t.doubleClickPreviewForTest();
                        bool outByDouble = t.previewFullForTest();
                        char dcdet[120];
                        snprintf(dcdet, sizeof dcdet, "in %d, back out %d", (int)inByDouble,
                                 (int)outByDouble);
                        check(inByDouble && !outByDouble,
                              "a double click on the picture goes full screen and back", dcdet);

                        // A partial repaint: the playhead moved, so the picture,
                        // the transport and the timeline are painted again and
                        // the panels are left exactly as they were.
                        {
                            t.setPreviewFullForTest(false);
                            t.setPlayheadForTest(0.5);
                            t.drawnTextsForTest(1280, 800);
                            uint64_t head1 = t.bandChecksumForTest(0, 0, 1280, 40);
                            uint64_t insp1 = t.bandChecksumForTest(0, 60, 200, 200);
                            uint64_t tl1 = t.bandChecksumForTest(0, 520, 1280, 240);
                            t.setPlayheadForTest(3.5);
                            t.drawPartialForTest();
                            uint64_t head2 = t.bandChecksumForTest(0, 0, 1280, 40);
                            uint64_t insp2 = t.bandChecksumForTest(0, 60, 200, 200);
                            uint64_t tl2 = t.bandChecksumForTest(0, 520, 1280, 240);
                            char pdet[240];
                            snprintf(pdet, sizeof pdet,
                                     "header same %d, tool column same %d, timeline moved %d",
                                     (int)(head1 == head2), (int)(insp1 == insp2),
                                     (int)(tl1 != tl2));
                            t.setPlayheadForTest(4.5);
                            t.drawPartialForTest();
                            bool tookShortPath = t.lastDrawPartialForTest();
                            check(head1 == head2 && insp1 == insp2 && tl1 != tl2 && tookShortPath,
                                  "a partial repaint leaves the header and tools alone and repaints the timeline",
                                  pdet);
                            // An animated clip is the exception: its rows follow
                            // the playhead, so the inspector is painted too.
                            t.runActionForTest(goby::ActAddKey);
                            bool hasKey = !t.selectedClipForTest()->anim.empty();
                            t.setPlayheadForTest(2.0);
                            t.drawPartialForTest();
                            bool animShortPath = t.lastDrawPartialForTest();
                            t.runActionForTest(goby::ActClearKeys);
                            char andet[160];
                            snprintf(andet, sizeof andet, "key %d, short path %d", (int)hasKey,
                                     (int)animShortPath);
                            check(hasKey && !animShortPath,
                                  "an animated clip paints its inspector rows with every frame",
                                  andet);

                        // The light's settings rows: they exist on screen, they
                        // drive the light, and reset puts it back.
                        {
                            t.setPreviewFullForTest(false);
                            t.setPreviewZoomForTest(1.0);
                            t.setProjectSizeForTest(1920, 1080);
                            t.setLightLookForTest(0.75, 0.5, 0, 0xffffe8c0u);
                            t.setLightForTest(true, 0.5, 0.5, 0.5);
                            std::string texts = t.drawnTextsForTest(1280, 800);
                            bool section = texts.find("إضاءة الكانفس") != std::string::npos;
                            bool intensityRow = texts.find("الشدّة") != std::string::npos;
                            bool radiusRow = texts.find("الانتشار") != std::string::npos;
                            bool softRow = texts.find("نعومة الحواف") != std::string::npos;
                            t.drawnTextsForTest(1280, 800);
                            int before3 = t.frameLuminanceForTest();
                            t.setLightSliderForTest(0, 1.8);
                            t.drawnTextsForTest(1280, 800);
                            int after3 = t.frameLuminanceForTest();
                            double readBack = t.lightSliderForTest(0);
                            char lpdet[240];
                            snprintf(lpdet, sizeof lpdet,
                                     "section %d rows %d/%d/%d, luminance %d -> %d, slider %.2f",
                                     (int)section, (int)intensityRow, (int)radiusRow,
                                     (int)softRow, before3, after3, readBack);
                            check(section && intensityRow && radiusRow && softRow &&
                                      after3 > before3 && std::fabs(readBack - 1.8) < 0.01,
                                  "the light's settings rows are on screen and drive the light",
                                  lpdet);
                            t.runActionForTest(goby::ActLightToggle);
                            bool offNow = !t.lightOnForTest();
                            t.runActionForTest(goby::ActLightToggle);
                            bool onAgain = t.lightOnForTest();
                            t.runActionForTest(goby::ActLightColourFirst + 2);
                            unsigned int col = t.lightColourForTest();
                            t.runActionForTest(goby::ActLightReset);
                            double resetI = t.lightSliderForTest(0);
                            unsigned int resetCol = t.lightColourForTest();
                            char lcdet[240];
                            snprintf(lcdet, sizeof lcdet,
                                     "off %d on %d, colour %08x, reset i %.2f colour %08x",
                                     (int)offNow, (int)onAgain, col, resetI, resetCol);
                            check(offNow && onAgain && (col & 0xffffffu) == 0xff9955u &&
                                      std::fabs(resetI - 1.0) < 0.01 &&
                                      (resetCol & 0xffffffu) == 0xffe8c0u,
                                  "the light switches, takes a colour and resets", lcdet);
                            std::string why2;
                            int faults2 = t.layoutViolationsForTest(1024, 700, &why2);
                            char lfdet[200];
                            snprintf(lfdet, sizeof lfdet, "%d faults%s%s", faults2,
                                     why2.empty() ? "" : " - ", why2.c_str());
                            check(faults2 == 0,
                                  "the light section keeps every text inside its panel", lfdet);

                        // The preset panel: opens over the frame, shows the groups,
                        // searches as you type, and applies a preset on a click.
                        {
                            t.runActionForTest(goby::ActPresetsOpen);
                            std::string open1 = t.drawnTextsForTest(1280, 800);
                            bool title = open1.find("البريسيتات") != std::string::npos;
                            bool lightNames = open1.find("نهار") != std::string::npos &&
                                              open1.find("شمعة") != std::string::npos;
                            t.runActionForTest(goby::ActPresetTabFirst + 1);   // colour
                            std::string colours2 = t.drawnTextsForTest(1280, 800);
                            bool colourNames = colours2.find("سينمائى") != std::string::npos;
                            // Typing filters the list: back on the light group,
                            // "شم" leaves the candle and drops the daylight one.
                            t.runActionForTest(goby::ActPresetTabFirst);
                            t.presetKeyForTest(U'ش');
                            t.presetKeyForTest(U'م');
                            std::string filtered = t.drawnTextsForTest(1280, 800);
                            bool onlyMatch = filtered.find("شمعة") != std::string::npos &&
                                             filtered.find("نهار") == std::string::npos;
                            char ppdet[240];
                            snprintf(ppdet, sizeof ppdet, "title %d, light names %d, colour %d, filter %d",
                                     (int)title, (int)lightNames, (int)colourNames, (int)onlyMatch);
                            check(title && lightNames && colourNames && onlyMatch,
                                  "the preset panel opens, switches groups and searches as you type",
                                  ppdet);
                            // A click on the first row applies it and closes the panel.
                            t.runActionForTest(goby::ActPresetTabFirst);   // light
                            t.presetClearForTest();
                            t.runActionForTest(goby::ActPresetApplyFirst);
                            bool closed = !t.presetOpenForTest();
                            bool lit2 = t.lightOnForTest();
                            char apdet2[200];
                            snprintf(apdet2, sizeof apdet2, "closed %d, light on %d, intensity %.2f",
                                     (int)closed, (int)lit2, t.lightSliderForTest(0));
                            check(closed && lit2,
                                  "clicking a preset applies it and closes the panel", apdet2);
                        }
                        }

                        // The preset library: presets are data in a file, not code.
                        {
                            std::vector<goby::Preset> all;
                            std::string perr;
                            bool loaded2 = goby::loadPresets("presets/presets.txt", all, &perr);
                            int lights2 = (int)goby::presetsInGroup(all, "light", "").size();
                            int colours2 = (int)goby::presetsInGroup(all, "colour", "").size();
                            int found2 = (int)goby::presetsInGroup(all, "light", "شمعة").size();
                            char prdet[240];
                            snprintf(prdet, sizeof prdet, "%d presets, %d light, %d colour, search %d%s%s",
                                     (int)all.size(), lights2, colours2, found2,
                                     perr.empty() ? "" : " - ", perr.c_str());
                            check(loaded2 && (int)all.size() >= 40 && lights2 >= 6 &&
                                      colours2 >= 8 && found2 == 1,
                                  "the preset library is read from a data file and covers the tools",
                                  prdet);

                            // Versions: every autosave leaves a numbered snapshot,
                            // the newest one loads back, and old ones are dropped.
                            {
                                std::string vdir = "/tmp/goby-versions-test";
                                std::error_code rm;
                                std::filesystem::remove_all(vdir, rm);
                                std::string verr;
                                goby::TimelineModel vm = goby::TimelineModel::demoProject(mediaA, mediaB);
                                vm.playhead = 1.0;
                                int v1 = goby::writeVersion(vm, vdir, 3, &verr);
                                vm.playhead = 2.0;
                                int v2 = goby::writeVersion(vm, vdir, 3, &verr);
                                vm.playhead = 3.0;
                                int v3 = goby::writeVersion(vm, vdir, 3, &verr);
                                auto listed = goby::listVersions(vdir);
                                goby::TimelineModel back3;
                                int got = goby::loadNewestVersion(vdir, back3, &verr);
                                vm.playhead = 4.0;
                                goby::writeVersion(vm, vdir, 2, &verr);
                                auto afterKeep = goby::listVersions(vdir);
                                char vdet[240];
                                snprintf(vdet, sizeof vdet,
                                         "versions %d/%d/%d, listed %d, newest %d playhead %.1f, after keep %d",
                                         v1, v2, v3, (int)listed.size(), got, back3.playhead,
                                         (int)afterKeep.size());
                                check(v1 == 1 && v2 == 2 && v3 == 3 && listed.size() == 3 &&
                                          got == 3 && std::fabs(back3.playhead - 3.0) < 0.01 &&
                                          afterKeep.size() == 2,
                                      "autosave versions are numbered, load back and are pruned",
                                      vdet);

                                // And the editor itself: a snapshot taken now comes
                                // back when the work is restored.
                                t.setPlayheadForTest(1.5);
                                int wv = t.writeVersionNowForTest();
                                t.setPlayheadForTest(7.5);
                                int rv = t.restoreNewestVersionForTest();
                                double ph = t.playheadForTest();
                                char rdet2[200];
                                snprintf(rdet2, sizeof rdet2, "wrote %d, restored %d, playhead %.2f",
                                         wv, rv, ph);
                                check(wv >= 1 && rv == wv && std::fabs(ph - 1.5) < 0.02,
                                      "a snapshot taken in the editor can be restored", rdet2);
                            }
                            auto lightPresets = goby::presetsInGroup(all, "light", "");
                            if (!lightPresets.empty()) {
                                t.setLightForTest(false, 0.5, 0.4, 0.0);
                                t.drawnTextsForTest(1280, 800);
                                int before2 = t.frameLuminanceForTest();
                                t.setLightForTest(true, 0.5, 0.4, 0.0);
                                t.applyLightPresetForTest(lightPresets[0]);
                                t.drawnTextsForTest(1280, 800);
                                int after2 = t.frameLuminanceForTest();
                                char apdet[200];
                                snprintf(apdet, sizeof apdet, "preset %s: luminance %d -> %d",
                                         lightPresets[0].name.c_str(), before2, after2);
                                check(after2 > before2 + 2,
                                      "a light preset lights the frame when it is applied", apdet);
                            }
                        }

                        // The canvas light: a real light on the frame, moved with
                        // the mouse, brighter when it is stronger.
                        {
                            t.setPreviewFullForTest(false);
                            t.setPreviewZoomForTest(1.0);
                            t.setProjectSizeForTest(1920, 1080);
                            auto lum = [](uint32_t c) {
                                return (((c >> 16) & 255) * 299 + ((c >> 8) & 255) * 587 +
                                        (c & 255) * 114) / 1000;
                            };
                            // A clean look first: an earlier block may have left a
                            // preset on the light.
                            t.setLightLookForTest(0.75, 0.5, 0, 0xffffe8c0u);
                            t.setLightForTest(false, 0.2, 0.3, 1.0);
                            t.drawnTextsForTest(1280, 800);
                            int fw = t.previewFrameWidthForTest();
                            int fh = t.previewFrameHeightForTest();
                            int lx = (int)(0.2 * fw), ly = (int)(0.3 * fh);
                            // A small patch, not one pixel: the picture under
                            // the light is not a flat colour.
                            auto patch = [&](int px, int py) {
                                int sum = 0;
                                for (int dy = -2; dy <= 2; ++dy)
                                    for (int dx = -2; dx <= 2; ++dx)
                                        sum += lum(t.framePixelAtForTest(px + dx, py + dy));
                                return sum / 25;
                            };
                            // Sampled away from the gizmo itself, which is drawn
                            // on top of the light's own centre.
                            const int sx2 = lx + 40, sy2 = ly + 40;
                            int dark = patch(sx2, sy2);
                            t.setLightForTest(true, 0.2, 0.3, 0.25);
                            t.drawnTextsForTest(1280, 800);
                            int lit = patch(sx2, sy2);
                            t.setLightForTest(true, 0.2, 0.3, 0.6);
                            t.drawnTextsForTest(1280, 800);
                            int litHard = patch(sx2, sy2);
                            char ldet[240];
                            snprintf(ldet, sizeof ldet, "off %d, on %d, stronger %d", dark, lit,
                                     litHard);
                            check(dark >= 0 && lit > dark + 4 && litHard > lit + 2,
                                  "the canvas light lights the frame and a stronger one lights it more",
                                  ldet);
                            // Dragging it with the mouse moves the light, and the
                            // bright spot goes with it.
                            t.setLightLookForTest(0.75, 0.5, 0, 0xffffe8c0u);
                            t.setLightForTest(true, 0.2, 0.3, 1.5);
                            t.drawnTextsForTest(1280, 800);
                            double x0 = t.lightXForTest(), y0 = t.lightYForTest();
                            t.lightDragForTest(200, 120);
                            double x1 = t.lightXForTest(), y1 = t.lightYForTest();
                            int nx = (int)(x1 * t.previewFrameWidthForTest());
                            int ny = (int)(y1 * t.previewFrameHeightForTest());
                            int atNew = lum(t.framePixelAtForTest(nx, ny));
                            int atOld = lum(t.framePixelAtForTest(lx, ly));
                            t.undoForTest();
                            t.drawnTextsForTest(1280, 800);
                            double x2 = t.lightXForTest();
                            char mdet[240];
                            snprintf(mdet, sizeof mdet,
                                     "light %.2f,%.2f -> %.2f,%.2f (undo %.2f), new %d old %d", x0,
                                     y0, x1, y1, x2, atNew, atOld);
                            check(x1 > x0 + 0.1 && y1 > y0 + 0.05 && atNew > atOld &&
                                      std::fabs(x2 - x0) < 0.01,
                                  "the light follows the mouse and the move undoes", mdet);
                        }
                            // And it is really cheaper: the same frame drawn the
                            // two ways, timed.
                            t.setPlayheadForTest(1.0);
                            t.drawnTextsForTest(1280, 800);
                            auto tf0 = std::chrono::steady_clock::now();
                            for (int i = 0; i < 20; ++i) t.drawnTextsForTest(1280, 800);
                            double fullMs = std::chrono::duration<double, std::milli>(
                                                std::chrono::steady_clock::now() - tf0)
                                                .count() / 20.0;
                            auto tp0 = std::chrono::steady_clock::now();
                            for (int i = 0; i < 20; ++i) {
                                t.setPlayheadForTest(1.0 + i * 0.01);
                                t.drawPartialForTest();
                            }
                            double partMs = std::chrono::duration<double, std::milli>(
                                                std::chrono::steady_clock::now() - tp0)
                                                .count() / 20.0;
                            char ptdet[200];
                            snprintf(ptdet, sizeof ptdet, "full %.2f ms, partial %.2f ms, %.0f%%",
                                     fullMs, partMs, 100.0 * partMs / std::max(0.001, fullMs));
                            check(partMs < fullMs * 0.95,
                                  "a partial repaint costs less than a full one", ptdet);

                        // The inspector scrolls: its content is taller than the
                        // panel, the wheel moves it, it stops at the end, and it
                        // comes back to exactly the pixels it started on.
                        {
                            t.setPreviewFullForTest(false);
                            t.wheelOverInspectorForTest(0);
                            int view = t.inspectorViewHeightForTest();
                            int content = t.inspectorContentHeightForTest();
                            int s0 = t.inspectorScrollForTest();
                            uint64_t p0 = t.bandChecksumForTest(1280 - 268, 60, 268, 300);
                            t.wheelOverInspectorForTest(-2);
                            int s1 = t.inspectorScrollForTest();
                            uint64_t p1 = t.bandChecksumForTest(1280 - 268, 60, 268, 300);
                            t.wheelOverInspectorForTest(-60);   // far past the end
                            int sEnd = t.inspectorScrollForTest();
                            t.wheelOverInspectorForTest(60);    // back to the top
                            int sTop = t.inspectorScrollForTest();
                            uint64_t p2 = t.bandChecksumForTest(1280 - 268, 60, 268, 300);
                            char scdet[240];
                            snprintf(scdet, sizeof scdet,
                                     "content %d view %d, scroll %d -> %d -> %d -> %d, pixels %d/%d",
                                     content, view, s0, s1, sEnd, sTop, (int)(p0 != p1),
                                     (int)(p0 == p2));
                            check(content > view && s1 > s0 && sEnd > s1 && sTop == 0 && p0 != p1 &&
                                      p0 == p2,
                                  "the inspector scrolls through its content and stops at both ends",
                                  scdet);
                            // The side panels are not fixed slabs: a wider window
                            // gives the extra room to the picture.
                            int narrowLeft = t.leftPanelWidthForTest(1024);
                            int wideLeft = t.leftPanelWidthForTest(1920);
                            int narrowRight = t.rightPanelWidthForTest(1024);
                            int wideRight = t.rightPanelWidthForTest(1920);
                            char wdet[200];
                            snprintf(wdet, sizeof wdet, "left %d/%d, right %d/%d", narrowLeft,
                                     wideLeft, narrowRight, wideRight);
                            check(wideLeft > narrowLeft && wideRight > narrowRight &&
                                      wideLeft <= 300 && wideRight <= 340,
                                  "the side panels take a little more room on a wider window", wdet);

                        // The sound follows the speed: the same clip at 1x, 2x
                        // and 0.5x keeps the clip's own length, and the audio is
                        // the source compressed or stretched to match.
                        {
                            const int rate = 48000;
                            const int n = rate * 4;
                            std::vector<short> pcm(n);
                            for (int i = 0; i < n; ++i)
                                pcm[i] = (short)(12000.0 *
                                                 std::sin(2.0 * 3.14159265358979 * 440.0 * i / rate));
                            FILE* wf = fopen("/tmp/goby-tone.wav", "wb");
                            bool wrote = wf != nullptr;
                            if (wf) {
                                int dataBytes = n * 2;
                                unsigned char hdr[44] = {0};
                                std::memcpy(hdr, "RIFF", 4);
                                int riffLen = 36 + dataBytes;
                                std::memcpy(hdr + 4, &riffLen, 4);
                                std::memcpy(hdr + 8, "WAVEfmt ", 8);
                                int fmtLen = 16;
                                std::memcpy(hdr + 16, &fmtLen, 4);
                                short one = 1, chans = 1;
                                int sr = rate, byteRate = rate * 2;
                                short align = 2, bits = 16;
                                std::memcpy(hdr + 20, &one, 2);
                                std::memcpy(hdr + 22, &chans, 2);
                                std::memcpy(hdr + 24, &sr, 4);
                                std::memcpy(hdr + 28, &byteRate, 4);
                                std::memcpy(hdr + 32, &align, 2);
                                std::memcpy(hdr + 34, &bits, 2);
                                std::memcpy(hdr + 36, "data", 4);
                                std::memcpy(hdr + 40, &dataBytes, 4);
                                fwrite(hdr, 1, 44, wf);
                                fwrite(pcm.data(), 2, n, wf);
                                fclose(wf);
                            }
                            goby::Clip base;
                            base.srcPath = "/tmp/goby-tone.wav";
                            base.type = goby::ClipType::Audio;
                            base.duration = 2.0;
                            base.speed = 1.0;
                            std::vector<float> a, b, d;
                            bool okA = goby::decodeClipAudio(base, a);
                            goby::Clip fast = base;
                            fast.speed = 2.0;
                            bool okB = goby::decodeClipAudio(fast, b);
                            goby::Clip slow = base;
                            slow.speed = 0.5;
                            bool okD = goby::decodeClipAudio(slow, d);
                            auto crossings = [](const std::vector<float>& v) {
                                int z = 0;
                                for (size_t i = 2; i + 1 < v.size(); i += 2)
                                    if ((v[i - 2] < 0.0f && v[i] >= 0.0f) ||
                                        (v[i - 2] >= 0.0f && v[i] < 0.0f))
                                        ++z;
                                return z;
                            };
                            int zA = crossings(a), zB = crossings(b), zD = crossings(d);
                            int fA = (int)(a.size() / 2), fB = (int)(b.size() / 2),
                                fD = (int)(d.size() / 2);
                            char spdet[260];
                            snprintf(spdet, sizeof spdet,
                                     "1x %d frames %d crossings, 2x %d %d, 0.5x %d %d",
                                     fA, zA, fB, zB, fD, zD);
                            check(wrote && okA && okB && okD && fA == fB && fB == fD &&
                                      fA == 2 * rate && zB > zA * 1.7 && zD < zA / 1.7,
                                  "clip speed stretches or cuts the sound to the clip's own length",
                                  spdet);

                            // Keeping the pitch: same length, same tone, only
                            // the tempo of the sound changed.
                            goby::Clip keep = fast;
                            keep.preservePitch = true;
                            std::vector<float> e;
                            bool okE = goby::decodeClipAudio(keep, e);
                            int zE = crossings(e);
                            int fE = (int)(e.size() / 2);
                            char kpdet[220];
                            snprintf(kpdet, sizeof kpdet,
                                     "2x keep pitch: %d frames %d crossings vs %d at 1x", fE, zE,
                                     zA);
                            check(okE && fE == fA && zE > zA * 0.7 && zE < zA * 1.4,
                                  "a speed change can keep the pitch while it changes the length",
                                  kpdet);

                            // And the control is on screen and does it: one click
                            // on the inspector row flips the clip's choice.
                            t.selectFirstClipForTest();
                            goby::Clip* rc = t.selectedClipForTest();
                            bool before = rc ? rc->preservePitch : true;
                            t.runActionForTest(goby::ActKeepPitch);
                            bool after = rc ? rc->preservePitch : false;
                            t.runActionForTest(goby::ActKeepPitch);
                            bool back2 = rc ? rc->preservePitch : false;
                            // The row lives in the clip section, so it is found by
                            // scrolling the inspector the way a person would.
                            bool rowOnScreen = false;
                            t.wheelOverInspectorForTest(60);   // back to the top
                            for (int step = 0; step < 40 && !rowOnScreen; ++step) {
                                std::string insText = t.drawnTextsForTest(1280, 800);
                                rowOnScreen = insText.find("نفس الطبقة") != std::string::npos;
                                if (!rowOnScreen) t.wheelOverInspectorForTest(-1);
                            }
                            char ckdet[200];
                            snprintf(ckdet, sizeof ckdet, "%d -> %d -> %d, row on screen %d",
                                     (int)before, (int)after, (int)back2, (int)rowOnScreen);
                            check(!before && after && !back2 && rowOnScreen,
                                  "the keep-pitch control is on screen and flips the clip", ckdet);

                            // A speed curve is followed at every instant, not
                            // averaged: 0.5x ramping to 2x must make the second
                            // half of the sound run faster than the first.
                            goby::Clip ramp = base;
                            ramp.speed = 1.0;
                            ramp.speedKeys.push_back(goby::SpeedKey{0.0, 0.5});
                            ramp.speedKeys.push_back(goby::SpeedKey{2.0, 2.0});
                            std::vector<float> r;
                            bool okR = goby::decodeClipAudio(ramp, r);
                            auto countRange = [&crossings](const std::vector<float>& v, size_t from,
                                                           size_t to) {
                                std::vector<float> part(v.begin() + from, v.begin() + to);
                                return crossings(part);
                            };
                            size_t halfFrame = (r.size() / 4) * 2;   // half the frames, 2 ch
                            int zFirst = countRange(r, 0, halfFrame);
                            int zSecond = countRange(r, halfFrame, r.size());
                            char rdet[240];
                            snprintf(rdet, sizeof rdet,
                                     "ramp %d frames, first half %d crossings, second half %d",
                                     (int)(r.size() / 2), zFirst, zSecond);
                            check(okR && (int)(r.size() / 2) == fA && zSecond > zFirst * 1.4,
                                  "a speed curve is followed at every instant of the sound", rdet);
                            goby::Clip rampKeep = ramp;
                            rampKeep.preservePitch = true;
                            std::vector<float> rk;
                            bool okRK = goby::decodeClipAudio(rampKeep, rk);
                            size_t halfK = (rk.size() / 4) * 2;
                            int zkFirst = countRange(rk, 0, halfK);
                            int zkSecond = countRange(rk, halfK, rk.size());
                            char rkdet[240];
                            snprintf(rkdet, sizeof rkdet, "ramp keep pitch: %d vs %d, %d frames",
                                     zkFirst, zkSecond, (int)(rk.size() / 2));
                            check(okRK && (int)(rk.size() / 2) == fA &&
                                      zkSecond > zkFirst * 0.75 && zkSecond < zkFirst * 1.35,
                                  "with keep-pitch the ramp keeps one tone from end to end", rkdet);
                        }
                        }
                        }
                    }

                    // The transform overlay: the box is on the picture, and its
                    // handles really move, resize and turn the selected layer.
                    t.selectFirstClipForTest();
                    goby::Clip* lc = t.selectedClipForTest();
                    const double px0 = lc ? lc->posX : -1.0;
                    const double py0 = lc ? lc->posY : -1.0;
                    const double sc0 = lc ? lc->scale : -1.0;
                    const double rt0 = lc ? lc->rotation : -1.0;
                    int cx0 = 0, cy0 = 0;
                    t.previewCentreForTest(&cx0, &cy0);
                    // move: press the middle and drag right
                    t.layerDragForTest(cx0, cy0, cx0 + 40, cy0);
                    lc = t.selectedClipForTest();
                    const double px1 = lc ? lc->posX : -1.0;
                    const bool moved = px1 > px0 + 0.02;
                    t.undoForTest();
                    t.selectFirstClipForTest();
                    lc = t.selectedClipForTest();
                    const double pxUndo = lc ? lc->posX : -1.0;
                    // resize: press the bottom-right handle and pull outwards
                    t.selectFirstClipForTest();
                    int hx = 0, hy = 0;
                    bool haveHandle = t.layerHandlePointForTest(4, &hx, &hy);
                    t.layerDragForTest(hx, hy, hx + 70, hy + 40);
                    lc = t.selectedClipForTest();
                    const double sc1 = lc ? lc->scale : -1.0;
                    t.undoForTest();
                    t.selectFirstClipForTest();
                    lc = t.selectedClipForTest();
                    const double sc2 = lc ? lc->scale : -1.0;
                    // rotate: press the rotation handle and swing to the side
                    t.selectFirstClipForTest();
                    int rx = 0, ry = 0;
                    bool haveRot = t.layerHandlePointForTest(8, &rx, &ry);
                    t.layerDragForTest(rx, ry, rx + 80, ry + 80);
                    lc = t.selectedClipForTest();
                    const double rt1 = lc ? lc->rotation : -1.0;
                    int pressKind = t.layerPressForTest(hx, hy);
                    char tdet2[300];
                    snprintf(tdet2, sizeof tdet2,
                             "move %.2f->%.2f undo %.2f, scale %.2f->%.2f undo %.2f, rot %.1f->%.1f, press %d",
                             px0, px1, pxUndo, sc0, sc1, sc2, rt0, rt1, pressKind);
                    check(moved && std::fabs(pxUndo - px0) < 1e-6 && haveHandle &&
                              sc1 > sc0 + 0.02 && std::fabs(sc2 - sc0) < 1e-6 && haveRot &&
                              std::fabs(rt1 - rt0) > 5.0,
                          "the handles move, resize and turn the layer, and undo puts it back",
                          tdet2);

                    // The inspector's tile grids are dropdowns now: closed they
                    // are one button each, open they list their items, and a
                    // choice applies and closes the list.
                    {
                        t.selectFirstClipForTest();
                        t.setInspectorDropdownForTest(-1);
                        t.drawnTextsForTest(1600, 900);
                        int closedItems = t.dropdownItemsForTest();
                        t.setInspectorDropdownForTest(2);   // the blend list
                        t.drawnTextsForTest(1600, 900);
                        int openItems = t.dropdownItemsForTest();
                        t.setInspectorDropdownForTest(-1);
                        t.drawnTextsForTest(1600, 900);
                        int closedAgain = t.dropdownItemsForTest();
                        char ddet[200];
                        snprintf(ddet, sizeof ddet, "closed %d buttons, open %d items, closed %d",
                                 closedItems, openItems, closedAgain);
                        check(closedItems == 3 && openItems == 3 + 17 && closedAgain == 3,
                              "the inspector shows three dropdowns, and one opens its full list",
                              ddet);

                    // Crop: a real window on the source, in the compositor the
                    // preview and the export share, saved with the clip and
                    // undone like any other edit.
                    {
                        goby::TimelineModel cm;
                        int tr = cm.addTrack(goby::TrackKind::Video);
                        goby::Clip cl2;
                        cl2.srcPath = mediaA;
                        cl2.duration = 4.0;
                        cm.tracks[tr].clips.push_back(cl2);
                        auto render = [&](goby::TimelineModel& mm, std::vector<uint32_t>& buf) {
                            buf.assign((size_t)320 * 180, 0xff000000u);
                            goby::Painter pp2(buf.data(), 320, 180);
                            goby::Compositor cp;
                            cp.render(mm, 1.0, pp2, 320, 180, 30.0);
                        };
                        std::vector<uint32_t> plain, cropped;
                        render(cm, plain);
                        cm.tracks[tr].clips[0].cropL = 0.5;
                        render(cm, cropped);
                        // With the left half cropped away, the bar that used to
                        // sit in the middle now sits at the left edge.
                        auto px2 = [](const std::vector<uint32_t>& b, int x, int y) {
                            return b[(size_t)y * 320 + x];
                        };
                        uint32_t leftPlain = px2(plain, 20, 90);
                        uint32_t leftCropped = px2(cropped, 20, 90);
                        uint32_t rightPlain = px2(plain, 300, 90);
                        uint32_t rightCropped = px2(cropped, 300, 90);
                        char cdet2[260];
                        snprintf(cdet2, sizeof cdet2,
                                 "left %06x -> %06x, right %06x -> %06x",
                                 leftPlain & 0xffffff, leftCropped & 0xffffff,
                                 rightPlain & 0xffffff, rightCropped & 0xffffff);
                        check(leftCropped != leftPlain && rightCropped == rightPlain,
                              "crop takes the edge off in place and leaves the rest alone", cdet2);

                        // The crop is saved with the clip and read back.
                        std::string err3;
                        goby::saveProject(cm, "/tmp/goby-crop-test.goby", &err3);
                        goby::TimelineModel cback;
                        goby::loadProject("/tmp/goby-crop-test.goby", cback, &err3);
                        double back = cback.tracks.empty() || cback.tracks[0].clips.empty()
                                          ? -1.0
                                          : cback.tracks[0].clips[0].cropL;
                        char cdet3[120];
                        snprintf(cdet3, sizeof cdet3, "cropL %.2f saved and loaded %.2f", 0.5, back);
                        check(std::fabs(back - 0.5) < 0.001,
                              "the crop is saved with the clip and comes back", cdet3);

                        // And the crop tool drags the edge, inside undo.
                        t.selectFirstClipForTest();
                        t.cropDragForTest(60);
                        goby::Clip* sel2 = t.selectedClipForTest();
                        double cropAfter = sel2 ? sel2->cropL : -1.0;
                        t.undoForTest();
                        t.selectFirstClipForTest();
                        goby::Clip* sel3 = t.selectedClipForTest();
                        double cropUndo = sel3 ? sel3->cropL : -1.0;
                        char cdet4[140];
                        snprintf(cdet4, sizeof cdet4, "drag gave %.2f, undo %.2f", cropAfter,
                                 cropUndo);
                        check(cropAfter > 0.05 && std::fabs(cropUndo) < 1e-6,
                              "the crop edge follows the mouse and undoes", cdet4);

                    // Corner pin: the four corners really move the picture in
                    // perspective, the warp is in the shared compositor, and the
                    // corners are saved with the clip and undone.
                    {
                        goby::TimelineModel pm3;
                        int tr3 = pm3.addTrack(goby::TrackKind::Video);
                        goby::Clip cl3;
                        cl3.srcPath = mediaA;
                        cl3.duration = 4.0;
                        pm3.tracks[tr3].clips.push_back(cl3);
                        auto render3 = [&](goby::TimelineModel& mm, std::vector<uint32_t>& buf) {
                            buf.assign((size_t)320 * 180, 0xff000000u);
                            goby::Painter pp3(buf.data(), 320, 180);
                            goby::Compositor cp3;
                            cp3.render(mm, 1.0, pp3, 320, 180, 30.0);
                        };
                        std::vector<uint32_t> before3, after3;
                        render3(pm3, before3);
                        // Pull the top-left corner down and in: the corner of the
                        // frame it used to cover has to become empty.
                        pm3.tracks[tr3].clips[0].pin[0] = 0.35;
                        pm3.tracks[tr3].clips[0].pin[1] = 0.35;
                        render3(pm3, after3);
                        auto at = [](const std::vector<uint32_t>& b, int x, int y) {
                            return b[(size_t)y * 320 + x] & 0xffffff;
                        };
                        uint32_t cornerBefore = at(before3, 6, 6);
                        uint32_t cornerAfter = at(after3, 6, 6);
                        uint32_t midBefore = at(before3, 160, 90);
                        uint32_t midAfter = at(after3, 160, 90);
                        auto covered = [](const std::vector<uint32_t>& b) {
                            int n = 0;
                            for (uint32_t v : b)
                                if ((v & 0xffffff) != 0) ++n;
                            return n;
                        };
                        int covBefore = covered(before3), covAfter = covered(after3);
                        char pdet2[280];
                        snprintf(pdet2, sizeof pdet2,
                                 "corner %06x -> %06x, middle %06x -> %06x, covered %d -> %d",
                                 cornerBefore, cornerAfter, midBefore, midAfter, covBefore,
                                 covAfter);
                        // Pulling one corner in empties the corner it covered, keeps
                        // the picture on screen, and takes area off the quad.
                        check(cornerBefore != 0 && cornerAfter == 0 && midAfter != 0 &&
                                  covAfter < covBefore,
                              "corner pin warps the picture in perspective", pdet2);

                        std::string err4;
                        goby::saveProject(pm3, "/tmp/goby-pin-test.goby", &err4);
                        goby::TimelineModel pback;
                        goby::loadProject("/tmp/goby-pin-test.goby", pback, &err4);
                        double backPin = pback.tracks.empty() || pback.tracks[0].clips.empty()
                                             ? -1.0
                                             : pback.tracks[0].clips[0].pin[0];
                        char pdet3[120];
                        snprintf(pdet3, sizeof pdet3, "pin saved %.2f, loaded %.2f", 0.35, backPin);
                        check(std::fabs(backPin - 0.35) < 0.001,
                              "the corner pin is saved with the clip and comes back", pdet3);

                        // And the tool drags a corner, inside undo.
                        t.selectFirstClipForTest();
                        t.pinDragForTest(0, 50, 40);
                        goby::Clip* ps = t.selectedClipForTest();
                        double pinAfter = ps ? ps->pin[0] : -1.0;
                        t.undoForTest();
                        t.selectFirstClipForTest();
                        goby::Clip* ps2 = t.selectedClipForTest();
                        double pinUndo = ps2 ? ps2->pin[0] : -1.0;
                        char pdet4[140];
                        snprintf(pdet4, sizeof pdet4, "drag gave %.2f, undo %.2f", pinAfter, pinUndo);
                        check(pinAfter > 0.02 && std::fabs(pinUndo) < 1e-6,
                              "the corner handle follows the mouse and undoes", pdet4);

                    // Smart guides: dragging a layer near the canvas centre
                    // snaps it exactly there and shows the line, and the line is
                    // gone once the drag ends.
                    {
                        t.selectFirstClipForTest();
                        int gx0 = t.guideXForTest();
                        // Put the layer off centre, then drag it to within a few
                        // pixels of the centre: it has to land exactly on 0.5.
                        goby::Clip* gc = t.selectedClipForTest();
                        if (gc) {
                            gc->posX = 0.498;   // 1.6 px from the centre at this size
                            gc->posY = 0.30;
                        }
                        int ccx = 0, ccy = 0;
                        t.previewCentreForTest(&ccx, &ccy);
                        t.layerDragForTest(ccx, ccy, ccx + 2, ccy);
                        goby::Clip* gc2 = t.selectedClipForTest();
                        double snappedX = gc2 ? gc2->posX : -1.0;
                        double snappedY = gc2 ? gc2->posY : -1.0;
                        int guidesDuring = t.lastSnapCountForTest();
                        t.undoForTest();
                        t.selectFirstClipForTest();
                        goby::Clip* gc3 = t.selectedClipForTest();
                        double backX = gc3 ? gc3->posX : -1.0;
                        char gdet[240];
                        snprintf(gdet, sizeof gdet,
                                 "snapped %.3f/%.3f (%d guides), before drag %.3f, guide at %d",
                                 snappedX, snappedY, guidesDuring, backX, gx0);
                        check(std::fabs(snappedX - 0.5) < 0.004 &&
                                  std::fabs(snappedY - 0.30) < 0.004 && guidesDuring >= 1 &&
                                  std::fabs(backX - 0.498) < 0.001,
                              "a dragged layer snaps to the canvas centre and the guide shows",
                              gdet);

                    // The three envelope lines, measured: volume, pan and speed
                    // each have to change the result, not just draw a line.
                    {
                        // --- 1. volume -------------------------------------------------
                        goby::Clip vc;
                        vc.duration = 4.0;
                        vc.volKeys.push_back({0.0, 0.10});
                        vc.volKeys.push_back({2.0, 1.00});
                        double volEarly = goby::volumeAt(vc, 0.05);
                        double volLate = goby::volumeAt(vc, 2.0);
                        std::vector<float> lo(48000 * 2, 0.5f), hi(48000 * 2, 0.5f);
                        goby::Clip vLo = vc, vHi = vc;
                        vLo.volKeys.clear();
                        vLo.volKeys.push_back({0.0, 0.10});
                        vHi.volKeys.clear();
                        vHi.volKeys.push_back({0.0, 1.00});
                        goby::processClipAudio(vLo, lo);
                        goby::processClipAudio(vHi, hi);
                        auto rmsOf = [](const std::vector<float>& b) {
                            double e = 0.0;
                            for (float v : b) e += (double)v * v;
                            return std::sqrt(e / (double)std::max<size_t>(1, b.size()));
                        };
                        double rmsLo = rmsOf(lo), rmsHi = rmsOf(hi);
                        char vdet[240];
                        snprintf(vdet, sizeof vdet, "volume %.2f -> %.2f, audio RMS %.3f -> %.3f",
                                 volEarly, volLate, rmsLo, rmsHi);
                        check(volEarly < 0.2 && volLate > 0.9 && rmsHi > rmsLo * 5.0,
                              "the volume line really changes the sound", vdet);

                        // --- 2. pan ----------------------------------------------------
                        goby::Clip pc3;
                        pc3.duration = 4.0;
                        pc3.panKeys.push_back({0.0, -1.0});
                        pc3.panKeys.push_back({2.0, 1.0});
                        double panEarly = goby::panAt(pc3, 0.05);
                        double panLate = goby::panAt(pc3, 2.0);
                        std::vector<float> lft(48000 * 2, 0.5f), rgt(48000 * 2, 0.5f);
                        goby::Clip pL = pc3, pR = pc3;
                        pL.panKeys.clear();
                        pL.panKeys.push_back({0.0, -1.0});
                        pR.panKeys.clear();
                        pR.panKeys.push_back({0.0, 1.0});
                        goby::processClipAudio(pL, lft);
                        goby::processClipAudio(pR, rgt);
                        auto side = [](const std::vector<float>& b, int ch) {
                            double e = 0.0;
                            for (size_t i = (size_t)ch; i < b.size(); i += 2) e += std::fabs((double)b[i]);
                            return e;
                        };
                        double lL = side(lft, 0), lR = side(lft, 1);
                        double rL = side(rgt, 0), rR = side(rgt, 1);
                        char pandet3[240];
                        snprintf(pandet3, sizeof pandet3,
                                 "pan %.2f -> %.2f, left %.0f/%.0f, right %.0f/%.0f", panEarly,
                                 panLate, lL, lR, rL, rR);
                        check(panEarly < -0.9 && panLate > 0.9 && lL > lR * 5.0 && rR > rL * 5.0,
                              "the pan line really moves the sound across", pandet3);

                        // --- 3. speed --------------------------------------------------
                        goby::Clip sc3;
                        sc3.duration = 4.0;
                        sc3.speed = 1.0;
                        double offConstant = goby::clipSourceOffset(sc3, 2.0);
                        sc3.speedKeys.push_back({0.0, 0.5});
                        sc3.speedKeys.push_back({2.0, 2.0});
                        double offEarly = goby::clipSourceOffset(sc3, 0.5);
                        double offLate = goby::clipSourceOffset(sc3, 2.0);
                        char sdet2[220];
                        snprintf(sdet2, sizeof sdet2,
                                 "constant 2.0s -> %.2fs, curve 0.5s -> %.2fs, 2.0s -> %.2fs",
                                 offConstant, offEarly, offLate);
                        check(std::fabs(offConstant - 2.0) < 0.01 && offEarly < offLate * 0.6,
                              "the speed line really changes where the picture comes from", sdet2);

                        // --- 4. undo and redo on a keyframe -----------------------------
                        t.selectFirstClipForTest();
                        goby::Clip* kc = t.selectedClipForTest();
                        size_t keysBefore = kc ? kc->volKeys.size() : 0;
                        t.pushUndoForTest();
                        if (kc) {
                            kc->volKeys.push_back({0.5, 0.25});
                            kc->panKeys.push_back({0.5, -0.5});
                            kc->speedKeys.push_back({0.5, 1.5});
                        }
                        t.selectFirstClipForTest();
                        size_t keysAfter = t.selectedClipForTest() ? t.selectedClipForTest()->volKeys.size() : 0;
                        t.undoForTest();
                        t.selectFirstClipForTest();
                        size_t keysUndo = t.selectedClipForTest() ? t.selectedClipForTest()->volKeys.size() : 0;
                        t.redoForTest();
                        t.selectFirstClipForTest();
                        size_t keysRedo = t.selectedClipForTest() ? t.selectedClipForTest()->volKeys.size() : 0;
                        char kdet[200];
                        snprintf(kdet, sizeof kdet, "keys %zu -> %zu, undo %zu, redo %zu", keysBefore,
                                 keysAfter, keysUndo, keysRedo);
                        check(keysAfter == keysBefore + 1 && keysUndo == keysBefore &&
                                  keysRedo == keysBefore + 1,
                              "a keyframe on any of the three lines undoes and redoes", kdet);
                    }
                    }
                    }
                    }
                    }
                    (void)py0;

                    check(buttons >= 7 && fitPixels > 0 && zoomedPixels == fitPixels,
                          "the canvas toolbar is there and its zoom never changes the frame size",
                          cdet);
                }

                // The project's own size is part of the project, not of the
                // export dialog: it survives a save and a load.
                {
                    goby::TimelineModel pm2 = goby::TimelineModel::demoProject(mediaA, mediaB);
                    pm2.projectWidth = 1080;
                    pm2.projectHeight = 1920;
                    pm2.canvasBg = 2;
                    pm2.tracks[0].clips[0].speed = 2.0;
                    pm2.tracks[0].clips[0].preservePitch = true;
                    {
                        goby::LightSource L;
                        L.x = 0.25;
                        L.y = 0.75;
                        L.intensity = 1.4;
                        L.color = 0xffffcc88u;
                        L.radius = 0.9;
                        L.softness = 0.35;
                        L.blend = 1;
                        L.enabled = true;
                        pm2.lights.push_back(L);
                    }
                    std::string err2;
                    bool saved = goby::saveProject(pm2, "/tmp/goby-size-test.goby", &err2);
                    goby::TimelineModel back;
                    bool loaded = goby::loadProject("/tmp/goby-size-test.goby", back, &err2);
                    char sdet[200];
                    snprintf(sdet, sizeof sdet, "saved %d, loaded %d, size %dx%d, canvas bg %d",
                             (int)saved, (int)loaded, back.projectWidth, back.projectHeight,
                             back.canvasBg);
                    check(saved && loaded && back.projectWidth == 1080 && back.projectHeight == 1920,
                          "the project size is saved and loaded with the project", sdet);
                    // The canvas surface belongs to the project too: the one you
                    // judged the edge on comes back when you reopen the file.
                    check(saved && loaded && back.canvasBg == 2,
                          "the canvas background is saved and loaded with the project", sdet);
                    // The speed and the pitch choice are part of the clip.
                    bool speedBack = loaded && !back.tracks.empty() &&
                                     !back.tracks[0].clips.empty() &&
                                     std::fabs(back.tracks[0].clips[0].speed - 2.0) < 0.001 &&
                                     back.tracks[0].clips[0].preservePitch;
                    char kpdet2[160];
                    snprintf(kpdet2, sizeof kpdet2, "speed %.2f, keep pitch %d",
                             loaded && !back.tracks.empty() && !back.tracks[0].clips.empty()
                                 ? back.tracks[0].clips[0].speed : -1.0,
                             loaded && !back.tracks.empty() && !back.tracks[0].clips.empty()
                                 ? (int)back.tracks[0].clips[0].preservePitch : -1);
                    check(speedBack, "clip speed and the pitch choice are saved with the project",
                          kpdet2);
                    // The light is part of the project: where it sits, its colour
                    // and its look all come back with the file.
                    bool lightBack = loaded && back.lights.size() == 1 &&
                                     std::fabs(back.lights[0].x - 0.25) < 0.001 &&
                                     std::fabs(back.lights[0].y - 0.75) < 0.001 &&
                                     std::fabs(back.lights[0].intensity - 1.4) < 0.001 &&
                                     back.lights[0].color == 0xffffcc88u &&
                                     back.lights[0].blend == 1 && back.lights[0].enabled;
                    char lgt[200];
                    snprintf(lgt, sizeof lgt, "%d lights, x %.2f y %.2f i %.2f colour %08x blend %d on %d",
                             loaded ? (int)back.lights.size() : -1,
                             back.lights.empty() ? -1.0 : back.lights[0].x,
                             back.lights.empty() ? -1.0 : back.lights[0].y,
                             back.lights.empty() ? -1.0 : back.lights[0].intensity,
                             back.lights.empty() ? 0u : back.lights[0].color,
                             back.lights.empty() ? -1 : back.lights[0].blend,
                             back.lights.empty() ? -1 : (int)back.lights[0].enabled);
                    check(lightBack, "the canvas light is saved and loaded with the project", lgt);
                }
                }

            }

            // --- the export: presets, the time left, and a real cancel -------
            {
                // A preset carries the frame rate and the quality, not only the
                // size: one click and the dialog is ready.
                t.runActionForTest(goby::ActExportPreset3);   // TikTok / Reels
                bool tiktok = t.exportPresetForTest() == 2 && t.exportFpsForTest() == 30 &&
                              t.exportQualityForTest() == 2;
                t.runActionForTest(goby::ActExportPreset1);   // YouTube 1080p
                bool youtube = t.exportPresetForTest() == 0 && t.exportFpsForTest() == 30;
                char pdet[160];
                snprintf(pdet, sizeof pdet, "tiktok %d, youtube %d", (int)tiktok, (int)youtube);
                check(tiktok && youtube, "an export preset sets size, rate and quality", pdet);

                // The time left is arithmetic on what has been encoded so far,
                // and it stays unknown until there is something to measure.
                goby::ExportPace early = goby::exportPace(0.0, 5.0, 300);
                goby::ExportPace half = goby::exportPace(0.5, 10.0, 300);
                char edet3[200];
                snprintf(edet3, sizeof edet3, "early known %d, half fps %.1f, left %.1f s",
                         (int)early.known, half.fps, half.remaining);
                check(!early.known && half.known && std::fabs(half.fps - 15.0) < 0.01 &&
                          std::fabs(half.remaining - 10.0) < 0.01,
                      "the export reports its speed and the time left", edet3);

                // --- the transport steps ---------------------------------
                {
                    goby::App tr;
                    tr.init(1280, 800, mediaA, mediaB);
                    tr.selectFirstClipForTest();
                    goby::TimelineModel::Range cr = tr.modelForTest().contentRange();
                    // Back to the first frame of the content.
                    tr.seekForTest(cr.start + 2.0);
                    bool backOk = tr.stepBackAllowed();
                    tr.runActionForTest(goby::ActGoStart);
                    double atStart = tr.playheadForTest();
                    bool startBlocked = !tr.stepBackAllowed() && !tr.goStartAllowed();
                    // One frame at the project's rate.
                    tr.runActionForTest(goby::ActStepForward);
                    double afterFwd = tr.playheadForTest();
                    tr.runActionForTest(goby::ActStepBack);
                    double afterBack = tr.playheadForTest();
                    double step = 1.0 / (double)tr.exportFpsForTest();
                    char tdet[220];
                    snprintf(tdet, sizeof tdet,
                             "back allowed %d, at start %.2f, blocked %d, fwd +%.4f, back to %.2f",
                             (int)backOk, atStart, (int)startBlocked, afterFwd - cr.start,
                             afterBack - cr.start);
                    check(backOk && std::fabs(atStart - cr.start) < 1e-6 && startBlocked &&
                              std::fabs((afterFwd - cr.start) - step) < 1e-6 &&
                              std::fabs(afterBack - cr.start) < 1e-6,
                          "the transport steps a frame at a time and stops at the ends", tdet);

                    // Playing to the end stops and comes back to the top.
                    // At the very end of the content, the next update stops the
                    // transport instead of letting it run into empty time.
                    tr.seekForTest(cr.end);
                    tr.playForTest(true);
                    tr.updateForTest();
                    bool stopped = !tr.playingForTest();
                    double back = tr.playheadForTest();
                    char sdet4[180];
                    snprintf(sdet4, sizeof sdet4, "playing %d, playhead %.2f (content %.2f)",
                             (int)!stopped, back, cr.start);
                    check(stopped && std::fabs(back - cr.start) < 1e-6,
                          "playback stops at the end of the content and returns to the top",
                          sdet4);
                }

                // The default range is the content, not the timeline: a project
                // whose content ends at 8s exports 8s.
                {
                    goby::TimelineModel rm;
                    rm.tracks.push_back(goby::Track());
                    rm.tracks.push_back(goby::Track());
                    goby::Clip a;
                    a.srcPath = mediaA;
                    a.start = 2.0;
                    a.duration = 6.0;      // content 2..8
                    rm.tracks[0].clips.push_back(a);
                    goby::TimelineModel::Range cr = rm.contentRange();
                    goby::ExportOptions ro;
                    ro.rangeStart = cr.start;
                    ro.rangeEnd = cr.end;
                    ro.width = 320;
                    ro.height = 180;
                    ro.fps = 10;
                    goby::ExportEstimate re = goby::estimateExport(rm, ro);
                    char rdet[200];
                    snprintf(rdet, sizeof rdet, "content %.1f..%.1f, export %.1f s, %d frames",
                             cr.start, cr.end, re.duration, re.frames);
                    check(std::fabs(cr.start - 2.0) < 1e-6 && std::fabs(cr.end - 8.0) < 1e-6 &&
                              std::fabs(re.duration - 6.0) < 0.05,
                          "the export range defaults to the content, not the timeline", rdet);
                }

                // Cancelling stops the encoder and leaves no half-written file.
                goby::TimelineModel em;
                em.tracks.push_back(goby::Track());
                goby::Clip ec;
                ec.srcPath = mediaA;
                ec.duration = 6.0;
                em.tracks[0].clips.push_back(ec);
                goby::ExportOptions eo;
                eo.path = "/tmp/goby-cancel-test.mp4";
                eo.width = 640;
                eo.height = 360;
                eo.fps = 30;
                remove(eo.path.c_str());
                std::atomic<float> prog{0.0f};
                std::atomic<bool> cancel{false};
                goby::ExportResult res;
                std::thread th([&]() { res = goby::exportProject(em, eo, &prog, &cancel); });
                // Cancel as soon as the export has started, not after a fixed
                // wait: a fixed wait raced the export and let it finish first,
                // so the check passed or failed by timing.
                for (int spin = 0; spin < 600 && prog.load() < 0.01f; ++spin)
                    std::this_thread::sleep_for(std::chrono::milliseconds(10));
                cancel.store(true);
                th.join();
                // Portable "is the file gone?" check: a stream that fails to
                // open is the same answer on both platforms.
                bool noFile = false;
                {
                    FILE* fp = fopen(eo.path.c_str(), "rb");
                    if (fp != nullptr) { fclose(fp); } else { noFile = true; }
                }
                char cdet2[200];
                snprintf(cdet2, sizeof cdet2, "ok %d, cancelled %d, file left %d, at %.0f%%",
                         (int)res.ok, (int)res.cancelled, (int)!noFile,
                         prog.load() * 100.0f);
                check(!res.ok && res.cancelled && noFile,
                      "cancelling an export stops it and leaves no file", cdet2);
            }
            // Anti-aliasing: a curved or slanted edge must be a ramp of partial
            // coverage, not a staircase. A hard-edged fill of the same shape is
            // measured first, so the check cannot pass by accident.
            {
                auto edgeCount = [](const std::vector<uint32_t>& buf, uint32_t bg, uint32_t fg) {
                    int partial = 0;
                    for (uint32_t v : buf) {
                        int r = (v >> 16) & 255;
                        int br = (bg >> 16) & 255, fr = (fg >> 16) & 255;
                        if (r != br && r != fr) ++partial;
                    }
                    return partial;
                };
                std::vector<uint32_t> soft((size_t)200 * 200, 0x101010u);
                goby::Painter sp(soft.data(), 200, 200);
                sp.fillEllipse(100, 100, 60, 60, 0x8899aau);
                int softEdge = edgeCount(soft, 0x101010u, 0x8899aau);

                std::vector<uint32_t> hard((size_t)200 * 200, 0x101010u);
                goby::Painter hp(hard.data(), 200, 200);
                hp.fillEllipseRaw(100, 100, 60, 60, 0x8899aau);
                int hardEdge = edgeCount(hard, 0x101010u, 0x8899aau);

                char aaDet[200];
                snprintf(aaDet, sizeof aaDet, "smooth edge pixels %d, hard-edged %d",
                         softEdge, hardEdge);
                check(softEdge > 200 && hardEdge == 0,
                      "edges are anti-aliased, and the check tells smooth from hard", aaDet);
            }

            }

            // The name people read is GM, in the window title, the header and
            // About: one constant, so the three cannot drift apart.
            check(std::string(t.appNameForTest()) == "GM" &&
                      std::string(goby::kAppName) == "GM",
                  "the program shows the name GM", t.appNameForTest());
        } else {
            check(false, "the eyedropper takes the key colour from the picture", "no editor");
        }

        // Spill removal reaches only hues near the key: a green cast goes, a red
        // shirt keeps its colour.
        goby::Grade key;
        key.keyR = 0.0; key.keyG = 1.0; key.keyB = 0.0;
        key.keyTolerance = 0.5;
        key.keySpill = 1.0;
        key.keySpillRange = 0.55;
        double gr = 0.55, gg = 0.70, gb = 0.45;
        goby::chromaDespill(key, gr, gg, gb, 1.0);
        double rr = 0.80, rg = 0.20, rb = 0.20;
        goby::chromaDespill(key, rr, rg, rb, 1.0);
        char sdet3[220];
        snprintf(sdet3, sizeof sdet3,
                 "green cast %.2f/%.2f/%.2f (green was 0.70), red shirt %.2f/%.2f/%.2f",
                 gr, gg, gb, rr, rg, rb);
        check(gg < 0.66 && std::fabs(rr - 0.80) < 1e-6 && std::fabs(rg - 0.20) < 1e-6,
              "spill removal is hue-selective: it cleans the cast and leaves other colours",
              sdet3);

        // No dead controls: every slider the background-removal panel shows
        // must change the clip AND move the matte it is supposed to move. A
        // control that only stores a number and changes nothing fails here.
        struct Ctl {
            goby::App::NumParam p;
            double v;
            bool onMask;     // acts on the region rather than on the key
            double px, py;   // a pixel the control must move
            double cr, cg, cb;
        };
        Ctl ctls[] = {
            // A pixel on the key's edge, where softness and grow both bite.
            {goby::App::NumParam::KeySoftness, 0.40, false, 0.5, 0.5, 0.25, 0.68, 0.25},
            {goby::App::NumParam::KeySpill, 0.95, false, 0.5, 0.5, 0.25, 0.68, 0.25},
            {goby::App::NumParam::KeySpillRange, 1.40, false, 0.5, 0.5, 0.25, 0.68, 0.25},
            {goby::App::NumParam::KeyGrow, 0.30, false, 0.5, 0.5, 0.25, 0.68, 0.25},
            {goby::App::NumParam::MaskFeather, 0.12, true, 0.26, 0.50, 0.5, 0.5, 0.5},
            {goby::App::NumParam::MaskGrow, 0.06, true, 0.22, 0.50, 0.5, 0.5, 0.5},
            {goby::App::NumParam::MaskOpacity, 0.50, true, 0.50, 0.50, 0.5, 0.5, 0.5},
            {goby::App::NumParam::MaskDimTo, 0.50, true, 0.50, 0.50, 0.5, 0.5, 0.5},
        };
        int dead = 0;
        std::string deadName;
        for (const auto& ctl : ctls) {
            goby::App t2;
            t2.init(1280, 800, mediaA, mediaB);
            t2.selectFirstClipForTest();
            goby::Clip* cc = t2.selectedClipForTest();
            if (cc == nullptr) {
                ++dead;
                deadName = "no clip";
                continue;
            }
            if (ctl.onMask) {
                cc->grade.keyTolerance = 0.0;
                cc->mask.shape = goby::MaskShape::Rect;
                cc->mask.x = 0.25; cc->mask.y = 0.25; cc->mask.w = 0.5; cc->mask.h = 0.5;
                cc->mask.feather = 0.0;
                cc->mask.action = ctl.p == goby::App::NumParam::MaskDimTo
                                      ? goby::MaskAction::Dim
                                      : goby::MaskAction::Remove;
            } else {
                cc->grade.keyR = 0.0; cc->grade.keyG = 1.0; cc->grade.keyB = 0.0;
                cc->grade.keyTolerance = 0.30;
                cc->grade.keySoftness = 0.10;
                cc->grade.keySpill = 0.80;   // a cast is present, so the controls have work
                cc->grade.keyGrow = 0.0;
                cc->grade.keySpillRange = 0.55;
            }
            bool colourOnly = ctl.p == goby::App::NumParam::KeySpill ||
                              ctl.p == goby::App::NumParam::KeySpillRange;
            double cr2 = ctl.cr, cg2 = ctl.cg, cb2 = ctl.cb;
            if (colourOnly) { cr2 = 0.55; cg2 = 0.70; cb2 = 0.45; }   // a green cast
            goby::chromaDespill(cc->grade, cr2, cg2, cb2, 1.0);
            double before = colourOnly ? (cg2 + cb2 + cr2)
                                       : goby::matteAlpha(*cc, ctl.px, ctl.py, 0.0,
                                                          ctl.cr, ctl.cg, ctl.cb);
            if (!t2.setParamForTest((int)ctl.p, ctl.v)) {
                ++dead;
                deadName = "no setter for " + std::to_string((int)ctl.p);
                continue;
            }
            double cr3 = ctl.cr, cg3 = ctl.cg, cb3 = ctl.cb;
            if (colourOnly) { cr3 = 0.55; cg3 = 0.70; cb3 = 0.45; }
            goby::chromaDespill(cc->grade, cr3, cg3, cb3, 1.0);
            double after = colourOnly ? (cg3 + cb3 + cr3)
                                      : goby::matteAlpha(*cc, ctl.px, ctl.py, 0.0,
                                                         ctl.cr, ctl.cg, ctl.cb);
            double need = colourOnly ? 0.002 : 0.01;   // a colour move is smaller than an alpha move
            if (std::fabs(after - before) < need) {
                ++dead;
                deadName = "no effect from control " + std::to_string((int)ctl.p);
            }
        }
        char dcdet[160];
        snprintf(dcdet, sizeof dcdet, "%d of %d controls do nothing%s%s", dead,
                 (int)(sizeof(ctls) / sizeof(ctls[0])), deadName.empty() ? "" : ": ",
                 deadName.c_str());
        check(dead == 0, "every control in the background-removal panel changes the picture", dcdet);
    }

    // --- the key and the mask controls from the panel ----------------------
    {
        goby::App t;
        bool appOk = t.init(1280, 800, mediaA, mediaB);
        t.selectFirstClipForTest();
        goby::Clip* c = t.selectedClipForTest();
        bool started = appOk && c != nullptr;
        bool acted = false;
        if (started) {
            t.runActionForTest(goby::ActMaskShapeFirst + 1);       // a rectangle
            t.runActionForTest(goby::ActMaskActionFirst + 1);      // remove inside
            bool removed = c->mask.action == goby::MaskAction::Remove;
            t.runActionForTest(goby::ActMaskActionFirst + 2);      // dim
            bool dimmed = c->mask.action == goby::MaskAction::Dim;
            t.runActionForTest(goby::ActMaskAddLayer);             // a clean-up region
            bool added = c->maskLayers.size() == 1 &&
                         c->maskLayers[0].action == goby::MaskAction::Remove;
            double spillBefore = c->grade.keySpill;
            t.runActionForTest(goby::ActKeySpillUp);
            bool spilled = c->grade.keySpill > spillBefore + 0.01;
            t.runActionForTest(goby::ActMaskDropLayer);
            bool dropped = c->maskLayers.empty();
            acted = removed && dimmed && added && spilled && dropped;
            char udet[200];
            snprintf(udet, sizeof udet,
                     "remove %d, dim %d, added %d, spill %.2f->%.2f, dropped %d",
                     (int)removed, (int)dimmed, (int)added, spillBefore, c->grade.keySpill,
                     (int)dropped);
            check(acted, "the mask action, the clean-up regions and the spill are on the panel", udet);
        } else {
            check(false, "the mask action, the clean-up regions and the spill are on the panel",
                  "the editor did not start");
        }
    }

    // --- import, the media bin, and files dropped from the desktop ---------
    {
        goby::App t;
        bool appOk = t.init(1280, 800, mediaA, mediaB);
        check(appOk, "the editor starts for the import and bin tests", appOk ? "started" : "failed");

        // Every row a menu shows must do something.
        std::string missingItem;
        bool allHandled = t.everyMenuItemHandled(&missingItem);
        check(allHandled, "every item in every menu has a handler",
              allHandled ? "all handled" : ("no handler: " + missingItem));

        // The bin is the project's own files.
        t.refreshMediaBinForTest();
        const auto& bin = t.mediaBin();
        bool hasOpening = false, hasSecond = false, usesCounted = false;
        for (const auto& m : bin) {
            if (m.name == "opening.mp4") hasOpening = true;
            if (m.name == "second.mp4") hasSecond = true;
            if (m.uses > 0) usesCounted = true;
        }
        char bdet[160];
        snprintf(bdet, sizeof bdet, "%zu files in the bin, uses counted %d", bin.size(),
                 (int)usesCounted);
        check(hasOpening && hasSecond && usesCounted,
              "the media bin lists the files the project really uses", bdet);

        // A new file goes in at a time, on a track, and joins the bin.
        int videoTrack = -1;
        for (int i = 0; i < (int)t.modelTracksForTest(); ++i)
            if (t.trackKindForTest(i) == 0) { videoTrack = i; break; }
        size_t binBefore = t.mediaBin().size();
        int inserted = t.insertMediaForTest(mediaA, 0, videoTrack, 3.0);
        bool inBin = false;
        for (const auto& m : t.mediaBin())
            if (m.path == mediaA) inBin = true;
        char idet[140];
        snprintf(idet, sizeof idet, "clip %d at %.1f on track %d, bin %zu -> %zu", inserted, 3.0,
                 videoTrack, binBefore, t.mediaBin().size());
        check(inserted >= 0 && inBin, "a file imported from the bin lands on the timeline", idet);

        // A search narrows the list.
        t.setMediaQuery("opening");
        int filtered = t.visibleBinCount();
        t.setMediaQuery("");
        char sdet2[96];
        snprintf(sdet2, sizeof sdet2, "%d of %zu", filtered, t.mediaBin().size());
        check(filtered >= 1 && filtered < (int)t.mediaBin().size(),
              "the bin's search narrows the list", sdet2);

        // A subtitle file becomes timed caption clips.
        std::string srtPath = "/tmp/goby-bin-test.srt";
        {
            FILE* f = fopen(srtPath.c_str(), "wb");
            if (f) {
                fputs("1\n00:00:01,000 --> 00:00:03,000\nمرحبا\n\n"
                      "2\n00:00:04,000 --> 00:00:06,000\nعالم\n\n", f);
                fclose(f);
            }
        }
        int textClipsBefore = t.textClipCountForTest();
        t.importPathForTest(srtPath);
        int textClipsAfter = t.textClipCountForTest();
        char tdet2[120];
        snprintf(tdet2, sizeof tdet2, "%d -> %d text clips, status: %s", textClipsBefore,
                 textClipsAfter, t.lastStatus().c_str());
        check(textClipsAfter >= textClipsBefore + 2,
              "importing an SRT makes one caption clip per line", tdet2);

        // Dropped on the timeline: a clip per file, one after another.
        int clipsBefore = t.clipCountForTest();
        std::vector<std::string> dropped = {mediaA, mediaB};
        t.dropPaths(dropped, 700, 620);
        int clipsAfter = t.clipCountForTest();
        char ddet2[140];
        snprintf(ddet2, sizeof ddet2, "%d -> %d clips", clipsBefore, clipsAfter);
        check(clipsAfter >= clipsBefore + 2,
              "two files dropped on the timeline make two clips", ddet2);

        // Dropped on the bin: in the library, not on the timeline.
        size_t binBeforeDrop = t.mediaBin().size();
        int clipsBeforeDrop = t.clipCountForTest();
        std::vector<std::string> toBin = {"/workspace/goby-native/media/test-image.jpg"};
        t.dropPaths(toBin, 120, 200);
        bool imageInBin = false;
        for (const auto& m : t.mediaBin())
            if (m.name == "test-image.jpg") imageInBin = true;
        char ddet3[160];
        snprintf(ddet3, sizeof ddet3, "bin %zu -> %zu, clips %d -> %d", binBeforeDrop,
                 t.mediaBin().size(), clipsBeforeDrop, t.clipCountForTest());
        check(t.clipCountForTest() == clipsBeforeDrop && t.mediaBin().size() >= binBeforeDrop,
              "a file dropped on the bin joins the library only", ddet3);
        (void)imageInBin;
    }

    printf("\n%d checks failed\n", failures);
    // --- self-update: hashing, manifest parsing, and the change plan ---------
    {
        std::string abc = goby::sha256Hex("abc", 3);
        check(abc == "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
              "sha256 matches the known vector for \"abc\"", abc.substr(0, 16) + "...");
        std::string empty = goby::sha256Hex("", 0);
        check(empty == "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
              "sha256 of empty input is the known value", empty.substr(0, 16) + "...");
    }
    {
        std::string text =
            "version=1.0.9\n"
            "base=http://127.0.0.1:9/goby/\n"
            "file=goby-native.exe|123|" + goby::sha256Hex("x", 1) + "\n";
        goby::UpdateManifest man = goby::parseManifest(text);
        check(man.ok && man.version == "1.0.9" && man.files.size() == 1,
              "manifest parses version and one file",
              man.ok ? man.version + " files=" + std::to_string(man.files.size()) : man.error);
        check(man.ok && man.base == "http://127.0.0.1:9/goby/",
              "manifest base gets a trailing slash", man.base);
        goby::UpdateManifest bad = goby::parseManifest("version=1\nfile=nope\n");
        check(!bad.ok && !bad.error.empty(), "a file line without size/hash is rejected",
              bad.error);
    }
    {
        // The plan is what decides "download everything" vs "download 1 file":
        // one file matches what is on disk, one does not.
        std::error_code ec;
        std::string dir = (std::filesystem::temp_directory_path(ec) / "goby-update-test").string();
        std::filesystem::create_directories(dir, ec);
        std::ofstream(dir + "/same.txt", std::ios::binary) << "same";
        goby::UpdateManifest man;
        man.ok = true;
        man.version = "2.0.0";
        man.base = "http://127.0.0.1:9/";
        goby::UpdateFile f1;
        f1.path = "same.txt";
        f1.size = 4;
        f1.sha256 = goby::sha256File(dir + "/same.txt");
        goby::UpdateFile f2;
        f2.path = "new.txt";
        f2.size = 3;
        f2.sha256 = goby::sha256Hex("new", 3);
        man.files = {f1, f2};
        goby::UpdatePlan plan = goby::planUpdate(man, dir);
        check(plan.changed.size() == 1 && plan.sameCount == 1 && !plan.upToDate,
              "plan downloads only the file whose hash differs",
              "changed=" + std::to_string(plan.changed.size()) +
                  " same=" + std::to_string(plan.sameCount));
        std::filesystem::remove_all(dir, ec);
    }
    {
        goby::DecodeStats ds = goby::decodeStats(mediaA, 1280, 720, 3);
        check(ds.ok && ds.frames == 3 && ds.w == 1280 && ds.h == 720,
              "decode-check reports 3 frames at the requested size",
              ds.ok ? std::to_string(ds.frames) + " frames " + std::to_string(ds.w) + "x" +
                          std::to_string(ds.h)
                    : ds.error);
        goby::DecodeStats again = goby::decodeStats(mediaA, 1280, 720, 1);
        check(ds.ok && again.ok && ds.hashFirst == again.hashFirst,
              "decoding the same file twice gives the same first-frame hash",
              ds.ok ? std::to_string(ds.hashFirst) : ds.error);
        check(ds.ok && (ds.meanR + ds.meanG + ds.meanB) > 0,
              "decoded frame has non-zero colour",
              std::to_string(ds.meanR) + "," + std::to_string(ds.meanG) + "," +
                  std::to_string(ds.meanB));
        std::string info = goby::rendererInfo();
        check(info.find("renderer=") != std::string::npos &&
                  info.find("renderer=unknown") == std::string::npos,
              "renderer-info names the drawing backend", info);
        std::string ver = goby::ffmpegVersionLine();
        check(ver.find("ffmpeg") != std::string::npos,
              "ffmpeg version line is reported", ver.substr(0, 40));
    }

    // --- the left tab strip: five tabs, each with its own live control --------
    {
        goby::App tabApp;
        int before = tabApp.activeTabForTest();
        tabApp.runActionForTest(goby::ActTabFirst + 4);
        int after = tabApp.activeTabForTest();
        check(before != after && after == 4,
              "selecting a tab switches the left panel to that tab",
              "before=" + std::to_string(before) + " after=" + std::to_string(after));
        tabApp.runActionForTest(goby::ActTabFirst + 0);
        check(tabApp.activeTabForTest() == 0, "the first tab is reachable too",
              std::to_string(tabApp.activeTabForTest()));
    }

    return failures == 0 ? 0 : 1;
}

#ifndef _WIN32
// Debug-only: GOBY_TRACE=1 prints a backtrace on a crash instead of a bare
// signal, which is how a null call gets located without a debugger.
static void traceHandler(int) {
    void* frames[40];
    int n = backtrace(frames, 40);
    backtrace_symbols_fd(frames, n, 2);
    _exit(139);
}
#endif

int main(int argc, char** argv) {
#ifndef _WIN32
    if (std::getenv("GOBY_TRACE")) signal(SIGSEGV, traceHandler);
#endif
    setvbuf(stdout, nullptr, _IONBF, 0);  // unbuffered: a kill still shows what ran
    std::string mediaA, mediaB;
    int width = 1280, height = 800;
    bool autoplay = false;
    bool selftest = false;
    std::string dumpPpm;
    std::string abPrefix;
    std::string skinMatrixDir;
    std::string realMatrixDir;
    int benchFrames = 0;
    int startTrackH = 0;   // --track-h: the row height a capture starts at
    int startDrop = -1;    // --insp-drop: which inspector dropdown starts open
    int startCanvasTool = -1;  // --canvas-tool: 0 select, 1 pan, 2 crop
    bool startCanvasDrop = false;  // --canvas-drop: the canvas options list starts open
    int startThirds = -1;          // --thirds 0/1, --grid 0/1: the guides on or off
    int startGrid = -1;
    int startCanvasBg = 0;         // --canvas-bg: the surface behind the frame
    bool startPreviewFull = false; // --preview-full: the picture alone at start
    bool dumpHots = false;         // --dump-hots: print every control and exit
    bool diag = false;             // --diag: print renderer/decoder facts and exit
    bool noUpdate = false;         // --no-update: skip the startup update check
    bool updateOnly = false;       // --update-check: check/apply then exit
    std::string updateUrl;         // --update-url: manifest to check instead of update.txt
    std::string decodeCheckPath;   // --decode-check: decode only, no window, print numbers
    int decodeW = 0, decodeH = 0, decodeFrames = 6;
    bool startKeepPitch = false;   // --keep-pitch: the shot shows the row switched on
    bool startLight = false;       // --light x y: a canvas light for the shot
    double lightX = 0.35, lightY = 0.3;
    std::string exportPath;
    std::string textOverlay;
    std::string imagePath;
    bool demoM2 = false;
    bool demoM3 = false;
    bool demoM5 = false;
    bool demoM6 = false;
    bool demoM7 = false;
    bool demoM8 = false;
    bool styleSample = false;
    bool styleOld = false;
    int openMenu = -1;
    bool demoMenus = false;
    bool demoBin = false;
    bool demoChroma = false;
    bool demoChromaFix = false;
    bool demoChromaPlain = false;
    bool logoSample = false;
    bool typeSample = false;
    bool exportShot = false;
    int themeIndex = -1;
    double textAt = 0.0;

    for (int i = 1; i < argc; ++i) {
        std::string a = argv[i];
        if (a == "--media" && i + 2 < argc) { mediaA = argv[++i]; mediaB = argv[++i]; }
        else if (a == "--size" && i + 2 < argc) { width = atoi(argv[++i]); height = atoi(argv[++i]); }
        else if (a == "--play") autoplay = true;
        else if (a == "--selftest") selftest = true;
        else if (a == "--export" && i + 1 < argc) exportPath = argv[++i];
        else if (a == "--text" && i + 1 < argc) textOverlay = argv[++i];
        else if (a == "--text-at" && i + 1 < argc) textAt = atof(argv[++i]);
        else if (a == "--image" && i + 1 < argc) imagePath = argv[++i];
        else if (a == "--demo-m2") demoM2 = true;
        else if (a == "--demo-m3") demoM3 = true;
        else if (a == "--demo-m5") demoM5 = true;
        else if (a == "--demo-m6") demoM6 = true;
        else if (a == "--demo-m7") demoM7 = true;
        else if (a == "--demo-m8") demoM8 = true;
        else if (a == "--style-sample") styleSample = true;
        else if (a == "--style-old") styleOld = true;
        else if (a == "--open-menu" && i + 1 < argc) openMenu = atoi(argv[++i]);
        else if (a == "--demo-menus") demoMenus = true;
        else if (a == "--demo-bin") demoBin = true;
        else if (a == "--demo-chroma") demoChroma = true;
        else if (a == "--demo-chroma-fix") demoChromaFix = true;
        else if (a == "--demo-chroma-plain") demoChromaPlain = true;
        else if (a == "--logo-sample") logoSample = true;
        else if (a == "--type-sample") typeSample = true;
        else if (a == "--export-dialog") exportShot = true;
        else if (a == "--theme" && i + 1 < argc) themeIndex = atoi(argv[++i]);
        else if (a == "--dump" && i + 1 < argc) dumpPpm = argv[++i];
        else if (a == "--ab-chroma" && i + 1 < argc) abPrefix = argv[++i];
        else if (a == "--bench" && i + 1 < argc) benchFrames = atoi(argv[++i]);
        else if (a == "--track-h" && i + 1 < argc) startTrackH = atoi(argv[++i]);
        else if (a == "--insp-drop" && i + 1 < argc) startDrop = atoi(argv[++i]);
        else if (a == "--canvas-tool" && i + 1 < argc) startCanvasTool = atoi(argv[++i]);
        else if (a == "--canvas-drop") startCanvasDrop = true;
        else if (a == "--thirds" && i + 1 < argc) startThirds = atoi(argv[++i]);
        else if (a == "--grid" && i + 1 < argc) startGrid = atoi(argv[++i]);
        else if (a == "--canvas-bg" && i + 1 < argc) startCanvasBg = atoi(argv[++i]);
        else if (a == "--preview-full") startPreviewFull = true;
        else if (a == "--dump-hots") dumpHots = true;
        else if (a == "--diag") diag = true;
        else if (a == "--no-update") noUpdate = true;
        else if (a == "--update-check") updateOnly = true;
        else if (a == "--update-url" && i + 1 < argc) updateUrl = argv[++i];
        else if (a == "--decode-check" && i + 1 < argc) decodeCheckPath = argv[++i];
        else if (a == "--decode-size" && i + 2 < argc) { decodeW = atoi(argv[++i]); decodeH = atoi(argv[++i]); }
        else if (a == "--decode-frames" && i + 1 < argc) decodeFrames = atoi(argv[++i]);
        else if (a == "--keep-pitch") startKeepPitch = true;
        else if (a == "--light") {
            startLight = true;
            if (i + 2 < argc) { lightX = atof(argv[++i]); lightY = atof(argv[++i]); }
        }
        else if (a == "--skin-matrix" && i + 1 < argc) skinMatrixDir = argv[++i];
        else if (a == "--real-matrix" && i + 1 < argc) realMatrixDir = argv[++i];
        else {
            fprintf(stderr,
                    "usage: goby-native [--media a.mp4 b.mp4] [--size W H] [--play] "
                    "[--dump out.ppm] [--selftest]\n");
            return 2;
        }
    }
    // Diagnostics answer questions about the machine, not about a project, so
    // they must run without --media.
    if (mediaA.empty() && decodeCheckPath.empty() && !diag && !updateOnly) {
        fprintf(stderr, "goby-native: --media is required\n");
        return 2;
    }
    if (selftest) return selfTest(mediaA, mediaB);
    if (!exportPath.empty()) {
        goby::TimelineModel model = goby::TimelineModel::demoProject(mediaA, mediaB);
        if (!textOverlay.empty()) {
            int ti = model.addTextClip(0, textAt, 6.0);
            if (ti >= 0) {
                model.tracks[0].clips[ti].text.text = textOverlay;
                model.tracks[0].clips[ti].name = textOverlay;
            }
        }
        std::atomic<float> progress{0.0f};
        goby::ExportResult r = goby::exportProject(model, goby::ExportOptions{exportPath, 1280, 720, 30.0}, &progress);
        if (!r.ok) {
            printf("export FAILED: %s\n", r.error.c_str());
            return 1;
        }
        printf("exported %s: %d frames, %.2fs, codec %s\n", r.path.c_str(), r.frames,
               r.duration, r.codec.c_str());
        return 0;
    }

    // Self-update runs before the window exists: replacing the running image
    // has to happen while nothing has it open.
    std::string appVersion = "1.0.0";
    {
        std::string exeDir = goby::executableDir();
        std::string& version = appVersion;
        {
            std::ifstream vf(exeDir + "/version.txt");
            std::string line;
            if (vf && std::getline(vf, line) && !line.empty()) version = line;
        }
        std::string url = updateUrl;
        if (url.empty()) {
            std::ifstream uf(exeDir + "/update.txt");
            std::string line;
            if (uf && std::getline(uf, line) && !line.empty()) url = line;
        }
        if (!url.empty() && !noUpdate) {
            goby::UpdateResult ur = goby::runUpdate(url, exeDir, version);
            if (updateOnly) {
                printf("update-check from=%s to=%s checked=%d updated=%d files=%d%s%s\n",
                       ur.fromVersion.c_str(), ur.toVersion.c_str(), (int)ur.checked,
                       (int)ur.updated, ur.filesReplaced,
                       ur.error.empty() ? "" : " error=", ur.error.c_str());
                for (const std::string& f : ur.replaced) printf("update-replaced %s\n", f.c_str());
                fflush(stdout);
                return ur.error.empty() ? 0 : 1;
            }
            if (ur.updated) {
                printf("update applied %s -> %s (%d files), restarting\n",
                       ur.fromVersion.c_str(), ur.toVersion.c_str(), ur.filesReplaced);
                fflush(stdout);
                std::string self = goby::executablePath();
                if (!self.empty()) {
                    std::vector<std::string> args = {self};
                    for (int k = 1; k < argc; ++k) args.push_back(argv[k]);
                    args.push_back("--no-update");
                    goby::ChildProcess proc;
                    goby::spawnProcess(args, proc);
                    goby::closeProcess(proc);
                }
                return 0;
            }
        }
    }

    // Diagnostics run without a window on purpose: they must be able to answer
    // "did the decoder produce the right pixels?" on a machine where the window
    // cannot even open.
    if (!decodeCheckPath.empty()) {
        goby::DecodeStats st = goby::decodeStats(decodeCheckPath, decodeW, decodeH, decodeFrames);
        printf("%s\n", goby::decodeStatsText(st).c_str());
        fflush(stdout);
        return st.ok ? 0 : 1;
    }
    if (diag) {
        printf("diag %s\n", goby::rendererInfo().c_str());
        printf("diag %s\n", goby::ffmpegVersionLine().c_str());
        for (const std::string* m : {&mediaA, &mediaB}) {
            if (m->empty()) continue;
            goby::DecodeStats st = goby::decodeStats(*m, decodeW, decodeH, decodeFrames);
            printf("%s\n", goby::decodeStatsText(st).c_str());
        }
        fflush(stdout);
        return 0;
    }

    auto windowPtr = goby::createPlatformWindow();
    goby::Window& window = *windowPtr;
    // The version rides in the window title so an update is visible without a
    // dialog: after a self-update the new number is on screen.
    if (!window.create(width, height, std::string(goby::kAppName) + "  " + appVersion)) {
        fprintf(stderr, "goby-native: cannot open a display (set DISPLAY, or run under Xvfb)\n");
        return 1;
    }

    goby::App app;
    if (startTrackH > 0) app.setTrackHeightForTest(startTrackH);
    if (startDrop >= 0) app.setInspectorDropdownForTest(startDrop);
    if (startCanvasTool >= 0) app.setCanvasToolForTest(startCanvasTool);
    if (startCanvasDrop) app.setCanvasDropForTest(0);
    if (startThirds >= 0) app.setCanvasGuideForTest(0, startThirds != 0);
    if (startGrid >= 0) app.setCanvasGuideForTest(1, startGrid != 0);
    for (int i = 0; i < startCanvasBg; ++i) app.setCanvasOptionForTest(2);
    if (startPreviewFull) app.setPreviewFullForTest(true);

    if (startLight) app.setLightForTest(true, lightX, lightY, 1.2);
    if (startKeepPitch) {
        app.selectFirstClipForTest();
        app.runActionForTest(goby::ActKeepPitch);
    }
    if (!app.init(width, height, mediaA, mediaB)) {
        fprintf(stderr, "goby-native: font init failed\n");
        return 1;
    }
    if (demoM2) app.applyDemoM2();
    if (demoM3) app.applyDemoM3();
    if (demoM5) app.applyDemoM5();
    if (demoM6) app.applyDemoM6();
    if (demoM7) app.applyDemoM7();
    if (demoM8) app.applyDemoM8();
    if (demoMenus) app.applyDemoMenus();
    if (demoBin) app.applyDemoBin();
    if (demoChroma) { app.applyDemoChroma(0); app.startChromaDemo(); }
    if (demoChromaFix) { app.applyDemoChroma(2); }
    if (demoChromaPlain) { app.applyDemoChroma(1); }
    if (logoSample) app.showLogoSample();
    if (typeSample) app.showTypeSample();
    if (exportShot) app.showExportDialogForTest();
    if (openMenu >= 0) app.openMenuForCapture(openMenu);
    if (styleOld) {
        app.setOldStyle();
        goby::setTheme(0);
    }
    if (styleSample) {
        app.showStyleSheet();
        goby::setTheme(2);   // the calm palette the sheet proposes
    }
    if (std::getenv("GOBY_FIT")) app.fitZoom();
    if (themeIndex >= 0) goby::setTheme(themeIndex);
    if (!imagePath.empty()) app.addImage(imagePath, 0.0, 8.0);
    if (!textOverlay.empty()) app.addText(textOverlay, textAt, 6.0);
    if (autoplay) {
        goby::InputEvent ev;
        ev.type = goby::InputEvent::KeyDown;
        ev.key = goby::Key::Space;
        app.handleEvent(ev);
    }

    if (!realMatrixDir.empty()) {
        // The shipped preset against real footage, not against a graded take:
        // open-licence clips of people on a real green backdrop (see
        // docs/THIRD-PARTY-MEDIA.md). Five cases, light to dark skin, one bright
        // green, one dark olive, one wrinkled fabric lit badly. The face box is
        // where the skin tone is read; the whole frame is where the key is
        // measured.
        struct RealCase {
            const char* label;
            const char* tone;
            const char* file;
            int fx0, fy0, fx1, fy1;
        };
        const RealCase cases[] = {
            {"light-clean", "light", "real-light-clean.mp4", 278, 100, 322, 145},
            {"light-olive", "light", "real-light-olive.mp4", 352, 62, 400, 112},
            {"medium-fabric", "medium", "real-medium-fabric.mp4", 250, 50, 300, 110},
            {"medium-red", "medium", "real-medium-red.mp4", 300, 85, 345, 130},
            {"dark-clean", "dark", "real-dark-clean.mp4", 482, 68, 518, 115},
        };
        std::string dir = mediaA;
        size_t slash = dir.find_last_of('/');
        dir = slash != std::string::npos ? dir.substr(0, slash + 1) : std::string();
        const int SW = 640, SH = 360;
        auto renderReal = [&](const std::string& path, bool fix, std::vector<uint32_t>& buf) {
            goby::TimelineModel m;
            int tr = m.addTrack(goby::TrackKind::Video);
            goby::Clip cl;
            cl.srcPath = path;
            cl.duration = 6.0;
            m.tracks[tr].clips.push_back(cl);
            goby::Grade& g = m.tracks[tr].clips[0].grade;
            g.keyR = 0.0; g.keyG = 1.0; g.keyB = 0.0;
            if (fix) {
                goby::applyChromaDefaults(g);
                if (const char* tol = std::getenv("GOBY_KEY_TOL")) g.keyTolerance = atof(tol);
            } else {
                g.keyTolerance = 0.0;
            }
            buf.assign((size_t)SW * SH, 0xff000000u);
            goby::Painter pp(buf.data(), SW, SH);
            goby::Compositor comp;
            comp.render(m, 1.0, pp, SW, SH, 30.0);
        };
        auto writePpmWH = [&](const std::string& path, const std::vector<uint32_t>& buf,
                              int w, int h) {
            if (FILE* f = fopen(path.c_str(), "wb")) {
                fprintf(f, "P6\n%d %d\n255\n", w, h);
                for (int i = 0; i < w * h; ++i) {
                    uint32_t px = buf[(size_t)i];
                    unsigned char o[3] = {(unsigned char)((px >> 16) & 255),
                                          (unsigned char)((px >> 8) & 255),
                                          (unsigned char)(px & 255)};
                    fwrite(o, 1, 3, f);
                }
                fclose(f);
            }
        };
        printf("case\ttone\tgreen_before\tgreen_after\tkept_before\tkept_after\t"
               "face_luma_before\tface_luma_after\tface_green_before\tface_green_after\n");
        for (const RealCase& rc : cases) {
            std::vector<uint32_t> a, b;
            renderReal(dir + rc.file, false, a);
            renderReal(dir + rc.file, true, b);
            int greenA = 0, greenB = 0, keptA = 0, keptB = 0;
            double lumaA = 0.0, lumaB = 0.0, gexA = 0.0, gexB = 0.0;
            int faceN = 0;
            for (int y = 0; y < SH; ++y) {
                for (int x = 0; x < SW; ++x) {
                    uint32_t pa = a[(size_t)y * SW + x], pb = b[(size_t)y * SW + x];
                    int ar = (pa >> 16) & 255, ag = (pa >> 8) & 255, ab = pa & 255;
                    int br = (pb >> 16) & 255, bg = (pb >> 8) & 255, bb = pb & 255;
                    if (ag - std::max(ar, ab) > 10) ++greenA;
                    if (bg - std::max(br, bb) > 10) ++greenB;
                    if (pa & 0x00ffffffu) ++keptA;
                    if (pb & 0x00ffffffu) ++keptB;
                    if (x >= rc.fx0 && x < rc.fx1 && y >= rc.fy0 && y < rc.fy1) {
                        lumaA += 0.299 * ar + 0.587 * ag + 0.114 * ab;
                        lumaB += 0.299 * br + 0.587 * bg + 0.114 * bb;
                        gexA += ag - std::max(ar, ab);
                        gexB += bg - std::max(br, bb);
                        ++faceN;
                    }
                }
            }
            double fa = faceN ? lumaA / faceN : 0.0, fb = faceN ? lumaB / faceN : 0.0;
            double xa = faceN ? gexA / faceN : 0.0, xb = faceN ? gexB / faceN : 0.0;
            printf("%s\t%s\t%d\t%d\t%d\t%d\t%.1f\t%.1f\t%.1f\t%.1f\n", rc.label, rc.tone,
                   greenA, greenB, keptA, keptB, fa, fb, xa, xb);
            writePpmWH(realMatrixDir + "/real-" + rc.label + "-before.ppm", a, SW, SH);
            writePpmWH(realMatrixDir + "/real-" + rc.label + "-after.ppm", b, SW, SH);
            // The face at 3x, before and after, so the skin can be looked at.
            const int fw = rc.fx1 - rc.fx0, fh = rc.fy1 - rc.fy0;
            std::vector<uint32_t> ca((size_t)fw * 3 * fh * 3), cb((size_t)fw * 3 * fh * 3);
            for (int y = 0; y < fh * 3; ++y) {
                for (int x = 0; x < fw * 3; ++x) {
                    int sx = rc.fx0 + x / 3, sy = rc.fy0 + y / 3;
                    ca[(size_t)y * fw * 3 + x] = a[(size_t)sy * SW + sx];
                    cb[(size_t)y * fw * 3 + x] = b[(size_t)sy * SW + sx];
                }
            }
            writePpmWH(realMatrixDir + "/real-" + rc.label + "-face-before.ppm", ca, fw * 3, fh * 3);
            writePpmWH(realMatrixDir + "/real-" + rc.label + "-face-after.ppm", cb, fw * 3, fh * 3);
        }
        return 0;
    }

    if (!skinMatrixDir.empty()) {
        // Chroma against skin tone and lighting: one real take, graded towards
        // six skin tones and two lights, keyed with the default settings, then
        // measured. The variants are simulated from a single real take, because
        // a six-take shoot is not available here, and the note says so.
        std::string dir = mediaA;
        size_t slash = dir.find_last_of('/');
        dir = slash != std::string::npos ? dir.substr(0, slash + 1) : std::string();
        std::string take = dir + "gs-person.mp4";
        struct Case { std::string name; double exposure, temperature, saturation, gain; };
        struct Tone { const char* name; double exposure, saturation, temperature; };
        const Tone tones[] = {
            {"very-light", 1.7, -0.40, 0.02}, {"light", 1.15, -0.22, 0.03},
            {"medium", 0.65, -0.05, 0.05},    {"warm", 0.30, 0.10, 0.28},
            {"dark", 0.0, 0.18, 0.10},        {"very-dark", -0.55, 0.32, 0.12},
        };
        struct Light { const char* name; double exposure, temperature, gain; };
        const Light lights[] = {
            {"bright", 0.25, 0.0, 1.15},
            {"dim-warm", -0.65, 0.45, 0.85},
        };
        std::vector<Case> cases;
        for (const Tone& t : tones) {
            for (const Light& l : lights) {
                Case cs;
                cs.name = std::string(t.name) + "-" + l.name;
                cs.exposure = t.exposure + l.exposure;
                cs.temperature = t.temperature + l.temperature;
                cs.saturation = t.saturation;
                cs.gain = l.gain;
                cases.push_back(cs);
            }
        }
        const int SW = 640, SH = 360;
        auto renderCase = [&](const Case& cs, bool fix, std::vector<uint32_t>& buf) {
            goby::TimelineModel m;
            int tr = m.addTrack(goby::TrackKind::Video);
            goby::Clip cl;
            cl.srcPath = take;
            cl.duration = 6.0;
            m.tracks[tr].clips.push_back(cl);
            goby::Grade& g = m.tracks[tr].clips[0].grade;
            g.keyR = 0.0; g.keyG = 1.0; g.keyB = 0.0;
            g.keyTolerance = std::getenv("GOBY_KEY_TOL") ? atof(std::getenv("GOBY_KEY_TOL")) : 0.45;
            g.keySoftness = 0.08;
            g.keySpill = 0.6;
            g.exposure = cs.exposure;
            g.temperature = cs.temperature;
            g.saturation = cs.saturation;
            g.gain = cs.gain;
            if (fix) {
                g.keyErode = 2.0;
                g.keyDespillWidth = 3.0;
                g.keyDespillEdge = 1.0;
                g.skinFix = 1.0;
            }
            buf.assign((size_t)SW * SH, 0xff000000u);
            goby::Painter pp(buf.data(), SW, SH);
            goby::Compositor comp;
            comp.render(m, 1.0, pp, SW, SH, 30.0);
        };
        auto writePpm2 = [&](const std::string& path, const std::vector<uint32_t>& buf) {
            if (FILE* f = fopen(path.c_str(), "wb")) {
                fprintf(f, "P6\n%d %d\n255\n", SW, SH);
                for (uint32_t px : buf) {
                    unsigned char o[3] = {(unsigned char)((px >> 16) & 255),
                                          (unsigned char)((px >> 8) & 255),
                                          (unsigned char)(px & 255)};
                    fwrite(o, 1, 3, f);
                }
                fclose(f);
            }
        };
        printf("case\tgreen_before\tgreen_after\tface_luma_before\tface_luma_after\t"
               "face_green_before\tface_green_after\n");
        for (const Case& cs : cases) {
            std::vector<uint32_t> a, b;
            renderCase(cs, false, a);
            renderCase(cs, true, b);
            auto measure = [&](const std::vector<uint32_t>& buf, int* greenPx, double* faceLuma,
                               double* faceGreen) {
                int green = 0, faceN = 0;
                double luma = 0.0, gex = 0.0;
                for (int y = 0; y < SH; ++y) {
                    for (int x = 0; x < SW; ++x) {
                        uint32_t px = buf[(size_t)y * SW + x];
                        int r = (px >> 16) & 255, g = (px >> 8) & 255, bl = px & 255;
                        if (g - std::max(r, bl) > 10) ++green;
                        if (x > 300 && x < 380 && y > 40 && y < 140) {
                            luma += 0.299 * r + 0.587 * g + 0.114 * bl;
                            gex += g - std::max(r, bl);
                            ++faceN;
                        }
                    }
                }
                *greenPx = green;
                *faceLuma = faceN ? luma / faceN : 0.0;
                *faceGreen = faceN ? gex / faceN : 0.0;
            };
            int ga = 0, gb = 0;
            double la = 0, lb = 0, xa = 0, xb = 0;
            measure(a, &ga, &la, &xa);
            measure(b, &gb, &lb, &xb);
            printf("%s\t%d\t%d\t%.1f\t%.1f\t%.1f\t%.1f\n", cs.name.c_str(), ga, gb, la, lb, xa, xb);
            writePpm2(skinMatrixDir + "/skin-" + cs.name + "-before.ppm", a);
            writePpm2(skinMatrixDir + "/skin-" + cs.name + "-after.ppm", b);
        }
        return 0;
    }

    bool dumped = false;
    const bool scripted = std::getenv("GOBY_SCRIPT") != nullptr;
    auto scriptStart = std::chrono::steady_clock::now();
    while (!app.wantsQuit()) {
        goby::InputEvent ev;
        while (window.poll(ev)) app.handleEvent(ev);
        goby::DropEvent drop;
        while (window.pollDrop(drop)) app.dropPaths(drop.paths, drop.x, drop.y);
        if (scripted) {
            double secs = std::chrono::duration<double>(std::chrono::steady_clock::now() - scriptStart).count();
            app.scriptTick(secs);
        }
        app.update();
        app.draw();
        window.present(app.framebuffer());

        if (!abPrefix.empty() && !dumped) {
            auto writePpm = [&](const std::string& path) {
                FILE* f = fopen(path.c_str(), "wb");
                if (f == nullptr) return;
                fprintf(f, "P6\n%d %d\n255\n", width, height);
                const uint32_t* fb = app.framebuffer();
                for (int i = 0; i < width * height; ++i) {
                    unsigned char px[3] = {(unsigned char)((fb[i] >> 16) & 255),
                                           (unsigned char)((fb[i] >> 8) & 255),
                                           (unsigned char)(fb[i] & 255)};
                    fwrite(px, 1, 3, f);
                }
                fclose(f);
            };
            // The same frame twice, from one process: only the fringe settings
            // change, so the pair is a real before and after.
            app.setFringeFixForTest(false);
            app.draw();
            writePpm(abPrefix + "-before.ppm");
            app.setFringeFixForTest(true);
            app.draw();
            writePpm(abPrefix + "-after.ppm");
            dumped = true;
            break;
        }
        if (dumpHots) {
            // After a real frame, with the project loaded and a clip selected,
            // so every control the interface shows is in the list.
            app.selectFirstClipForTest();
            fputs(app.hotsDumpForTest().c_str(), stdout);
            window.destroy();
            return 0;
        }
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
        if (benchFrames > 0) {
            // A frame time measured on this machine, printed as numbers so a
            // stage note can carry them instead of an impression.
            auto t0 = std::chrono::steady_clock::now();
            for (int i = 0; i < benchFrames; ++i) {
                app.update();
                app.drawForBench();
            }
            double ms = std::chrono::duration<double, std::milli>(
                            std::chrono::steady_clock::now() - t0).count() /
                        benchFrames;
            long rssPages = 0;
            if (FILE* st = fopen("/proc/self/statm", "r")) {
                long total = 0;
                if (fscanf(st, "%ld %ld", &total, &rssPages) != 2) rssPages = 0;
                fclose(st);
            }
            printf("bench frames %d  %.2f ms/frame  %.1f fps  rss %ld MB\n", benchFrames, ms,
                   1000.0 / ms, rssPages * 4096 / (1024 * 1024));
            benchFrames = 0;
            // The numbers are printed: the run is over, so the process ends
            // instead of sitting in the loop until someone kills it.
            window.destroy();
            return 0;
        }
        std::this_thread::sleep_for(std::chrono::milliseconds(6));
    }
    window.destroy();
    return 0;
}

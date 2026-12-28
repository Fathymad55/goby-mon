#include "core/Project.h"

#include "platform/Paths.h"

#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <sstream>
#include <cmath>

namespace goby {
namespace {

std::string escape(const std::string& in) {
    std::string out;
    for (char c : in) {
        if (c == '\\') out += "\\\\";
        else if (c == '\t') out += "\\t";
        else if (c == '\n') out += "\\n";
        else out += c;
    }
    return out;
}

std::string unescape(const std::string& in) {
    std::string out;
    for (size_t i = 0; i < in.size(); ++i) {
        if (in[i] == '\\' && i + 1 < in.size()) {
            char n = in[++i];
            out += n == 't' ? '\t' : n == 'n' ? '\n' : n;
        } else {
            out += in[i];
        }
    }
    return out;
}

std::vector<std::string> split(const std::string& line, char sep) {
    std::vector<std::string> parts;
    std::string cur;
    for (char c : line) {
        if (c == sep) { parts.push_back(cur); cur.clear(); }
        else cur += c;
    }
    parts.push_back(cur);
    return parts;
}

// Nine significant digits round-trips every value the editor stores, and stays
// readable in a text file.
std::string num(double v) {
    char buf[40];
    snprintf(buf, sizeof buf, "%.9g", v);
    return buf;
}

} // namespace

std::string defaultProjectPath() {
    return executableDir() + "project.goby";
}

bool saveProject(const TimelineModel& model, const std::string& path, std::string* error) {
    std::ofstream f(path, std::ios::binary | std::ios::trunc);
    if (!f) {
        if (error) *error = "cannot write " + path;
        return false;
    }
    f << "goby-project\t2\n";
    f << "playhead\t" << num(model.playhead) << "\n";
    f << "master\t" << num(model.masterVolume) << "\n";
    f << "size\t" << model.projectWidth << "\t" << model.projectHeight << "\n";
    f << "canvasbg\t" << model.canvasBg << "\n";    for (const auto& L : model.lights)
        f << "light\t" << num(L.x) << "\t" << num(L.y) << "\t" << num(L.intensity) << "\t"
          << L.color << "\t" << num(L.radius) << "\t" << num(L.softness) << "\t" << L.blend
          << "\t" << (L.enabled ? 1 : 0) << "\n";
    for (const auto& mk : model.markers)
        f << "marker\t" << num(mk.t) << "\t" << escape(mk.name) << "\n";
    for (const auto& g : model.groupFx)
        f << "groupfx\t" << g.group << "\t" << num(g.opacity) << "\t" << g.blend << "\n";
    for (const auto& tr : model.tracks) {
        f << "track\t" << escape(tr.name) << "\t" << (tr.kind == TrackKind::Audio ? "audio" : "video")
          << "\t" << num(tr.volume) << "\t" << num(tr.pan) << "\t" << (tr.mute ? 1 : 0)
          << "\t" << (tr.solo ? 1 : 0) << "\t" << (tr.locked ? 1 : 0) << "\t"
          << (tr.hidden ? 1 : 0) << "\n";
        for (const auto& c : tr.clips) {
            const char* type = c.type == ClipType::Text ? "text"
                             : c.type == ClipType::Image ? "image"
                             : c.type == ClipType::Chart ? "chart"
                             : c.type == ClipType::Audio ? "audio" : "video";
            f << "clip\t" << type << "\t" << escape(c.name) << "\t" << escape(c.srcPath) << "\t"
              << num(c.start) << "\t" << num(c.duration) << "\t" << num(c.inPoint) << "\t" << c.color << "\t"
              << c.text.sizePx << "\t" << c.text.align << "\t" << num(c.text.posX) << "\t" << num(c.text.posY)
              << "\t" << c.text.color << "\t" << (c.text.bold ? 1 : 0) << "\t" << escape(c.text.text)
              << "\t" << num(c.posX) << "\t" << num(c.posY) << "\t" << num(c.scale) << "\t" << num(c.opacity)
              << "\t" << num(c.motionBlur) << "\t" << num(c.glow);
            // Everything below was added after the first format, so old files
            // still load: the reader only takes the columns that are there.
            f << "\t" << num(c.rotation) << "\t" << c.blend << "\t" << num(c.audioGain)
              << "\t" << num(c.fadeIn) << "\t" << num(c.fadeOut) << "\t" << num(c.gate)
              << "\t" << num(c.bass) << "\t" << num(c.treble) << "\t" << num(c.comp)
              << "\t" << (c.normalize ? 1 : 0) << "\t" << (int)c.transition
              << "\t" << num(c.transitionDuration) << "\t" << num(c.speed)
              << "\t" << (c.freeze ? 1 : 0) << "\t" << c.group
              << "\t" << num(c.grade.exposure) << "\t" << num(c.grade.contrast)
              << "\t" << num(c.grade.saturation) << "\t" << num(c.grade.temperature)
              << "\t" << num(c.grade.lift) << "\t" << num(c.grade.gamma) << "\t" << num(c.grade.gain)
              << "\t" << num(c.grade.keyR) << "\t" << num(c.grade.keyG) << "\t" << num(c.grade.keyB)
              << "\t" << num(c.grade.keyTolerance) << "\t" << num(c.grade.keySoftness)
              << "\t" << num(c.grade.blur) << "\t" << num(c.grade.glow)
              << "\t" << num(c.grade.vignette) << "\t" << num(c.grade.grain)
              << "\t" << num(c.grade.pixelate) << "\t" << num(c.grade.vhs)
              << "\t" << escape(c.grade.lutPath) << "\t" << num(c.grade.lumaKey)
              << "\t" << num(c.grade.curveShadows) << "\t" << num(c.grade.curveMids)
              << "\t" << num(c.grade.curveHighlights)
              << "\t" << num(c.grade.maskX) << "\t" << num(c.grade.maskY)
              << "\t" << num(c.grade.maskW) << "\t" << num(c.grade.maskH)
              << "\t" << num(c.grade.maskFeather)
              << "\t" << c.text.paper << "\t" << c.text.paperPad << "\t" << c.text.paperColor
              << "\t" << c.text.styleId << "\t" << (int)c.text.anim
              << "\t" << c.text.tip << "\t" << num(c.text.tipX) << "\t" << num(c.text.tipY)
              << "\t" << c.text.shape
              << "\t" << num(c.pan) << "\t" << (int)c.fadeInCurve << "\t" << (int)c.fadeOutCurve
              << "\t" << (c.locked ? 1 : 0) << "\t" << num(c.grade.keySpill)
              << "\t" << num(c.grade.keyGrow) << "\t" << num(c.grade.keySpillRange)
              << "\t" << num(c.grade.keyErode) << "\t" << num(c.grade.keyDespillEdge)
              << "\t" << num(c.grade.keyDespillWidth) << "\t" << num(c.grade.skinFix)
              << "\t" << num(c.grade.tint) << "\t" << num(c.grade.highlights)
              << "\t" << num(c.grade.shadows) << "\t" << c.colorPreset
              << "\t" << c.grade.keyMode << "\n";
            // The crop is its own line, so it can never shift a column of the
            // clip line and break an older project.
            if (c.cropL > 0.0001 || c.cropR > 0.0001 || c.cropT > 0.0001 || c.cropB > 0.0001)
                f << "crop\t" << num(c.cropL) << "\t" << num(c.cropR) << "\t" << num(c.cropT)
                  << "\t" << num(c.cropB) << "\n";
            if (c.pinActive())
                f << "pin\t" << num(c.pin[0]) << "\t" << num(c.pin[1]) << "\t" << num(c.pin[2])
                  << "\t" << num(c.pin[3]) << "\t" << num(c.pin[4]) << "\t" << num(c.pin[5])
                  << "\t" << num(c.pin[6]) << "\t" << num(c.pin[7]) << "\n";
            if (c.type == ClipType::Chart) {
                // The chart's own data: its type, its colours, its timing and
                // its rows, so a reopened project draws the same picture.
                const Chart& ch = c.chart;
                f << "chart\t" << (int)ch.type << "\t" << ch.palette << "\t"
                  << (ch.transparent ? 1 : 0) << "\t" << ch.background << "\t"
                  << ch.backgroundAlpha << "\t" << ch.labelPx << "\t" << ch.valuePx << "\t"
                  << (ch.showValues ? 1 : 0) << "\t" << (ch.showGrid ? 1 : 0) << "\t"
                  << (ch.rtl ? 1 : 0) << "\t" << ch.decimals << "\t" << num(ch.boxW) << "\t"
                  << num(ch.boxH) << "\t" << num(ch.enterSeconds) << "\t"
                  << num(ch.holdSeconds) << "\t" << num(ch.exitSeconds) << "\t"
                  << (int)ch.ease << "\t" << (int)ch.entrance << "\t"
                  << escape(ch.title) << "\n";
                for (const auto& r : ch.rows)
                    f << "chartrow\t" << escape(r.label) << "\t" << num(r.value) << "\t"
                      << r.color << "\n";
            }
            for (const auto& k : c.panKeys)
                f << "pankey\t" << num(k.t) << "\t" << num(k.pan) << "\n";
            for (const auto& k : c.volKeys)
                f << "volkey\t" << num(k.t) << "\t" << num(k.gain) << "\n";
            for (const auto& k : c.speedKeys)
                f << "speedkey\t" << num(k.t) << "\t" << num(k.speed) << "\n";
            if (c.preservePitch) f << "keeppitch\t1\n";
            for (const auto& k : c.camera)
                f << "camkey\t" << num(k.t) << "\t" << num(k.posX) << "\t" << num(k.posY)
                  << "\t" << num(k.scale) << "\n";
            for (const auto& k : c.anim)
                f << "animkey\t" << num(k.t) << "\t" << num(k.posX) << "\t" << num(k.posY)
                  << "\t" << num(k.scale) << "\t" << num(k.rotation) << "\t" << num(k.opacity) << "\n";
            if (c.mask.active() || !c.mask.keys.empty() || !c.mask.points.empty()) {
                f << "mask\t" << (int)c.mask.shape << "\t" << num(c.mask.x) << "\t"
                  << num(c.mask.y) << "\t" << num(c.mask.w) << "\t" << num(c.mask.h) << "\t"
                  << num(c.mask.feather) << "\t" << (c.mask.invert ? 1 : 0) << "\t"
                  << num(c.mask.opacity) << "\t" << (int)c.mask.action << "\t"
                  << num(c.mask.dimTo) << "\t" << num(c.mask.grow) << "\n";
                for (const auto& pt : c.mask.points)
                    f << "maskpt\t" << num(pt.x) << "\t" << num(pt.y) << "\n";
                for (const auto& k : c.mask.keys)
                    f << "maskkey\t" << num(k.t) << "\t" << num(k.x) << "\t" << num(k.y)
                      << "\t" << num(k.scale) << "\t" << num(k.rotation) << "\n";
            }
            // Every extra manual region, with its index so its points and keys
            // land back on the right one.
            for (size_t li = 0; li < c.maskLayers.size(); ++li) {
                const Mask& lm = c.maskLayers[li];
                f << "masklayer\t" << li << "\t" << (int)lm.shape << "\t" << num(lm.x) << "\t"
                  << num(lm.y) << "\t" << num(lm.w) << "\t" << num(lm.h) << "\t"
                  << num(lm.feather) << "\t" << (lm.invert ? 1 : 0) << "\t"
                  << num(lm.opacity) << "\t" << (int)lm.action << "\t" << num(lm.dimTo) << "\n";
                for (const auto& pt : lm.points)
                    f << "layerpt\t" << li << "\t" << num(pt.x) << "\t" << num(pt.y) << "\n";
                for (const auto& k : lm.keys)
                    f << "layerkey\t" << li << "\t" << num(k.t) << "\t" << num(k.x) << "\t"
                      << num(k.y) << "\t" << num(k.scale) << "\t" << num(k.rotation) << "\n";
            }
        }
    }
    f.close();
    if (!f) {
        if (error) *error = "write failed";
        return false;
    }
    return true;
}

namespace {

// ASS times look like 0:00:01.23 (hours:minutes:seconds.centiseconds).
std::string assTime(double seconds) {
    if (seconds < 0) seconds = 0;
    int h = (int)(seconds / 3600);
    int m = (int)((seconds - h * 3600) / 60);
    double s = seconds - h * 3600 - m * 60;
    char buf[32];
    snprintf(buf, sizeof buf, "%d:%02d:%05.2f", h, m, s);
    return buf;
}

std::string assColor(uint32_t rgbValue) {
    // ASS colours are &HAABBGGRR with AA = 00 meaning opaque.
    char buf[16];
    snprintf(buf, sizeof buf, "&H00%02X%02X%02X", rgbValue & 255, (rgbValue >> 8) & 255,
             (rgbValue >> 16) & 255);
    return buf;
}

} // namespace

bool exportAss(const TimelineModel& model, const std::string& path) {
    std::ofstream f(path, std::ios::binary | std::ios::trunc);
    if (!f) return false;
    f << "[Script Info]\nScriptType: v4.00+\nWrapStyle: 0\nScaledBorderAndShadow: yes\n"
         "PlayResX: 1920\nPlayResY: 1080\n\n[V4+ Styles]\n"
         "Format: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, BackColour, Bold, "
         "Italic, Alignment, MarginL, MarginR, MarginV, Encoding\n"
         "Style: Default,Noto Kufi Arabic,72,&H00FFFFFF,&H00000000,&H00000000,0,0,2,60,60,80,1\n\n"
         "[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n";
    int count = 0;
    for (const auto& tr : model.tracks) {
        for (const auto& c : tr.clips) {
            if (c.type != ClipType::Text || c.text.text.empty()) continue;
            std::string text = c.text.text;
            std::string escaped;
            for (char ch : text) {
                if (ch == '\n') escaped += "\\N";
                else escaped += ch;
            }
            f << "Dialogue: 0," << assTime(c.start) << "," << assTime(c.start + c.duration)
              << ",Default,," << (int)std::lround((1.0 - c.text.posX) * 1920.0) << ","
              << (int)std::lround(c.text.posX * 1920.0) << ","
              << (int)std::lround((1.0 - c.text.posY) * 1080.0) << ",," << escaped << "\n";
            ++count;
        }
    }
    f.close();
    return count > 0;
}

bool loadProject(const std::string& path, TimelineModel& model, std::string* error) {
    std::ifstream f(path, std::ios::binary);
    if (!f) {
        if (error) *error = "cannot open " + path;
        return false;
    }
    TimelineModel loaded;
    std::string line;
    bool header = false;
    while (std::getline(f, line)) {
        if (!line.empty() && line.back() == '\r') line.pop_back();
        auto parts = split(line, '\t');
        if (parts.empty()) continue;
        if (parts[0] == "goby-project") {
            header = true;
        } else if (parts[0] == "playhead" && parts.size() >= 2) {
            loaded.playhead = atof(parts[1].c_str());
        } else if (parts[0] == "size" && parts.size() >= 3) {
            loaded.projectWidth = std::max(16, atoi(parts[1].c_str()));
            loaded.projectHeight = std::max(16, atoi(parts[2].c_str()));
        } else if (parts[0] == "light" && parts.size() >= 9) {
            LightSource L;
            L.x = atof(parts[1].c_str());
            L.y = atof(parts[2].c_str());
            L.intensity = atof(parts[3].c_str());
            L.color = (unsigned int)strtoul(parts[4].c_str(), nullptr, 10);
            L.radius = atof(parts[5].c_str());
            L.softness = atof(parts[6].c_str());
            L.blend = atoi(parts[7].c_str());
            L.enabled = atoi(parts[8].c_str()) != 0;
            loaded.lights.push_back(L);
        } else if (parts[0] == "canvasbg" && parts.size() >= 2) {
            loaded.canvasBg = std::max(0, std::min(2, atoi(parts[1].c_str())));
        } else if (parts[0] == "master" && parts.size() >= 2) {
            loaded.masterVolume = atof(parts[1].c_str());
        } else if (parts[0] == "marker" && parts.size() >= 3) {
            Marker mk;
            mk.t = atof(parts[1].c_str());
            mk.name = unescape(parts[2]);
            loaded.markers.push_back(mk);
        } else if (parts[0] == "track" && parts.size() >= 3) {
            Track t;
            t.name = unescape(parts[1]);
            t.kind = parts[2] == "audio" ? TrackKind::Audio : TrackKind::Video;
            if (parts.size() >= 7) {
                t.volume = atof(parts[3].c_str());
                t.pan = atof(parts[4].c_str());
                t.mute = parts[5] == "1";
                t.solo = parts[6] == "1";
            }
            if (parts.size() >= 9) {
                t.locked = parts[7] == "1";
                t.hidden = parts[8] == "1";
            }
            loaded.tracks.push_back(t);
        } else if (parts[0] == "chart" && parts.size() >= 20 && !loaded.tracks.empty() &&
                   !loaded.tracks.back().clips.empty()) {
            Chart& ch = loaded.tracks.back().clips.back().chart;
            ch.type = (ChartType)atoi(parts[1].c_str());
            ch.palette = atoi(parts[2].c_str());
            ch.transparent = parts[3] == "1";
            ch.background = (unsigned int)strtoul(parts[4].c_str(), nullptr, 10);
            ch.backgroundAlpha = atoi(parts[5].c_str());
            ch.labelPx = atoi(parts[6].c_str());
            ch.valuePx = atoi(parts[7].c_str());
            ch.showValues = parts[8] == "1";
            ch.showGrid = parts[9] == "1";
            ch.rtl = parts[10] == "1";
            ch.decimals = atoi(parts[11].c_str());
            ch.boxW = atof(parts[12].c_str());
            ch.boxH = atof(parts[13].c_str());
            ch.enterSeconds = atof(parts[14].c_str());
            ch.holdSeconds = atof(parts[15].c_str());
            ch.exitSeconds = atof(parts[16].c_str());
            ch.ease = (ChartEase)atoi(parts[17].c_str());
            ch.entrance = (ChartEntrance)atoi(parts[18].c_str());
            ch.title = unescape(parts[19]);
            ch.rows.clear();
        } else if (parts[0] == "groupfx" && parts.size() >= 4) {
            GroupFx g;
            g.group = atoi(parts[1].c_str());
            g.opacity = atof(parts[2].c_str());
            g.blend = atoi(parts[3].c_str());
            loaded.groupFx.push_back(g);
        } else if (parts[0] == "chartrow" && parts.size() >= 4 && !loaded.tracks.empty() &&
                   !loaded.tracks.back().clips.empty()) {
            ChartRow r;
            r.label = unescape(parts[1]);
            r.value = atof(parts[2].c_str());
            r.color = (unsigned int)strtoul(parts[3].c_str(), nullptr, 10);
            loaded.tracks.back().clips.back().chart.rows.push_back(r);
        } else if (parts[0] == "pin" && parts.size() >= 9 && !loaded.tracks.empty() &&
                   !loaded.tracks.back().clips.empty()) {
            Clip& pc = loaded.tracks.back().clips.back();
            for (int k = 0; k < 8; ++k) pc.pin[k] = atof(parts[(size_t)k + 1].c_str());
        } else if (parts[0] == "crop" && parts.size() >= 5 && !loaded.tracks.empty() &&
                   !loaded.tracks.back().clips.empty()) {
            Clip& cc = loaded.tracks.back().clips.back();
            cc.cropL = atof(parts[1].c_str());
            cc.cropR = atof(parts[2].c_str());
            cc.cropT = atof(parts[3].c_str());
            cc.cropB = atof(parts[4].c_str());
        } else if (parts[0] == "mask" && parts.size() >= 9 && !loaded.tracks.empty() &&
                   !loaded.tracks.back().clips.empty()) {
            Mask& m = loaded.tracks.back().clips.back().mask;
            int shape = atoi(parts[1].c_str());
            if (shape < 0 || shape > (int)MaskShape::Polygon) shape = 0;
            m.shape = (MaskShape)shape;
            m.x = atof(parts[2].c_str());
            m.y = atof(parts[3].c_str());
            m.w = atof(parts[4].c_str());
            m.h = atof(parts[5].c_str());
            m.feather = atof(parts[6].c_str());
            m.invert = atoi(parts[7].c_str()) != 0;
            m.opacity = atof(parts[8].c_str());
            if (parts.size() >= 11) {
                int act = atoi(parts[9].c_str());
                if (act < 0 || act > (int)MaskAction::Restore) act = 0;
                m.action = (MaskAction)act;
                m.dimTo = atof(parts[10].c_str());
            }
            if (parts.size() >= 12) m.grow = atof(parts[11].c_str());
            m.points.clear();
            m.keys.clear();
        } else if (parts[0] == "maskpt" && parts.size() >= 3 && !loaded.tracks.empty() &&
                   !loaded.tracks.back().clips.empty()) {
            MaskPoint pt;
            pt.x = atof(parts[1].c_str());
            pt.y = atof(parts[2].c_str());
            loaded.tracks.back().clips.back().mask.points.push_back(pt);
        } else if (parts[0] == "maskkey" && parts.size() >= 6 && !loaded.tracks.empty() &&
                   !loaded.tracks.back().clips.empty()) {
            MaskKey k;
            k.t = atof(parts[1].c_str());
            k.x = atof(parts[2].c_str());
            k.y = atof(parts[3].c_str());
            k.scale = atof(parts[4].c_str());
            k.rotation = atof(parts[5].c_str());
            loaded.tracks.back().clips.back().mask.keys.push_back(k);
        } else if (parts[0] == "masklayer" && parts.size() >= 12 && !loaded.tracks.empty() &&
                   !loaded.tracks.back().clips.empty()) {
            Mask lm;
            int shape = atoi(parts[2].c_str());
            if (shape < 0 || shape > (int)MaskShape::Polygon) shape = 0;
            lm.shape = (MaskShape)shape;
            lm.x = atof(parts[3].c_str());
            lm.y = atof(parts[4].c_str());
            lm.w = atof(parts[5].c_str());
            lm.h = atof(parts[6].c_str());
            lm.feather = atof(parts[7].c_str());
            lm.invert = atoi(parts[8].c_str()) != 0;
            lm.opacity = atof(parts[9].c_str());
            int act = atoi(parts[10].c_str());
            if (act < 0 || act > (int)MaskAction::Restore) act = 0;
            lm.action = (MaskAction)act;
            lm.dimTo = atof(parts[11].c_str());
            loaded.tracks.back().clips.back().maskLayers.push_back(lm);
        } else if (parts[0] == "layerpt" && parts.size() >= 4 && !loaded.tracks.empty() &&
                   !loaded.tracks.back().clips.empty()) {
            auto& layers = loaded.tracks.back().clips.back().maskLayers;
            size_t idx = (size_t)atoi(parts[1].c_str());
            if (idx < layers.size()) {
                MaskPoint pt;
                pt.x = atof(parts[2].c_str());
                pt.y = atof(parts[3].c_str());
                layers[idx].points.push_back(pt);
            }
        } else if (parts[0] == "layerkey" && parts.size() >= 7 && !loaded.tracks.empty() &&
                   !loaded.tracks.back().clips.empty()) {
            auto& layers = loaded.tracks.back().clips.back().maskLayers;
            size_t idx = (size_t)atoi(parts[1].c_str());
            if (idx < layers.size()) {
                MaskKey k;
                k.t = atof(parts[2].c_str());
                k.x = atof(parts[3].c_str());
                k.y = atof(parts[4].c_str());
                k.scale = atof(parts[5].c_str());
                k.rotation = atof(parts[6].c_str());
                layers[idx].keys.push_back(k);
            }
        } else if (parts[0] == "pankey" && parts.size() >= 3 && !loaded.tracks.empty() &&
                   !loaded.tracks.back().clips.empty()) {
            PanKey k;
            k.t = atof(parts[1].c_str());
            k.pan = atof(parts[2].c_str());
            loaded.tracks.back().clips.back().panKeys.push_back(k);
        } else if (parts[0] == "volkey" && parts.size() >= 3 && !loaded.tracks.empty() &&
                   !loaded.tracks.back().clips.empty()) {
            VolKey k;
            k.t = atof(parts[1].c_str());
            k.gain = atof(parts[2].c_str());
            loaded.tracks.back().clips.back().volKeys.push_back(k);
        } else if (parts[0] == "keeppitch" && parts.size() >= 2 && !loaded.tracks.empty() &&
                   !loaded.tracks.back().clips.empty()) {
            loaded.tracks.back().clips.back().preservePitch = atoi(parts[1].c_str()) != 0;
        } else if (parts[0] == "speedkey" && parts.size() >= 3 && !loaded.tracks.empty() &&
                   !loaded.tracks.back().clips.empty()) {
            SpeedKey k;
            k.t = atof(parts[1].c_str());
            k.speed = atof(parts[2].c_str());
            loaded.tracks.back().clips.back().speedKeys.push_back(k);
        } else if ((parts[0] == "camkey" || parts[0] == "animkey") && parts.size() >= 5 &&
                   !loaded.tracks.empty() && !loaded.tracks.back().clips.empty()) {
            Clip& c = loaded.tracks.back().clips.back();
            if (parts[0] == "camkey") {
                CameraKey k;
                k.t = atof(parts[1].c_str());
                k.posX = atof(parts[2].c_str());
                k.posY = atof(parts[3].c_str());
                k.scale = atof(parts[4].c_str());
                c.camera.push_back(k);
            } else if (parts.size() >= 8) {
                AnimKey k;
                k.t = atof(parts[1].c_str());
                k.posX = atof(parts[2].c_str());
                k.posY = atof(parts[3].c_str());
                k.scale = atof(parts[4].c_str());
                k.rotation = atof(parts[5].c_str());
                k.opacity = atof(parts[6].c_str());
                c.anim.push_back(k);
            }
        } else if (parts[0] == "clip" && parts.size() >= 15 && !loaded.tracks.empty()) {
            Clip c;
            std::string type = parts[1];
            c.type = type == "text" ? ClipType::Text
                   : type == "image" ? ClipType::Image
                   : type == "chart" ? ClipType::Chart
                   : type == "audio" ? ClipType::Audio : ClipType::Video;
            c.name = unescape(parts[2]);
            c.srcPath = unescape(parts[3]);
            c.start = atof(parts[4].c_str());
            c.duration = atof(parts[5].c_str());
            c.inPoint = atof(parts[6].c_str());
            c.color = (unsigned int)strtoul(parts[7].c_str(), nullptr, 10);
            c.text.sizePx = atoi(parts[8].c_str());
            c.text.align = atoi(parts[9].c_str());
            c.text.posX = atof(parts[10].c_str());
            c.text.posY = atof(parts[11].c_str());
            c.text.color = (unsigned int)strtoul(parts[12].c_str(), nullptr, 10);
            c.text.bold = parts[13] == "1";
            c.text.text = unescape(parts[14]);
            if (parts.size() >= 21) {
                c.posX = atof(parts[15].c_str());
                c.posY = atof(parts[16].c_str());
                c.scale = atof(parts[17].c_str());
                c.opacity = atof(parts[18].c_str());
                c.motionBlur = atof(parts[19].c_str());
                c.glow = atof(parts[20].c_str());
            }
            if (parts.size() >= 36) {
                c.rotation = atof(parts[21].c_str());
                c.blend = atoi(parts[22].c_str());
                c.audioGain = atof(parts[23].c_str());
                c.fadeIn = atof(parts[24].c_str());
                c.fadeOut = atof(parts[25].c_str());
                c.gate = atof(parts[26].c_str());
                c.bass = atof(parts[27].c_str());
                c.treble = atof(parts[28].c_str());
                c.comp = atof(parts[29].c_str());
                c.normalize = parts[30] == "1";
                c.transition = (TransitionType)atoi(parts[31].c_str());
                c.transitionDuration = atof(parts[32].c_str());
                c.speed = atof(parts[33].c_str());
                c.freeze = parts[34] == "1";
                c.group = atoi(parts[35].c_str());
            }
            if (parts.size() >= 65) {
                c.grade.exposure = atof(parts[36].c_str());
                c.grade.contrast = atof(parts[37].c_str());
                c.grade.saturation = atof(parts[38].c_str());
                c.grade.temperature = atof(parts[39].c_str());
                c.grade.lift = atof(parts[40].c_str());
                c.grade.gamma = atof(parts[41].c_str());
                c.grade.gain = atof(parts[42].c_str());
                c.grade.keyR = atof(parts[43].c_str());
                c.grade.keyG = atof(parts[44].c_str());
                c.grade.keyB = atof(parts[45].c_str());
                c.grade.keyTolerance = atof(parts[46].c_str());
                c.grade.keySoftness = atof(parts[47].c_str());
                c.grade.blur = atof(parts[48].c_str());
                c.grade.glow = atof(parts[49].c_str());
                c.grade.vignette = atof(parts[50].c_str());
                c.grade.grain = atof(parts[51].c_str());
                c.grade.pixelate = atof(parts[52].c_str());
                c.grade.vhs = atof(parts[53].c_str());
                c.grade.lutPath = unescape(parts[54]);
                c.grade.lumaKey = atof(parts[55].c_str());
                c.grade.curveShadows = atof(parts[56].c_str());
                c.grade.curveMids = atof(parts[57].c_str());
                c.grade.curveHighlights = atof(parts[58].c_str());
                c.grade.maskX = atof(parts[59].c_str());
                c.grade.maskY = atof(parts[60].c_str());
                c.grade.maskW = atof(parts[61].c_str());
                c.grade.maskH = atof(parts[62].c_str());
                c.grade.maskFeather = atof(parts[63].c_str());
                c.text.paper = (unsigned int)strtoul(parts[64].c_str(), nullptr, 10);
            }
            if (parts.size() >= 72) {
                c.text.paperPad = atoi(parts[65].c_str());
                c.text.paperColor = (unsigned int)strtoul(parts[66].c_str(), nullptr, 10);
                c.text.styleId = atoi(parts[67].c_str());
                c.text.anim = (TextAnim)atoi(parts[68].c_str());
                c.text.tip = atoi(parts[69].c_str());
                c.text.tipX = atof(parts[70].c_str());
                c.text.tipY = atof(parts[71].c_str());
            }
            if (parts.size() >= 73) c.text.shape = atoi(parts[72].c_str());
            if (parts.size() >= 77) {
                c.pan = atof(parts[73].c_str());
                c.fadeInCurve = (FadeCurve)atoi(parts[74].c_str());
                c.fadeOutCurve = (FadeCurve)atoi(parts[75].c_str());
                c.locked = parts[76] == "1";
            }
            if (parts.size() >= 78) c.grade.keySpill = atof(parts[77].c_str());
            if (parts.size() >= 79) c.grade.keyGrow = atof(parts[78].c_str());
            if (parts.size() >= 80) c.grade.keySpillRange = atof(parts[79].c_str());
            if (parts.size() >= 81) c.grade.keyErode = atof(parts[80].c_str());
            if (parts.size() >= 82) c.grade.keyDespillEdge = atof(parts[81].c_str());
            if (parts.size() >= 83) c.grade.keyDespillWidth = atof(parts[82].c_str());
            if (parts.size() >= 84) c.grade.skinFix = atof(parts[83].c_str());
            if (parts.size() >= 85) c.grade.tint = atof(parts[84].c_str());
            if (parts.size() >= 86) c.grade.highlights = atof(parts[85].c_str());
            if (parts.size() >= 87) c.grade.shadows = atof(parts[86].c_str());
            if (parts.size() >= 88) c.colorPreset = atoi(parts[87].c_str());
            // A project saved before the hue-angle key existed has no field here
            // and keeps the original matte, so reopening it looks the same as
            // the day it was saved.
            c.grade.keyMode = parts.size() >= 89 ? atoi(parts[88].c_str()) : 0;
            c.kind = loaded.tracks.back().kind;
            c.id = "clip-" + std::to_string(loaded.tracks.back().clips.size()) + "-" +
                   std::to_string((long)(c.start * 1000));
            loaded.tracks.back().clips.push_back(c);
        }
    }
    if (!header) {
        if (error) *error = "not a goby project";
        return false;
    }
    // A project from before the mask moved onto the clip still has its old
    // rectangle in the grade: bring it over once, so it keeps masking.
    for (auto& tr : loaded.tracks)
        for (auto& c : tr.clips) {
            if (!c.mask.active() && c.grade.maskW > 0.0 && c.grade.maskH > 0.0) {
                c.mask.shape = MaskShape::Rect;
                c.mask.x = c.grade.maskX;
                c.mask.y = c.grade.maskY;
                c.mask.w = c.grade.maskW;
                c.mask.h = c.grade.maskH;
                c.mask.feather = c.grade.maskFeather;
            }
        }
    model = loaded;
    return true;
}

} // namespace goby

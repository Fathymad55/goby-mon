#include "core/Project.h"

#include "platform/Paths.h"

#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <sstream>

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
    f << "goby-project\t1\n";
    f << "playhead\t" << model.playhead << "\n";
    for (const auto& tr : model.tracks) {
        f << "track\t" << escape(tr.name) << "\t" << (tr.kind == TrackKind::Audio ? "audio" : "video") << "\n";
        for (const auto& c : tr.clips) {
            const char* type = c.type == ClipType::Text ? "text"
                             : c.type == ClipType::Image ? "image"
                             : c.type == ClipType::Audio ? "audio" : "video";
            f << "clip\t" << type << "\t" << escape(c.name) << "\t" << escape(c.srcPath) << "\t"
              << c.start << "\t" << c.duration << "\t" << c.inPoint << "\t" << c.color << "\t"
              << c.text.sizePx << "\t" << c.text.align << "\t" << c.text.posX << "\t" << c.text.posY
              << "\t" << c.text.color << "\t" << (c.text.bold ? 1 : 0) << "\t" << escape(c.text.text)
              << "\t" << c.posX << "\t" << c.posY << "\t" << c.scale << "\t" << c.opacity
              << "\t" << c.motionBlur << "\t" << c.glow << "\n";
        }
    }
    f.close();
    if (!f) {
        if (error) *error = "write failed";
        return false;
    }
    return true;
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
        } else if (parts[0] == "track" && parts.size() >= 3) {
            Track t;
            t.name = unescape(parts[1]);
            t.kind = parts[2] == "audio" ? TrackKind::Audio : TrackKind::Video;
            loaded.tracks.push_back(t);
        } else if (parts[0] == "clip" && parts.size() >= 15 && !loaded.tracks.empty()) {
            Clip c;
            std::string type = parts[1];
            c.type = type == "text" ? ClipType::Text
                   : type == "image" ? ClipType::Image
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
    model = loaded;
    return true;
}

} // namespace goby

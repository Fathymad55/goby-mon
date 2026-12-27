p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()

# ---------- the bin itself ------------------------------------------------
s = s.replace('''void App::applyDemoMenus() {''', '''namespace {

// The kind of file a path is, from its extension: the bin groups by this, and
// an import decides its track from it.
int kindForPath(const std::string& path) {
    std::string ext;
    size_t dot = path.find_last_of('.');
    if (dot != std::string::npos) ext = path.substr(dot + 1);
    for (char& c : ext) c = (char)std::tolower((unsigned char)c);
    if (ext == "mp3" || ext == "wav" || ext == "m4a" || ext == "wma" || ext == "aac" ||
        ext == "flac" || ext == "ogg")
        return 1;
    if (ext == "jpg" || ext == "jpeg" || ext == "png" || ext == "bmp" || ext == "gif" ||
        ext == "tif" || ext == "tiff" || ext == "webp")
        return 2;
    if (ext == "txt" || ext == "srt" || ext == "ass" || ext == "vtt") return 3;
    return 0;
}

std::string fileStem(const std::string& path) {
    size_t slash = path.find_last_of("/\\\\");
    return slash == std::string::npos ? path : path.substr(slash + 1);
}

} // namespace

void App::addToBin(const std::string& path, int kind, double duration) {
    if (path.empty()) return;
    for (auto& m : mediaBin_) {
        if (m.path == path) {
            if (duration > 0.0 && m.duration <= 0.0) m.duration = duration;
            return;
        }
    }
    MediaItem item;
    item.path = path;
    item.name = fileStem(path);
    item.kind = kind;
    item.duration = duration;
    std::ifstream probe(path, std::ios::binary);
    item.missing = !probe.good();
    mediaBin_.push_back(item);
}

// The bin is the project's own files. A file that is imported but not placed
// yet stays in it, which is what a bin is for.
void App::refreshMediaBin() {
    for (auto& m : mediaBin_) m.uses = 0;
    for (const auto& tr : model_.tracks) {
        for (const auto& c : tr.clips) {
            if (c.srcPath.empty()) continue;
            int kind = c.type == ClipType::Image ? 2
                     : c.kind == TrackKind::Audio ? 1
                     : c.type == ClipType::Audio ? 1 : 0;
            addToBin(c.srcPath, kind, c.duration);
            for (auto& m : mediaBin_)
                if (m.path == c.srcPath) ++m.uses;
        }
    }
}

int App::trackForKind(int kind) const {
    // Video and images want a picture track, sound wants an audio track; the
    // first unlocked one of that kind wins.
    TrackKind want = kind == 1 ? TrackKind::Audio : TrackKind::Video;
    for (int i = 0; i < (int)model_.tracks.size(); ++i)
        if (model_.tracks[i].kind == want && !model_.tracks[i].locked) return i;
    return -1;
}

int App::insertMedia(const std::string& path, int kind, int track, double at) {
    if (path.empty()) return -1;
    if (track < 0 || track >= (int)model_.tracks.size()) track = trackForKind(kind);
    if (track < 0) return -1;
    if (model_.tracks[track].locked) return -1;
    at = std::max(0.0, at);
    int idx = -1;
    if (kind == 2) {
        idx = model_.addImageClip(track, at, settings_.defaultImageSeconds, path);
    } else if (kind == 1) {
        // Sound goes on as a clip whose track carries the audio.
        Clip c;
        c.id = model_.newClipId("audio");
        c.name = fileStem(path);
        c.srcPath = path;
        c.kind = TrackKind::Audio;
        c.type = ClipType::Video;   // the file is decoded; the track is audio
        c.start = at;
        c.duration = 5.0;
        c.color = 0xff3f9e6b;
        model_.tracks[track].clips.push_back(c);
        idx = (int)model_.tracks[track].clips.size() - 1;
    } else {
        idx = model_.addImageClip(track, at, 5.0, path);   // same insert, picture kind
        if (idx >= 0) {
            model_.tracks[track].clips[idx].type = ClipType::Video;
            model_.tracks[track].clips[idx].name = fileStem(path);
        }
    }
    if (idx >= 0) {
        selectClip(track, idx);
        addToBin(path, kind, model_.tracks[track].clips[idx].duration);
        refreshMediaBin();
        dirty_ = true;
    }
    return idx;
}

void App::importPath(const std::string& path) {
    if (path.empty()) return;
    int kind = kindForPath(path);
    if (kind == 3) {
        // A text or subtitle file becomes timed caption clips.
        std::string err;
        int track = trackForKind(0);
        if (track < 0) return;
        pushUndo();
        int n = 0;
        std::string ext = path.substr(path.find_last_of('.') + 1);
        for (char& ch : ext) ch = (char)std::tolower((unsigned char)ch);
        if (ext == "srt") {
            n = model_.importSrt(track, path, &err);
        } else {
            std::ifstream f(path);
            std::string all, line;
            while (std::getline(f, line)) {
                if (!all.empty()) all += "\\n";
                all += line;
            }
            if (!all.empty()) {
                int idx = model_.addTextBlock(track, currentTime(), all, 42, 2.5);
                n = idx >= 0 ? 1 : 0;
            }
        }
        exportOk_ = n > 0;
        exportStatus_ = n > 0 ? ("تم الاستيراد: " + std::to_string(n) + " مقطع")
                              : ("فشل الاستيراد: " + err);
        addToBin(path, 3, 0.0);
        refreshMediaBin();
        dirty_ = true;
        return;
    }
    int track = trackForKind(kind);
    if (track < 0) {
        exportOk_ = false;
        exportStatus_ = "مفيش تراك مناسب للاستيراد";
        return;
    }
    pushUndo();
    int idx = insertMedia(path, kind, track, currentTime());
    exportOk_ = idx >= 0;
    exportStatus_ = idx >= 0 ? ("تم استيراد " + fileStem(path)) : "فشل الاستيراد";
}

void App::applyDemoMenus() {''', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')

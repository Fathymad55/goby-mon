import re

# ===================== Model: group effects ===============================
p = 'src/core/Model.h'
s = open(p, encoding='utf-8').read()
s = s.replace('''// Marker on the timeline, from beat detection or placed by hand.''',
'''// How a whole group mixes with the picture under it. The group's clips are
// drawn together first and the result meets the frame once, so opacity 0.5 on a
// group of three captions fades the set, not each caption separately.
struct GroupFx {
    int group = 0;
    double opacity = 1.0;
    int blend = 0;
};

// Marker on the timeline, from beat detection or placed by hand.''', 1)
s = s.replace('''    std::vector<Track> tracks;
    std::vector<Marker> markers;''',
'''    std::vector<Track> tracks;
    std::vector<Marker> markers;
    std::vector<GroupFx> groupFx;''', 1)
s = s.replace('''    Seconds duration() const;''',
'''    Seconds duration() const;

    // A group's mix. Asking for one that has none creates a neutral entry, so
    // the editor can adjust it; findFx answers null and never creates.
    GroupFx& fxFor(int group);
    const GroupFx* findFx(int group) const;
    bool groupHasMix(int group) const;''', 1)
open(p, 'w', encoding='utf-8').write(s)

p = 'src/core/Model.cpp'
s = open(p, encoding='utf-8').read()
anchor = 'Seconds TimelineModel::duration() const {'
assert anchor in s
s = s.replace(anchor, '''GroupFx& TimelineModel::fxFor(int group) {
    for (auto& g : groupFx)
        if (g.group == group) return g;
    GroupFx g;
    g.group = group;
    groupFx.push_back(g);
    return groupFx.back();
}

const GroupFx* TimelineModel::findFx(int group) const {
    for (const auto& g : groupFx)
        if (g.group == group) return &g;
    return nullptr;
}

// True when the group asks for anything other than "each clip on its own".
bool TimelineModel::groupHasMix(int group) const {
    const GroupFx* g = findFx(group);
    return g && (g->opacity < 0.999 || g->blend != 0);
}

''' + anchor, 1)
open(p, 'w', encoding='utf-8').write(s)

# ===================== Project: save and load =============================
p = 'src/core/Project.cpp'
s = open(p, encoding='utf-8').read()
old = '''    for (const auto& mk : model.markers)
        f << "marker\\t" << num(mk.t) << "\\t" << escape(mk.name) << "\\n";'''
assert old in s
s = s.replace(old, old + '''
    for (const auto& g : model.groupFx)
        f << "groupfx\\t" << g.group << "\\t" << num(g.opacity) << "\\t" << g.blend << "\\n";''', 1)
old2 = '''        } else if (parts[0] == "chartrow" && parts.size() >= 4'''
assert old2 in s
s = s.replace(old2, '''        } else if (parts[0] == "groupfx" && parts.size() >= 4) {
            GroupFx g;
            g.group = atoi(parts[1].c_str());
            g.opacity = atof(parts[2].c_str());
            g.blend = atoi(parts[3].c_str());
            loaded.groupFx.push_back(g);
''' + old2, 1)
open(p, 'w', encoding='utf-8').write(s)

# ===================== Compositor header ==================================
p = 'src/ui/Compositor.h'
s = open(p, encoding='utf-8').read()
s = s.replace('''    std::vector<uint32_t> layer_;''',
'''    std::vector<uint32_t> layer_;
    // A group's clips accumulate here (premultiplied, alpha in the top byte)
    // before the group meets the frame in one mix.
    std::vector<uint32_t> groupAcc_;
    bool inGroup_ = false;''', 1)
s = s.replace('''    void drawClip(const Clip& c, double t, Painter& p, int w, int h, double fps, double extraAlpha,
                  double extraScale, double offX, double offY, double extraRot, int maskType,
                  double maskP, double blur);''',
'''    void drawClip(const Clip& c, double t, Painter& p, int w, int h, double fps, double extraAlpha,
                  double extraScale, double offX, double offY, double extraRot, int maskType,
                  double maskP, double blur);
    // One clip at time t, with its incoming transition: the single path the
    // plain pass and the group pass both take.
    void drawOne(const std::vector<Clip>& clips, const Clip& c, double t, Painter& p, int w, int h,
                 double fps);
    // A whole group as one layer, then that layer mixed into the frame.
    void drawGroup(const TimelineModel& model, int group, const GroupFx& fx, double t, Painter& p,
                   int w, int h, double fps);
    // Every visual pixel goes through here, so a group can hold its clips back
    // until the group is complete.
    void putPixel(Painter& p, size_t idx, uint32_t s, int a255, int blendMode);
    void glow(Painter& p, int w, int h, double amount);''', 1)
open(p, 'w', encoding='utf-8').write(s)

# ===================== Compositor source ==================================
p = 'src/ui/Compositor.cpp'
s = open(p, encoding='utf-8').read()

# 1. compositeLayer writes through putPixel
old = '''            int eff = a255 * cov / 255;
            p.buffer()[(size_t)y * w + x] =
                blendPixel(p.buffer()[(size_t)y * w + x], s, eff, blendMode);'''
assert old in s
s = s.replace(old, '''            int eff = a255 * cov / 255;
            putPixel(p, (size_t)y * w + x, s, eff, blendMode);''', 1)

# 2. the video path writes through putPixel
old = '''            p.buffer()[(size_t)y * w + x] =
                blendPixel(p.buffer()[(size_t)y * w + x], s, a255, c.blend);
        }
    }
}'''
assert old in s
s = s.replace(old, '''            putPixel(p, (size_t)y * w + x, s, a255, c.blend);
        }
    }
}''', 1)

# 3. lift the per-clip body out of render() into drawOne()
start = s.index('            double local = t - c.start;')
endmark = '            addGlow(p, w, h, glowAmount);\n        }\n    }\n}'
end = s.index(endmark) + len('            addGlow(p, w, h, glowAmount);')
body = s[start:end]
body = body.replace('addGlow(p, w, h, glowAmount)', 'glow(p, w, h, glowAmount)')
body = body.replace('addGlow(p, w, h, c.glow)', 'glow(p, w, h, c.glow)')
body = '\n'.join(line[4:] if line.startswith('    ') else line for line in body.split('\n'))

new_render = '''void Compositor::render(const TimelineModel& model, double t, Painter& p, int w, int h, double fps) {
    // A group with its own mix is drawn once, where its first clip comes up in
    // the stack; its other clips are skipped here because drawGroup took them.
    std::vector<int> mixed;
    auto alreadyDrawn = [&mixed](int g) {
        for (int d : mixed)
            if (d == g) return true;
        return false;
    };
    for (int ti = (int)model.tracks.size() - 1; ti >= 0; --ti) {
        // A hidden track contributes no picture, in the preview and in the file.
        if (model.tracks[ti].hidden) continue;
        const auto& clips = model.tracks[ti].clips;
        for (size_t ci = 0; ci < clips.size(); ++ci) {
            const Clip& c = clips[ci];
            if (c.type == ClipType::Audio) continue;
            if (t < c.start || t >= c.start + c.duration) continue;
            if (c.group != 0 && model.groupHasMix(c.group)) {
                if (alreadyDrawn(c.group)) continue;
                drawGroup(model, c.group, *model.findFx(c.group), t, p, w, h, fps);
                mixed.push_back(c.group);
                continue;
            }
            drawOne(clips, c, t, p, w, h, fps);
        }
    }
}

void Compositor::drawOne(const std::vector<Clip>& clips, const Clip& c, double t, Painter& p,
                         int w, int h, double fps) {
''' + body + '''
}

void Compositor::drawGroup(const TimelineModel& model, int group, const GroupFx& fx, double t,
                           Painter& p, int w, int h, double fps) {
    groupAcc_.assign((size_t)w * h, 0u);
    inGroup_ = true;
    // Same track order as the plain pass, so the group stacks the way its clips
    // would have.
    for (int ti = (int)model.tracks.size() - 1; ti >= 0; --ti) {
        if (model.tracks[ti].hidden) continue;
        const auto& clips = model.tracks[ti].clips;
        for (const auto& c : clips) {
            if (c.group != group || c.type == ClipType::Audio) continue;
            if (t < c.start || t >= c.start + c.duration) continue;
            drawOne(clips, c, t, p, w, h, fps);
        }
    }
    inGroup_ = false;
    int groupAlpha = (int)std::lround(std::max(0.0, std::min(1.0, fx.opacity)) * 255.0);
    for (size_t i = 0; i < groupAcc_.size(); ++i) {
        uint32_t v = groupAcc_[i];
        int a = (int)(v >> 24);
        if (a == 0) continue;
        int r = (int)(((v >> 16) & 255) * 255 / a);
        int g = (int)(((v >> 8) & 255) * 255 / a);
        int b = (int)((v & 255) * 255 / a);
        int eff = a * groupAlpha / 255;
        p.buffer()[i] = blendPixel(p.buffer()[i], rgb(std::min(255, r), std::min(255, g),
                                                      std::min(255, b)), eff, fx.blend);
    }
}

void Compositor::putPixel(Painter& p, size_t idx, uint32_t s, int a255, int blendMode) {
    if (!inGroup_) {
        p.buffer()[idx] = blendPixel(p.buffer()[idx], s, a255, blendMode);
        return;
    }
    if (a255 <= 0) return;
    // Inside a group the destination is the group's own accumulation: the
    // clip's blend mode meets what the group has so far, then the result is
    // laid over it in premultiplied space.
    uint32_t dst = groupAcc_[idx];
    int da = (int)(dst >> 24);
    int dr = 0, dg = 0, db = 0;
    if (da > 0) {
        dr = (int)(((dst >> 16) & 255) * 255 / da);
        dg = (int)(((dst >> 8) & 255) * 255 / da);
        db = (int)((dst & 255) * 255 / da);
    }
    uint32_t mixed = blendPixel(rgb(std::min(255, dr), std::min(255, dg), std::min(255, db)),
                                s, 255, blendMode);
    int sr = (int)((mixed >> 16) & 255), sg = (int)((mixed >> 8) & 255), sb = (int)(mixed & 255);
    int oa = a255 + da * (255 - a255) / 255;
    int keep = 255 - a255;
    int orr = sr * a255 / 255 + (int)(((dst >> 16) & 255) * keep / 255);
    int og = sg * a255 / 255 + (int)(((dst >> 8) & 255) * keep / 255);
    int ob = sb * a255 / 255 + (int)((dst & 255) * keep / 255);
    groupAcc_[idx] = ((uint32_t)std::min(255, oa) << 24) | ((uint32_t)std::min(255, orr) << 16) |
                     ((uint32_t)std::min(255, og) << 8) | (uint32_t)std::min(255, ob);
}

void Compositor::glow(Painter& p, int w, int h, double amount) {
    if (amount <= 0.01) return;
    if (!inGroup_) {
        addGlow(p, w, h, amount);
        return;
    }
    // Inside a group the light lands on the group's own pixels, not on the
    // frame under it.
    double cx = w * 0.5, cy = h * 0.45;
    double maxR = std::sqrt(cx * cx + cy * cy);
    for (int y = 0; y < h; ++y)
        for (int x = 0; x < w; ++x) {
            size_t i = (size_t)y * w + x;
            uint32_t v = groupAcc_[i];
            int a = (int)(v >> 24);
            if (a == 0) continue;
            double dx = x - cx, dy = y - cy;
            double r = std::sqrt(dx * dx + dy * dy) / maxR;
            double f = amount * (1.0 - r) * (1.0 - r) * 90.0;
            if (f <= 0.5) continue;
            int rr = (int)(((v >> 16) & 255) * 255 / a) + (int)f;
            int gg = (int)(((v >> 8) & 255) * 255 / a) + (int)f;
            int bb = (int)((v & 255) * 255 / a) + (int)f;
            rr = std::min(255, rr) * a / 255;
            gg = std::min(255, gg) * a / 255;
            bb = std::min(255, bb) * a / 255;
            groupAcc_[i] = ((uint32_t)a << 24) | ((uint32_t)rr << 16) | ((uint32_t)gg << 8) |
                           (uint32_t)bb;
        }
}
'''
# replace the whole old render() function text with the new block
old_render_start = s.index('void Compositor::render(const TimelineModel& model, double t, Painter& p, int w, int h, double fps) {')
old_render_end = s.index(endmark) + len(endmark)
s = s[:old_render_start] + new_render + s[old_render_end:]
open(p, 'w', encoding='utf-8').write(s)
print('patched')

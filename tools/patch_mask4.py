p = 'src/core/Model.h'
s = open(p, encoding='utf-8').read()
s = s.replace('''double maskCoverage(const Mask& m, double x, double y, double local);''',
'''double maskCoverage(const Mask& m, double x, double y, double local);

// One of the four presets (portrait, cinema, circle, strip), and moving the
// mask's centre: with motion the move writes a key at `local` instead of
// sliding the whole shape. Both live here so the editor and the tests take the
// same path.
void applyMaskPreset(Mask& m, int preset);
void moveMaskCentre(Mask& m, double local, double cx, double cy);''', 1)
open(p, 'w', encoding='utf-8').write(s)

p = 'src/core/Model.cpp'
s = open(p, encoding='utf-8').read()
anchor = 'std::string TimelineModel::newClipId(const std::string& prefix) const {'
impl = '''void applyMaskPreset(Mask& m, int preset) {
    switch (preset) {
        case 0:   // portrait: a tall oval round the face
            m.shape = MaskShape::Ellipse;
            m.x = 0.22; m.y = 0.04; m.w = 0.56; m.h = 0.92;
            m.feather = 0.04;
            break;
        case 1:   // cinema: the letterbox
            m.shape = MaskShape::Rect;
            m.x = 0.0; m.y = 0.06; m.w = 1.0; m.h = 0.88;
            m.feather = 0.03;
            break;
        case 2:   // a circle in the middle
            m.shape = MaskShape::Ellipse;
            m.x = 0.25; m.y = 0.15; m.w = 0.5; m.h = 0.7;
            m.feather = 0.02;
            break;
        default:  // a strip, for a title band
            m.shape = MaskShape::Rect;
            m.x = 0.0; m.y = 0.38; m.w = 1.0; m.h = 0.24;
            m.feather = 0.01;
            break;
    }
    m.invert = false;
    m.opacity = 1.0;
    m.points.clear();
    m.keys.clear();
}

void moveMaskCentre(Mask& m, double local, double cx, double cy) {
    cx = clamp01(cx);
    cy = clamp01(cy);
    if (m.keys.empty()) {
        m.x = cx - m.w * 0.5;
        m.y = cy - m.h * 0.5;
        return;
    }
    // With motion the drag writes the key at the playhead: the nearest key in
    // time follows the pointer, and a new one appears when there is none near.
    int best = -1;
    double bestD = 1e9;
    for (int i = 0; i < (int)m.keys.size(); ++i) {
        double d = std::fabs(m.keys[i].t - local);
        if (d < bestD) {
            bestD = d;
            best = i;
        }
    }
    if (best >= 0 && bestD < 0.12) {
        m.keys[best].x = cx;
        m.keys[best].y = cy;
    } else {
        MaskKey k;
        k.t = local;
        k.x = cx;
        k.y = cy;
        k.scale = 1.0;
        k.rotation = 0.0;
        m.keys.push_back(k);
        std::sort(m.keys.begin(), m.keys.end(),
                  [](const MaskKey& a, const MaskKey& b) { return a.t < b.t; });
    }
}

'''
s = s.replace(anchor, impl + anchor, 1)
open(p, 'w', encoding='utf-8').write(s)

# the App delegates, so there is one implementation
p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()
start = s.index('void App::setMaskCentre(Clip& c, double local, double cx, double cy) {')
end = s.index('// Puts a library pair on every selected clip')
s = s[:start] + '''void App::setMaskCentre(Clip& c, double local, double cx, double cy) {
    goby::moveMaskCentre(c.mask, local, cx, cy);
    dirty_ = true;
}

void App::applyMaskPreset(Clip& c, int preset) {
    goby::applyMaskPreset(c.mask, preset);
    exportStatus_ = "إعداد ماسك " + std::to_string(preset + 1);
    dirty_ = true;
}

''' + s[end:]
open(p, 'w', encoding='utf-8').write(s)
print('ok')

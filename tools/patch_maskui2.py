p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()

# ---- actions -------------------------------------------------------------
old = '''    } else if (action >= ActFadeLibFirst && action < ActFadeLibFirst + 32) {'''
new = '''    } else if (action >= ActMaskShapeFirst && action < ActMaskShapeFirst + 8) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            int which = action - ActMaskShapeFirst;
            c->mask.shape = (MaskShape)which;
            if (c->mask.shape == MaskShape::Polygon && c->mask.points.size() < 3) {
                // A pen shape starts as a hexagon the user then drags; an empty
                // polygon would mask nothing and look broken.
                c->mask.points.clear();
                for (int i = 0; i < 6; ++i) {
                    double a = 3.14159265358979 * 2.0 * i / 6.0;
                    MaskPoint pt;
                    pt.x = 0.5 + std::cos(a) * 0.22;
                    pt.y = 0.5 + std::sin(a) * 0.22;
                    c->mask.points.push_back(pt);
                }
            }
            exportStatus_ = "الماسك: " + std::to_string(which);
        }
    } else if (action >= ActMaskPresetFirst && action < ActMaskPresetFirst + 8) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            applyMaskPreset(*c, action - ActMaskPresetFirst);
        }
    } else if (action == ActMaskInvert) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            c->mask.invert = !c->mask.invert;
        }
    } else if (action == ActMaskKey) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            double local = std::max(0.0, std::min(c->duration, currentTime() - c->start));
            MaskKey k = maskAt(c->mask, local);
            k.t = local;
            c->mask.keys.push_back(k);
            std::sort(c->mask.keys.begin(), c->mask.keys.end(),
                      [](const MaskKey& a, const MaskKey& b) { return a.t < b.t; });
            exportStatus_ = "مفتاح ماسك عند " + std::to_string((int)local) + " ث";
        }
    } else if (action == ActMaskClearKeys) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            c->mask.keys.clear();
        }
    } else if (action >= ActFadeLibFirst && action < ActFadeLibFirst + 32) {'''
assert old in s
s = s.replace(old, new, 1)

# ---- helpers -------------------------------------------------------------
old = '''// Puts a library pair on every selected clip'''
new = '''void App::setMaskCentre(Clip& c, double local, double cx, double cy) {
    cx = std::max(0.0, std::min(1.0, cx));
    cy = std::max(0.0, std::min(1.0, cy));
    if (c.mask.keys.empty()) {
        c.mask.x = cx - c.mask.w * 0.5;
        c.mask.y = cy - c.mask.h * 0.5;
        dirty_ = true;
        return;
    }
    // With motion the drag writes the key at the playhead: the nearest key in
    // time follows the pointer, and a new one appears when there is none near.
    int best = -1;
    double bestD = 1e9;
    for (int i = 0; i < (int)c.mask.keys.size(); ++i) {
        double d = std::fabs(c.mask.keys[i].t - local);
        if (d < bestD) {
            bestD = d;
            best = i;
        }
    }
    if (best >= 0 && bestD < 0.12) {
        c.mask.keys[best].x = cx;
        c.mask.keys[best].y = cy;
    } else {
        MaskKey k;
        k.t = local;
        k.x = cx;
        k.y = cy;
        k.scale = 1.0;
        k.rotation = 0.0;
        c.mask.keys.push_back(k);
        std::sort(c.mask.keys.begin(), c.mask.keys.end(),
                  [](const MaskKey& a, const MaskKey& b) { return a.t < b.t; });
    }
    dirty_ = true;
}

void App::applyMaskPreset(Clip& c, int preset) {
    Mask& m = c.mask;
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
    exportStatus_ = "إعداد ماسك " + std::to_string(preset + 1);
    dirty_ = true;
}

// Puts a library pair on every selected clip'''
assert old in s
s = s.replace(old, new, 1)

# ---- drag: the mask owns a click inside it -------------------------------
old = '''            if (ev.y < L.timelineTop && ev.x >= previewFrame_[0] &&
                ev.x < previewFrame_[0] + previewFrame_[2] && ev.y >= previewFrame_[1] &&
                ev.y < previewFrame_[1] + previewFrame_[3]) {
                Clip* c = selectedClip();
                if (c && c->type != ClipType::Audio) {'''
new = '''            if (ev.y < L.timelineTop && ev.x >= previewFrame_[0] &&
                ev.x < previewFrame_[0] + previewFrame_[2] && ev.y >= previewFrame_[1] &&
                ev.y < previewFrame_[1] + previewFrame_[3]) {
                Clip* c = selectedClip();
                if (c && c->type != ClipType::Audio) {
                    // A click inside the mask moves the mask; outside it moves
                    // the whole layer, which is how the two stay separate.
                    if (c->mask.active()) {
                        double nx = (ev.x - previewFrame_[0]) / (double)previewFrame_[2];
                        double ny = (ev.y - previewFrame_[1]) / (double)previewFrame_[3];
                        MaskKey k = maskAt(c->mask, currentTime() - c->start);
                        double halfW = c->mask.w * 0.5 * k.scale;
                        double halfH = c->mask.h * 0.5 * k.scale;
                        if (std::fabs(nx - k.x) <= halfW && std::fabs(ny - k.y) <= halfH) {
                            pushUndo();
                            drag_ = Drag::MaskBox;
                            maskDragGrabX_ = nx - k.x;
                            maskDragGrabY_ = ny - k.y;
                            break;
                        }
                    }
                }
                if (c && c->type != ClipType::Audio) {'''
assert old in s
s = s.replace(old, new, 1)

old = '''                if (c && previewFrame_[2] > 0 && previewFrame_[3] > 0) {
                    c->posX = dragPosX_ + (ev.x - dragLayerX_) / (double)previewFrame_[2];
                    c->posY = dragPosY_ + (ev.y - dragLayerY_) / (double)previewFrame_[3];
                    dirty_ = true;
                }'''
new = '''                if (c && previewFrame_[2] > 0 && previewFrame_[3] > 0) {
                    c->posX = dragPosX_ + (ev.x - dragLayerX_) / (double)previewFrame_[2];
                    c->posY = dragPosY_ + (ev.y - dragLayerY_) / (double)previewFrame_[3];
                    dirty_ = true;
                }'''
assert old in s

# motion handler for the mask drag, next to the path-key one
old = '''                if (pc && pathKey_ >= 0 && pathKey_ < (int)pc->anim.size() && previewFrame_[2] > 0) {'''
new = '''                Clip* mc = selectedClip();
                if (drag_ == Drag::MaskBox && mc && previewFrame_[2] > 0 && previewFrame_[3] > 0) {
                    double nx = (ev.x - previewFrame_[0]) / (double)previewFrame_[2] - maskDragGrabX_;
                    double ny = (ev.y - previewFrame_[1]) / (double)previewFrame_[3] - maskDragGrabY_;
                    setMaskCentre(*mc, std::max(0.0, std::min(mc->duration, currentTime() - mc->start)),
                                  nx, ny);
                    break;
                }
                if (pc && pathKey_ >= 0 && pathKey_ < (int)pc->anim.size() && previewFrame_[2] > 0) {'''
assert old in s
s = s.replace(old, new, 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')

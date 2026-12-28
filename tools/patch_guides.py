p = '/workspace/goby-native/src/ui/App.h'
s = open(p).read()
s = s.replace("""    double dragStartPinX_ = 0.0, dragStartPinY_ = 0.0;""",
"""    double dragStartPinX_ = 0.0, dragStartPinY_ = 0.0;
    // Smart guides: where a line is being shown while a layer is dragged, in
    // screen pixels, and which one the layer snapped to. Cleared when the drag
    // ends, so nothing stays on the picture.
    int guideX_ = -1, guideY_ = -1;
    int guideKindX_ = 0, guideKindY_ = 0;   // 0 centre, 1 edge, 2 other layer
    int lastSnapCount_ = 0;""", 1)
s = s.replace("""    int previewFrameXForTest() const { return previewFrame_[0]; }""",
"""    int guideXForTest() const { return guideX_; }
    int lastSnapCountForTest() const { return lastSnapCount_; }
    int previewFrameXForTest() const { return previewFrame_[0]; }""", 1)
open(p, 'w').write(s)
print('h ok')

p = '/workspace/goby-native/src/ui/App.cpp'
s = open(p).read()

# a snapping helper, used by the move drag
anchor = """void App::drawTransformOverlay(Painter& p) {"""
add = """// Snaps a layer's centre to the canvas centre, its edges, and the centres of
// the other layers. Returns the position to use and leaves the guide lines for
// the overlay to draw.
void App::snapLayerPosition(double* px, double* py, const Clip* self) {
    const int ow = std::max(1, previewFrame_[2]);
    const int oh = std::max(1, previewFrame_[3]);
    const double tol = 8.0;
    guideX_ = guideY_ = -1;
    lastSnapCount_ = 0;
    auto tryX = [&](double cand, int kind) {
        if (std::fabs(*px - cand) * ow <= tol) {
            *px = cand;
            guideX_ = previewFrame_[0] + (int)std::lround(cand * ow);
            guideKindX_ = kind;
            ++lastSnapCount_;
            return true;
        }
        return false;
    };
    auto tryY = [&](double cand, int kind) {
        if (std::fabs(*py - cand) * oh <= tol) {
            *py = cand;
            guideY_ = previewFrame_[1] + (int)std::lround(cand * oh);
            guideKindY_ = kind;
            ++lastSnapCount_;
            return true;
        }
        return false;
    };
    // Canvas centre first, then the safe edges, then other layers.
    if (!tryX(0.5, 0)) { tryX(0.05, 1); }
    if (!tryY(0.5, 0)) { tryY(0.05, 1); }
    for (const auto& tr : model_.tracks) {
        for (const auto& other : tr.clips) {
            if (&other == self || other.type == ClipType::Audio) continue;
            if (!tryX(other.posX, 2)) tryX(other.posX, 2);
            if (!tryY(other.posY, 2)) tryY(other.posY, 2);
        }
    }
}

void App::drawTransformOverlay(Painter& p) {"""
assert s.count(anchor) == 1
s = s.replace(anchor, add, 1)

# draw the guides while dragging
old2 = """    const uint32_t line = rgb(0x6f, 0xb2, 0xe0);"""
new2 = """    // The guides only exist while a drag is running: they never stay on the
    // picture once the pointer is up.
    if (drag_ == Drag::LayerMove && (guideX_ >= 0 || guideY_ >= 0)) {
        const uint32_t gcol = rgb(0xf0, 0x9a, 0xd8);
        if (guideX_ >= 0) p.vline(guideX_, previewFrame_[1], previewFrame_[1] + previewFrame_[3], gcol);
        if (guideY_ >= 0) p.hline(previewFrame_[0], previewFrame_[0] + previewFrame_[2], guideY_, gcol);
    }
    const uint32_t line = rgb(0x6f, 0xb2, 0xe0);"""
assert s.count(old2) == 1
s = s.replace(old2, new2, 1)

# snap during the move
old3 = """                    c->posY = std::max(-0.5, std::min(1.5,
                        dragStartPosY_ + (double)(ev.y - (int)previewPanGrabY_) / (double)oh2));
                    dirty_ = true;"""
new3 = """                    c->posY = std::max(-0.5, std::min(1.5,
                        dragStartPosY_ + (double)(ev.y - (int)previewPanGrabY_) / (double)oh2));
                    if (!ev.shift) snapLayerPosition(&c->posX, &c->posY, c);
                    dirty_ = true;"""
assert s.count(old3) == 1
s = s.replace(old3, new3, 1)
open(p, 'w').write(s)
print('app ok')

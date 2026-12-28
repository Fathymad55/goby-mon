p = '/workspace/goby-native/src/ui/App.cpp'
s = open(p).read()

# 1. Draw the overlay right after the picture, inside the preview clip.
old = "            p.drawImageFit(previewBuf_.data(), fitW, fitH, ox, oy, ow, oh);"
new = """            p.drawImageFit(previewBuf_.data(), fitW, fitH, ox, oy, ow, oh);
            // The transform overlay: the box, its eight handles and the rotation
            // arm, drawn on the picture it belongs to.
            if (canvasTool_ == 0) drawTransformOverlay(p);"""
assert s.count(old) == 1
s = s.replace(old, new, 1)

# 2. Mouse press inside the picture with the select tool.
old2 = """            // The pan tool moves the view, never the clip: a drag inside the
            // picture slides what you see and leaves the project untouched."""
new2 = """            // The select tool works on the layer: a handle resizes or turns it,
            // a press inside moves it, a press elsewhere picks what is under it.
            if (canvasTool_ == 0 && previewFrame_[2] > 0 && ev.y >= previewFrame_[1] &&
                ev.y < previewFrame_[1] + previewFrame_[3] && ev.x >= previewFrame_[0] &&
                ev.x < previewFrame_[0] + previewFrame_[2]) {
                Clip* sel = selectedClip();
                int handle = sel ? hitLayerHandle(*sel, ev.x, ev.y) : -1;
                int cx0 = 0, cy0 = 0, hw0 = 0, hh0 = 0;
                double rot0 = 0.0;
                if (sel) layerBox(*sel, &cx0, &cy0, &hw0, &hh0, &rot0);
                if (sel && handle >= 0) {
                    pushUndo();
                    layerHandle_ = handle;
                    dragStartPosX_ = sel->posX;
                    dragStartPosY_ = sel->posY;
                    dragStartScale_ = sel->scale;
                    dragStartRot_ = sel->rotation;
                    dragStartDist_ = std::hypot((double)(ev.x - cx0), (double)(ev.y - cy0));
                    dragStartAngle_ = std::atan2((double)(ev.y - cy0), (double)(ev.x - cx0));
                    drag_ = handle == 8 ? Drag::LayerRotate : Drag::LayerScale;
                    return;
                }
                if (sel && pointInLayer(*sel, ev.x, ev.y)) {
                    pushUndo();
                    dragStartPosX_ = sel->posX;
                    dragStartPosY_ = sel->posY;
                    previewPanGrabX_ = ev.x;
                    previewPanGrabY_ = ev.y;
                    drag_ = Drag::LayerMove;
                    return;
                }
                if (clipUnderPreviewPoint(ev.x, ev.y) != nullptr) {
                    dirty_ = true;
                    return;
                }
            }
            // The pan tool moves the view, never the clip: a drag inside the
            // picture slides what you see and leaves the project untouched."""
assert s.count(old2) == 1
s = s.replace(old2, new2, 1)

# 3. The three transform drags.
old3 = """            } else if (drag_ == Drag::PreviewPan) {"""
new3 = """            } else if (drag_ == Drag::LayerMove) {
                if (Clip* c = selectedClip()) {
                    const int ow2 = std::max(1, previewFrame_[2]);
                    const int oh2 = std::max(1, previewFrame_[3]);
                    c->posX = std::max(-0.5, std::min(1.5,
                        dragStartPosX_ + (double)(ev.x - (int)previewPanGrabX_) / (double)ow2));
                    c->posY = std::max(-0.5, std::min(1.5,
                        dragStartPosY_ + (double)(ev.y - (int)previewPanGrabY_) / (double)oh2));
                    dirty_ = true;
                }
            } else if (drag_ == Drag::LayerScale) {
                if (Clip* c = selectedClip()) {
                    int cx2, cy2, hw2, hh2;
                    double rot2;
                    layerBox(*c, &cx2, &cy2, &hw2, &hh2, &rot2);
                    double d = std::hypot((double)(ev.x - cx2), (double)(ev.y - cy2));
                    if (dragStartDist_ > 4.0) {
                        c->scale = std::max(0.05, std::min(8.0,
                            dragStartScale_ * (d / dragStartDist_)));
                        dirty_ = true;
                    }
                }
            } else if (drag_ == Drag::LayerRotate) {
                if (Clip* c = selectedClip()) {
                    int cx2, cy2, hw2, hh2;
                    double rot2;
                    layerBox(*c, &cx2, &cy2, &hw2, &hh2, &rot2);
                    double a = std::atan2((double)(ev.y - cy2), (double)(ev.x - cx2));
                    c->rotation = dragStartRot_ + (a - dragStartAngle_) * 180.0 / 3.14159265358979;
                    dirty_ = true;
                }
            } else if (drag_ == Drag::PreviewPan) {"""
assert s.count(old3) == 1
s = s.replace(old3, new3, 1)

open(p, 'w').write(s)
print('wired')

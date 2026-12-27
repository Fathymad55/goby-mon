p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()

anchor = '''                    pushUndo();
                    if (std::abs(ev.x - leftX) <= 6) {
                        drag_ = Drag::TrimLeft;'''
assert anchor in s
new = '''                    pushUndo();
                    // The envelope strips and the fade handles own their part of
                    // the clip, so a drag on a pan point never also moves the clip.
                    {
                        int lanesTop2 = L.timelineTop + L.rulerH;
                        int ty2 = lanesTop2 + track * trackH_ - laneScrollY_;
                        int cy2 = ty2 + 4, ch2 = trackH_ - 10;
                        int x0c = xAtTime(hit->start);
                        int cw2 = std::max(6, xAtTime(hit->start + hit->duration) - x0c);
                        if (!hit->locked) {
                            if (ev.y >= cy2 && ev.y < cy2 + 14) {
                                if (std::abs(ev.x - x0c) <= 10) {
                                    fadeDrag_ = 1;
                                    break;
                                }
                                if (std::abs(ev.x - (x0c + cw2)) <= 10) {
                                    fadeDrag_ = 2;
                                    break;
                                }
                            }
                            EnvDrag kind = EnvDrag::None;
                            int pt = -1;
                            if (clipEnvelopeHit(*hit, x0c, cy2, cw2, ch2, ev.x, ev.y, &kind, &pt)) {
                                envDrag_ = kind;
                                envTrack_ = track;
                                envClip_ = idx;
                                envPoint_ = pt;
                                if (pt < 0) {
                                    // A click with no point under it puts one there,
                                    // at the height it was clicked.
                                    double local = (ev.x - x0c) / std::max(1.0, zoom_);
                                    local = std::max(0.0, std::min(hit->duration, local));
                                    EnvBands bands = envBandsFor(cy2, ch2, showVolStrip_,
                                                                 showPanStrip_, showSpeedStrip_);
                                    int band = kind == EnvDrag::Volume ? 0
                                               : (kind == EnvDrag::Pan ? 1 : 2);
                                    double v = envValueFromY(band, ev.y, bands.y[band],
                                                             bands.h[band]);
                                    if (kind == EnvDrag::Volume) {
                                        hit->volKeys.push_back({local, v});
                                        std::sort(hit->volKeys.begin(), hit->volKeys.end(),
                                                  [](const VolKey& a, const VolKey& b) {
                                                      return a.t < b.t;
                                                  });
                                        for (size_t k = 0; k < hit->volKeys.size(); ++k)
                                            if (std::fabs(hit->volKeys[k].t - local) < 1e-6)
                                                envPoint_ = (int)k;
                                    } else if (kind == EnvDrag::Pan) {
                                        hit->panKeys.push_back({local, v});
                                        std::sort(hit->panKeys.begin(), hit->panKeys.end(),
                                                  [](const PanKey& a, const PanKey& b) {
                                                      return a.t < b.t;
                                                  });
                                        for (size_t k = 0; k < hit->panKeys.size(); ++k)
                                            if (std::fabs(hit->panKeys[k].t - local) < 1e-6)
                                                envPoint_ = (int)k;
                                    } else {
                                        hit->speedKeys.push_back({local, v});
                                        std::sort(hit->speedKeys.begin(), hit->speedKeys.end(),
                                                  [](const SpeedKey& a, const SpeedKey& b) {
                                                      return a.t < b.t;
                                                  });
                                        for (size_t k = 0; k < hit->speedKeys.size(); ++k)
                                            if (std::fabs(hit->speedKeys[k].t - local) < 1e-6)
                                                envPoint_ = (int)k;
                                    }
                                }
                                break;
                            }
                        }
                    }
                    if (std::abs(ev.x - leftX) <= 6) {
                        drag_ = Drag::TrimLeft;'''
s = s.replace(anchor, new, 1)

# MouseMove: drag an envelope point or a fade handle.
anchor2 = '''            if (drag_ == Drag::Slider) {'''
assert anchor2 in s
move = '''            if (envDrag_ != EnvDrag::None && envPoint_ >= 0 && envTrack_ >= 0 &&
                envTrack_ < (int)model_.tracks.size()) {
                auto& clips = model_.tracks[envTrack_].clips;
                if (envClip_ >= 0 && envClip_ < (int)clips.size()) {
                    Clip& c2 = clips[envClip_];
                    Layout L2 = layout();
                    int lanesTop3 = L2.timelineTop + L2.rulerH;
                    int ty3 = lanesTop3 + envTrack_ * trackH_ - laneScrollY_;
                    int cy3 = ty3 + 4, ch3 = trackH_ - 10;
                    int x0c = xAtTime(c2.start);
                    int cw3 = std::max(6, xAtTime(c2.start + c2.duration) - x0c);
                    EnvBands bands = envBandsFor(cy3, ch3, showVolStrip_, showPanStrip_,
                                                 showSpeedStrip_);
                    int band = envDrag_ == EnvDrag::Volume ? 0 : (envDrag_ == EnvDrag::Pan ? 1 : 2);
                    double local = (ev.x - x0c) / std::max(1.0, zoom_);
                    local = std::max(0.0, std::min(c2.duration, local));
                    double v = envValueFromY(band, ev.y, bands.y[band], bands.h[band]);
                    if (envDrag_ == EnvDrag::Volume && envPoint_ < (int)c2.volKeys.size()) {
                        c2.volKeys[envPoint_].t = local;
                        c2.volKeys[envPoint_].gain = v;
                    } else if (envDrag_ == EnvDrag::Pan && envPoint_ < (int)c2.panKeys.size()) {
                        c2.panKeys[envPoint_].t = local;
                        c2.panKeys[envPoint_].pan = v;
                    } else if (envDrag_ == EnvDrag::Speed && envPoint_ < (int)c2.speedKeys.size()) {
                        c2.speedKeys[envPoint_].t = local;
                        c2.speedKeys[envPoint_].speed = std::max(0.1, std::min(8.0, v));
                    }
                    dirty_ = true;
                    break;
                }
            }
            if (fadeDrag_ != 0) {
                if (Clip* c2 = selectedClip()) {
                    double t2 = timeAtX(ev.x);
                    if (fadeDrag_ == 1)
                        c2->fadeIn = std::max(0.0, std::min(c2->duration, t2 - c2->start));
                    else
                        c2->fadeOut = std::max(0.0,
                                               std::min(c2->duration, c2->start + c2->duration - t2));
                    dirty_ = true;
                    break;
                }
            }
            if (drag_ == Drag::Slider) {'''
s = s.replace(anchor2, move, 1)

# MouseUp clears both drags.
anchor3 = '''        case InputEvent::MouseUp:'''
assert anchor3 in s
s = s.replace(anchor3, '''        case InputEvent::MouseUp:
            envDrag_ = EnvDrag::None;
            envPoint_ = -1;
            fadeDrag_ = 0;''', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')

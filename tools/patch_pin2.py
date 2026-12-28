p = '/workspace/goby-native/src/ui/Compositor.cpp'
s = open(p).read()

# 1. the fast blit cannot know about a pinned quad
old = """        c.rotation == 0.0 && c.cropL <= 0.0001 && c.cropR <= 0.0001 && c.cropT <= 0.0001 &&
        c.cropB <= 0.0001 &&"""
new = """        c.rotation == 0.0 && c.cropL <= 0.0001 && c.cropR <= 0.0001 && c.cropT <= 0.0001 &&
        c.cropB <= 0.0001 && !c.pinActive() &&"""
assert s.count(old) == 1
s = s.replace(old, new, 1)

# 2. the quad and its inverse, and the loop covering the quad's box
old2 = """    int x0 = std::max(0, (int)std::floor(left)), x1 = std::min(w, (int)std::ceil(left + drawW));
    int y0 = std::max(0, (int)std::floor(top)), y1 = std::min(h, (int)std::ceil(top + drawH));"""
new2 = """    int x0 = std::max(0, (int)std::floor(left)), x1 = std::min(w, (int)std::ceil(left + drawW));
    int y0 = std::max(0, (int)std::floor(top)), y1 = std::min(h, (int)std::ceil(top + drawH));

    // Corner pin: the four corners become a quad and every pixel is found
    // through the inverse of the square-to-quad map, so the picture is warped
    // in perspective rather than cropped or scaled.
    double pinInv[3][3] = {{0}};
    bool pinOn = false;
    if (c.pinActive()) {
        const double qx[4] = {left + c.pin[0] * w, left + drawW + c.pin[2] * w,
                              left + drawW + c.pin[4] * w, left + c.pin[6] * w};
        const double qy[4] = {top + c.pin[1] * h, top + c.pin[3] * h,
                              top + drawH + c.pin[5] * h, top + drawH + c.pin[7] * h};
        QuadMap fwd = squareToQuad(qx, qy);
        pinOn = fwd.invert(pinInv);
        if (pinOn) {
            const double minX = std::min(std::min(qx[0], qx[1]), std::min(qx[2], qx[3]));
            const double maxX = std::max(std::max(qx[0], qx[1]), std::max(qx[2], qx[3]));
            const double minY = std::min(std::min(qy[0], qy[1]), std::min(qy[2], qy[3]));
            const double maxY = std::max(std::max(qy[0], qy[1]), std::max(qy[2], qy[3]));
            x0 = std::max(0, (int)std::floor(minX));
            x1 = std::min(w, (int)std::ceil(maxX));
            y0 = std::max(0, (int)std::floor(minY));
            y1 = std::min(h, (int)std::ceil(maxY));
        }
    }"""
assert s.count(old2) == 1
s = s.replace(old2, new2, 1)

# 3. the per-pixel source position
old3 = """            double dx = x + 0.5 - (left + drawW / 2.0);
            double dy = y + 0.5 - (top + drawH / 2.0);
            double rx = dx * cosR - dy * sinR + drawW / 2.0;
            double ry = dx * sinR + dy * cosR + drawH / 2.0;
            if (rx < 0 || ry < 0 || rx >= drawW || ry >= drawH) continue;"""
new3 = """            double rx, ry;
            if (pinOn) {
                const double X = x + 0.5, Y = y + 0.5;
                const double ww = pinInv[2][0] * X + pinInv[2][1] * Y + pinInv[2][2];
                if (std::fabs(ww) < 1e-9) continue;
                const double u = (pinInv[0][0] * X + pinInv[0][1] * Y + pinInv[0][2]) / ww;
                const double v = (pinInv[1][0] * X + pinInv[1][1] * Y + pinInv[1][2]) / ww;
                if (u < 0.0 || u > 1.0 || v < 0.0 || v > 1.0) continue;
                rx = u * drawW;
                ry = v * drawH;
            } else {
                const double dx = x + 0.5 - (left + drawW / 2.0);
                const double dy = y + 0.5 - (top + drawH / 2.0);
                rx = dx * cosR - dy * sinR + drawW / 2.0;
                ry = dx * sinR + dy * cosR + drawH / 2.0;
                if (rx < 0 || ry < 0 || rx >= drawW || ry >= drawH) continue;
            }"""
assert s.count(old3) == 1
s = s.replace(old3, new3, 1)
open(p, 'w').write(s)
print('pin render ok')

# --- project: its own line, like the crop -----------------------------------
p = '/workspace/goby-native/src/core/Project.cpp'
s = open(p).read()
anchor = '''            if (c.type == ClipType::Chart) {'''
add = '''            if (c.pinActive())
                f << "pin\\t" << num(c.pin[0]) << "\\t" << num(c.pin[1]) << "\\t" << num(c.pin[2])
                  << "\\t" << num(c.pin[3]) << "\\t" << num(c.pin[4]) << "\\t" << num(c.pin[5])
                  << "\\t" << num(c.pin[6]) << "\\t" << num(c.pin[7]) << "\\n";
''' + anchor
assert s.count(anchor) == 1
s = s.replace(anchor, add, 1)

old4 = '''        } else if (parts[0] == "crop" && parts.size() >= 5 && !loaded.tracks.empty() &&'''
new4 = '''        } else if (parts[0] == "pin" && parts.size() >= 9 && !loaded.tracks.empty() &&
                   !loaded.tracks.back().clips.empty()) {
            Clip& pc = loaded.tracks.back().clips.back();
            for (int k = 0; k < 8; ++k) pc.pin[k] = atof(parts[(size_t)k + 1].c_str());
        } else if (parts[0] == "crop" && parts.size() >= 5 && !loaded.tracks.empty() &&'''
assert s.count(old4) == 1
s = s.replace(old4, new4, 1)
open(p, 'w').write(s)
print('pin project ok')

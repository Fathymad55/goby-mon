p = 'src/ui/Compositor.cpp'
s = open(p, encoding='utf-8').read()

# the grade's old rectangle no longer decides anything: the mask owns it
s = s.replace('''           g.maskW <= 0.0 && g.lutPath.empty() && g.lumaKey <= 0.001 &&''',
              '''           g.lutPath.empty() && g.lumaKey <= 0.001 &&''', 1)

old_rect = '''            // Rectangular mask with feather.
            if (g.maskW > 0.0 && g.maskH > 0.0) {
                double nx2 = (double)x / w, ny2 = (double)y / h;
                double insideX = std::min(nx2 - g.maskX, g.maskX + g.maskW - nx2);
                double insideY = std::min(ny2 - g.maskY, g.maskY + g.maskH - ny2);
                double inside = std::min(insideX, insideY);
                if (inside < 0.0) continue;
                if (inside < g.maskFeather && g.maskFeather > 1e-4) {
                    double k = inside / g.maskFeather;
                    uint32_t under = p.buffer()[(size_t)y * w + x];
                    s = rgb((int)(((s >> 16) & 255) * k + ((under >> 16) & 255) * (1 - k)),
                            (int)(((s >> 8) & 255) * k + ((under >> 8) & 255) * (1 - k)),
                            (int)((s & 255) * k + (under & 255) * (1 - k)));
                }
            }

'''
assert old_rect in s
s = s.replace(old_rect, '', 1)

# the mask multiplies the clip's own coverage, whatever the clip draws
old_alpha = '''            putPixel(p, (size_t)y * w + x, s, a255, c.blend);'''
assert old_alpha in s
s = s.replace(old_alpha, '''            int a = a255;
            if (maskOn) a = (int)(a * maskCoverage(c.mask, (double)x / w, (double)y / h,
                                                  t - c.start));
            if (a <= 0) continue;
            putPixel(p, (size_t)y * w + x, s, a, c.blend);''', 1)

# the two layer paths (text and chart) cut the layer the same way
old_comp = '''            int eff = a255 * cov / 255;
            putPixel(p, (size_t)y * w + x, s, eff, blendMode);'''
assert old_comp in s
s = s.replace(old_comp, '''            int eff = a255 * cov / 255;
            if (mask != nullptr) {
                eff = (int)(eff * maskCoverage(*mask, (double)x / w, (double)y / h, maskLocal));
                if (eff <= 0) continue;
            }
            putPixel(p, (size_t)y * w + x, s, eff, blendMode);''', 1)

# compositeLayer takes the clip's mask, so text and charts are cut too
s = s.replace('''void Compositor::compositeLayer(Painter& p, int w, int h, int a255, int blendMode,
                                int maskType, double maskP) {''',
'''void Compositor::compositeLayer(Painter& p, int w, int h, int a255, int blendMode,
                                int maskType, double maskP, const Mask* mask, double maskLocal) {''', 1)

# every call site inside drawClip hands over the clip's own mask
s = s.replace('compositeLayer(p, w, h, a255, c.blend, maskType, maskP);',
              'compositeLayer(p, w, h, a255, c.blend, maskType, maskP,\n                       c.mask.active() ? &c.mask : nullptr, t - c.start);', 1)
open(p, 'w', encoding='utf-8').write(s)

p = 'src/ui/Compositor.h'
s = open(p, encoding='utf-8').read()
s = s.replace('''    void compositeLayer(Painter& p, int w, int h, int a255, int blendMode, int maskType,
                        double maskP);''',
'''    void compositeLayer(Painter& p, int w, int h, int a255, int blendMode, int maskType,
                        double maskP, const Mask* mask = nullptr, double maskLocal = 0.0);''', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')

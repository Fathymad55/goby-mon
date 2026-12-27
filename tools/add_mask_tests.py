p = 'src/main.cpp'
s = open(p, encoding='utf-8').read()
anchor = '''    printf("\\n%d checks failed\\n", failures);'''
assert anchor in s

block = r'''    // --- the mask: shapes, feather, the pen, and its own motion ------------
    {
        goby::Mask rect;
        rect.shape = goby::MaskShape::Rect;
        rect.x = 0.25; rect.y = 0.25; rect.w = 0.5; rect.h = 0.5; rect.feather = 0.1;
        double centre = goby::maskCoverage(rect, 0.5, 0.5, 0.0);
        double outside = goby::maskCoverage(rect, 0.05, 0.5, 0.0);
        double atEdge = goby::maskCoverage(rect, 0.25 + 0.05, 0.5, 0.0);
        rect.feather = 0.0;
        double hardEdge = goby::maskCoverage(rect, 0.25 + 0.05, 0.5, 0.0);
        rect.invert = true;
        double inverted = goby::maskCoverage(rect, 0.05, 0.5, 0.0);
        char mdet[180];
        snprintf(mdet, sizeof mdet, "centre %.2f, outside %.2f, feathered edge %.2f, hard %.2f, inverted %.2f",
                 centre, outside, atEdge, hardEdge, inverted);
        check(centre > 0.99 && outside < 0.01 && atEdge > 0.3 && atEdge < 0.7 &&
                  hardEdge > 0.99 && inverted > 0.99,
              "a rectangle mask keeps the middle, feathers its edge and can invert", mdet);

        goby::Mask ell;
        ell.shape = goby::MaskShape::Ellipse;
        ell.x = 0.25; ell.y = 0.25; ell.w = 0.5; ell.h = 0.5; ell.feather = 0.0;
        double ellCentre = goby::maskCoverage(ell, 0.5, 0.5, 0.0);
        double ellCorner = goby::maskCoverage(ell, 0.27, 0.27, 0.0);
        char edet[140];
        snprintf(edet, sizeof edet, "centre %.2f, corner of the box %.2f", ellCentre, ellCorner);
        check(ellCentre > 0.99 && ellCorner < 0.01,
              "an ellipse mask keeps its middle and drops the corners of its box", edet);

        goby::Mask poly;
        poly.shape = goby::MaskShape::Polygon;
        poly.feather = 0.0;
        poly.points = {{0.2, 0.8}, {0.8, 0.8}, {0.5, 0.2}};
        double polyIn = goby::maskCoverage(poly, 0.5, 0.7, 0.0);
        double polyOut = goby::maskCoverage(poly, 0.22, 0.25, 0.0);
        char pdet[140];
        snprintf(pdet, sizeof pdet, "inside %.2f, outside %.2f, %zu points", polyIn, polyOut,
                 poly.points.size());
        check(polyIn > 0.99 && polyOut < 0.01 && poly.points.size() == 3,
              "a pen mask keeps the inside of its points", pdet);

        // Its own motion: the mask glides between its keys.
        goby::Mask moving;
        moving.shape = goby::MaskShape::Rect;
        moving.x = 0.0; moving.y = 0.0; moving.w = 0.2; moving.h = 1.0;
        moving.feather = 0.0;
        goby::MaskKey k0, k1;
        k0.t = 0.0; k0.x = 0.2; k0.y = 0.5;
        k1.t = 2.0; k1.x = 0.8; k1.y = 0.5;
        moving.keys = {k0, k1};
        goby::MaskKey mid = goby::maskAt(moving, 1.0);
        double atOld = goby::maskCoverage(moving, 0.2, 0.5, 0.0);
        double atNew = goby::maskCoverage(moving, 0.2, 0.5, 2.0);
        double atMid = goby::maskCoverage(moving, 0.2, 0.5, 1.0);
        char kdet[160];
        snprintf(kdet, sizeof kdet, "mid x %.2f, coverage at 0.2: start %.2f, mid %.2f, end %.2f",
                 mid.x, atOld, atMid, atNew);
        check(std::fabs(mid.x - 0.5) < 0.02 && atOld > 0.99 && atMid < 0.01 && atNew < 0.01,
              "a mask with keys glides from one key to the next", kdet);

        // A masked clip is cut in the picture, and the same mask cuts a chart.
        goby::Font mf;
        goby::TextShaper ms;
        std::string mArR = goby::findAsset("fonts/NotoKufiArabic-Regular.ttf");
        std::string mArB = goby::findAsset("fonts/NotoKufiArabic-Bold.ttf");
        std::string mLaR = goby::findAsset("fonts/DejaVuSans.ttf");
        std::string mLaB = goby::findAsset("fonts/DejaVuSans-Bold.ttf");
        if (mArR.empty()) mArR = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf";
        if (mArB.empty()) mArB = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf";
        if (mLaR.empty()) mLaR = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
        if (mLaB.empty()) mLaB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
        mf.load(mArR, mArB, mLaR, mLaB);
        ms.setFont(&mf);
        const int MW = 320, MH = 180;
        auto litSides = [&](const goby::TimelineModel& mm) {
            std::vector<uint32_t> buf((size_t)MW * MH, 0xff000000u);
            goby::Painter mp(buf.data(), MW, MH);
            mp.setFont(&mf);
            mp.setShaper(&ms);
            goby::Compositor mc;
            mc.render(mm, 1.0, mp, MW, MH, 30.0);
            int leftLit = 0, rightLit = 0;
            for (int y = 0; y < MH; ++y)
                for (int x = 0; x < MW; ++x) {
                    if ((buf[(size_t)y * MW + x] & 0x00ffffffu) == 0) continue;
                    if (x < MW / 2) ++leftLit;
                    else ++rightLit;
                }
            return std::make_pair(leftLit, rightLit);
        };
        goby::TimelineModel maskedChart;
        maskedChart.tracks.push_back(goby::Track());
        maskedChart.addChartClip(0, 0.0, 4.0, goby::demoChart());
        auto unmasked = litSides(maskedChart);
        maskedChart.tracks[0].clips[0].mask.shape = goby::MaskShape::Rect;
        maskedChart.tracks[0].clips[0].mask.x = 0.0;
        maskedChart.tracks[0].clips[0].mask.y = 0.0;
        maskedChart.tracks[0].clips[0].mask.w = 0.5;
        maskedChart.tracks[0].clips[0].mask.h = 1.0;
        maskedChart.tracks[0].clips[0].mask.feather = 0.0;
        auto masked = litSides(maskedChart);
        char cdet[180];
        snprintf(cdet, sizeof cdet, "before %d/%d, after %d/%d (left/right)",
                 unmasked.first, unmasked.second, masked.first, masked.second);
        check(unmasked.second > 500 && masked.second == 0 && masked.first > 500,
              "a mask cuts a chart layer as well as footage", cdet);

        // And it is saved with the project, points and keys included.
        std::string mpath = "/tmp/goby-mask-test.goby";
        std::string merr;
        goby::TimelineModel reloadedMask;
        bool savedM = goby::saveProject(maskedChart, mpath, &merr);
        bool loadedM = goby::loadProject(mpath, reloadedMask, &merr);
        const goby::Mask* backMask = (!reloadedMask.tracks.empty() && !reloadedMask.tracks[0].clips.empty())
                                          ? &reloadedMask.tracks[0].clips[0].mask
                                          : nullptr;
        char sdet[160];
        snprintf(sdet, sizeof sdet, "saved %d, loaded %d, shape %d, w %.2f, feather %.3f",
                 (int)savedM, (int)loadedM, backMask ? (int)backMask->shape : -1,
                 backMask ? backMask->w : -1.0, backMask ? backMask->feather : -1.0);
        check(backMask && backMask->shape == goby::MaskShape::Rect &&
                  std::fabs(backMask->w - 0.5) < 1e-6,
              "the mask is saved with the project", sdet);
    }

'''
s = s.replace(anchor, block + anchor, 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')

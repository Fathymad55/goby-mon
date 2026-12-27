p = 'src/main.cpp'
s = open(p, encoding='utf-8').read()
anchor = '''    printf("\\n%d checks failed\\n", failures);'''
assert anchor in s

block = r'''    // --- the fade shelf, the wrapped chart label and the group mix ---------
    {
        std::vector<goby::FadePreset> shelf = goby::defaultFadePresets();
        int soundSide = 0, pictureSide = 0;
        for (const auto& fp : shelf) (fp.audio ? soundSide : pictureSide)++;
        std::string libPath = "/tmp/goby-fade-lib-test.txt";
        std::vector<goby::FadePreset> reloaded;
        bool savedLib = goby::saveFadePresets(libPath, shelf);
        bool loadedLib = goby::loadFadePresets(libPath, reloaded);
        bool sameLib = loadedLib && reloaded.size() == shelf.size() &&
                       reloaded.back().name == shelf.back().name &&
                       std::fabs(reloaded.back().in - shelf.back().in) < 1e-6 &&
                       std::fabs(reloaded.back().out - shelf.back().out) < 1e-6 &&
                       reloaded.back().curve == shelf.back().curve &&
                       reloaded.back().audio == shelf.back().audio;
        std::vector<goby::FadePreset> untouched = shelf;
        bool missingOk = !goby::loadFadePresets("/tmp/goby-fade-lib-does-not-exist.txt", untouched) &&
                         untouched.size() == shelf.size();
        char ldet[180];
        snprintf(ldet, sizeof ldet, "%d sound, %d picture, saved %d, reloaded %zu, kept %zu",
                 soundSide, pictureSide, (int)savedLib, reloaded.size(), untouched.size());
        check(soundSide == 4 && pictureSide == 4 && savedLib && sameLib && missingOk,
              "the fade shelf has a sound side and a picture side and keeps what is saved", ldet);

        // A saved pair lands on the clip with both ends inside it.
        goby::Clip fc;
        fc.duration = 2.0;
        goby::FadePreset longPair{"طويل", true, 3.0, 1.0, goby::FadeCurve::SCurve};
        goby::applyFadeTo(fc, longPair);
        char fdet2[140];
        snprintf(fdet2, sizeof fdet2, "in %.2f out %.2f curve %d/%d", fc.fadeIn, fc.fadeOut,
                 (int)fc.fadeInCurve, (int)fc.fadeOutCurve);
        check(std::fabs(fc.fadeIn - 1.0) < 1e-6 && std::fabs(fc.fadeOut - 1.0) < 1e-6 &&
                  fc.fadeInCurve == goby::FadeCurve::SCurve &&
                  fc.fadeOutCurve == goby::FadeCurve::SCurve,
              "a library fade stops at half the clip and sets both shapes", fdet2);
    }

    // The group as one element: opacity and mix on the set, not on each clip.
    {
        goby::Font gf;
        goby::TextShaper gs;
        std::string gArR = goby::findAsset("fonts/NotoKufiArabic-Regular.ttf");
        std::string gArB = goby::findAsset("fonts/NotoKufiArabic-Bold.ttf");
        std::string gLaR = goby::findAsset("fonts/DejaVuSans.ttf");
        std::string gLaB = goby::findAsset("fonts/DejaVuSans-Bold.ttf");
        if (gArR.empty()) gArR = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf";
        if (gArB.empty()) gArB = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf";
        if (gLaR.empty()) gLaR = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
        if (gLaB.empty()) gLaB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
        gf.load(gArR, gArB, gLaR, gLaB);
        gs.setFont(&gf);

        goby::Chart gchart = goby::demoChart();
        goby::TimelineModel gm;
        gm.tracks.push_back(goby::Track());
        gm.tracks.push_back(goby::Track());
        gm.tracks[0].name = "top";
        gm.tracks[1].name = "bottom";
        gm.addChartClip(1, 0.0, 4.0, gchart);
        gm.addChartClip(0, 0.0, 4.0, gchart);
        std::vector<std::string> ids = {gm.tracks[1].clips[0].id, gm.tracks[0].clips[0].id};
        int gid = gm.assignGroup(ids);

        const int GW = 320, GH = 180;
        auto renderGroup = [&](std::vector<uint32_t>& out) {
            out.assign((size_t)GW * GH, 0xff000000u);
            goby::Painter gp(out.data(), GW, GH);
            gp.setFont(&gf);
            gp.setShaper(&gs);
            goby::Compositor gc;
            gc.render(gm, 2.0, gp, GW, GH, 30.0);
        };
        auto brightness = [](const std::vector<uint32_t>& buf) {
            long sum = 0;
            int lit = 0;
            for (uint32_t px : buf) {
                int v = (int)((px >> 16) & 255) + (int)((px >> 8) & 255) + (int)(px & 255);
                if (v > 24) { sum += v; ++lit; }
            }
            return lit ? (double)sum / lit : 0.0;
        };

        std::vector<uint32_t> plain;
        renderGroup(plain);
        goby::GroupFx& neutral = gm.fxFor(gid);
        neutral.opacity = 1.0;
        neutral.blend = 0;
        std::vector<uint32_t> grouped;
        renderGroup(grouped);
        bool neutralSame = plain == grouped;

        gm.fxFor(gid).opacity = 0.5;
        std::vector<uint32_t> half;
        renderGroup(half);
        double bPlain = brightness(plain), bHalf = brightness(half);

        gm.fxFor(gid).opacity = 1.0;
        gm.fxFor(gid).blend = 2;   // multiply
        std::vector<uint32_t> mult;
        renderGroup(mult);
        double bMult = brightness(mult);

        char gdet[200];
        snprintf(gdet, sizeof gdet, "plain %.0f, half %.0f, multiply %.0f, neutral same %d",
                 bPlain, bHalf, bMult, (int)neutralSame);
        check(gid != 0 && bPlain > 20 && neutralSame && bHalf < bPlain * 0.75 && bMult < bPlain,
              "a group's opacity fades the set and its mix changes the set, not each clip", gdet);

        // The group's mix is saved with the project.
        std::string gPath = "/tmp/goby-group-test.goby";
        goby::TimelineModel reload;
        std::string gErr;
        bool savedG = goby::saveProject(gm, gPath, &gErr);
        bool loadedG = goby::loadProject(gPath, reload, &gErr);
        const goby::GroupFx* back = loadedG ? reload.findFx(gid) : nullptr;
        char gdet2[140];
        snprintf(gdet2, sizeof gdet2, "saved %d, loaded %d, opacity %.2f blend %d", (int)savedG,
                 (int)loadedG, back ? back->opacity : -1.0, back ? back->blend : -1);
        check(back && std::fabs(back->opacity - 1.0) < 1e-6 && back->blend == 2,
              "the group's own mix is saved with the project", gdet2);
    }

    // A label too wide for its slot wraps instead of being cut.
    {
        goby::Font lf;
        goby::TextShaper ls;
        std::string lArR = goby::findAsset("fonts/NotoKufiArabic-Regular.ttf");
        std::string lArB = goby::findAsset("fonts/NotoKufiArabic-Bold.ttf");
        std::string lLaR = goby::findAsset("fonts/DejaVuSans.ttf");
        std::string lLaB = goby::findAsset("fonts/DejaVuSans-Bold.ttf");
        if (lArR.empty()) lArR = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf";
        if (lArB.empty()) lArB = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf";
        if (lLaR.empty()) lLaR = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
        if (lLaB.empty()) lLaB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
        lf.load(lArR, lArB, lLaR, lLaB);
        ls.setFont(&lf);
        std::vector<uint32_t> wp((size_t)400 * 40, 0xff000000u);
        goby::Painter lpp(wp.data(), 400, 40);
        lpp.setFont(&lf);
        lpp.setShaper(&ls);
        auto shortOne = goby::wrapLabel(lpp, "قصير", 13, 200);
        auto longOne = goby::wrapLabel(lpp, "اسم طويل جدا لسلسلة فيديوهات افتكاسات", 13, 80);
        bool allThere = longOne.size() == 2 && !longOne[0].empty() && !longOne[1].empty();
        char wdet[140];
        snprintf(wdet, sizeof wdet, "short %zu line, long %zu lines (%zu + %zu chars)",
                 shortOne.size(), longOne.size(),
                 longOne.empty() ? 0 : longOne[0].size(), longOne.size() < 2 ? 0 : longOne[1].size());
        check(shortOne.size() == 1 && allThere, "a chart label that does not fit wraps to a second line",
              wdet);
    }

'''
s = s.replace(anchor, block + anchor, 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')

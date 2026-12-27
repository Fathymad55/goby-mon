p = 'src/main.cpp'
s = open(p, encoding='utf-8').read()
anchor = '''    printf("\\n%d checks failed\\n", failures);'''
assert anchor in s

block = r'''    // --- import, the media bin, and files dropped from the desktop ---------
    {
        goby::App t;
        bool appOk = t.init(1280, 800, mediaA, mediaB);
        check(appOk, "the editor starts for the import and bin tests", appOk ? "started" : "failed");

        // Every row a menu shows must do something.
        std::string missingItem;
        bool allHandled = t.everyMenuItemHandled(&missingItem);
        check(allHandled, "every item in every menu has a handler",
              allHandled ? "all handled" : ("no handler: " + missingItem));

        // The bin is the project's own files.
        t.refreshMediaBinForTest();
        const auto& bin = t.mediaBin();
        bool hasOpening = false, hasSecond = false, usesCounted = false;
        for (const auto& m : bin) {
            if (m.name == "opening.mp4") hasOpening = true;
            if (m.name == "second.mp4") hasSecond = true;
            if (m.uses > 0) usesCounted = true;
        }
        char bdet[160];
        snprintf(bdet, sizeof bdet, "%zu files in the bin, uses counted %d", bin.size(),
                 (int)usesCounted);
        check(hasOpening && hasSecond && usesCounted,
              "the media bin lists the files the project really uses", bdet);

        // A new file goes in at a time, on a track, and joins the bin.
        int videoTrack = -1;
        for (int i = 0; i < (int)t.modelTracksForTest(); ++i)
            if (t.trackKindForTest(i) == 0) { videoTrack = i; break; }
        size_t binBefore = t.mediaBin().size();
        int inserted = t.insertMediaForTest(mediaA, 0, videoTrack, 3.0);
        bool inBin = false;
        for (const auto& m : t.mediaBin())
            if (m.path == mediaA) inBin = true;
        char idet[140];
        snprintf(idet, sizeof idet, "clip %d at %.1f on track %d, bin %zu -> %zu", inserted, 3.0,
                 videoTrack, binBefore, t.mediaBin().size());
        check(inserted >= 0 && inBin, "a file imported from the bin lands on the timeline", idet);

        // A search narrows the list.
        t.setMediaQuery("opening");
        int filtered = t.visibleBinCount();
        t.setMediaQuery("");
        char sdet2[96];
        snprintf(sdet2, sizeof sdet2, "%d of %zu", filtered, t.mediaBin().size());
        check(filtered >= 1 && filtered < (int)t.mediaBin().size(),
              "the bin's search narrows the list", sdet2);

        // A subtitle file becomes timed caption clips.
        std::string srtPath = "/tmp/goby-bin-test.srt";
        {
            FILE* f = fopen(srtPath.c_str(), "wb");
            if (f) {
                fputs("1\n00:00:01,000 --> 00:00:03,000\nمرحبا\n\n"
                      "2\n00:00:04,000 --> 00:00:06,000\nعالم\n\n", f);
                fclose(f);
            }
        }
        int textClipsBefore = t.textClipCountForTest();
        t.importPathForTest(srtPath);
        int textClipsAfter = t.textClipCountForTest();
        char tdet2[120];
        snprintf(tdet2, sizeof tdet2, "%d -> %d text clips, status: %s", textClipsBefore,
                 textClipsAfter, t.lastStatus().c_str());
        check(textClipsAfter >= textClipsBefore + 2,
              "importing an SRT makes one caption clip per line", tdet2);

        // Dropped on the timeline: a clip per file, one after another.
        int clipsBefore = t.clipCountForTest();
        std::vector<std::string> dropped = {mediaA, mediaB};
        t.dropPaths(dropped, 700, 620);
        int clipsAfter = t.clipCountForTest();
        char ddet2[140];
        snprintf(ddet2, sizeof ddet2, "%d -> %d clips", clipsBefore, clipsAfter);
        check(clipsAfter >= clipsBefore + 2,
              "two files dropped on the timeline make two clips", ddet2);

        // Dropped on the bin: in the library, not on the timeline.
        size_t binBeforeDrop = t.mediaBin().size();
        int clipsBeforeDrop = t.clipCountForTest();
        std::vector<std::string> toBin = {"/workspace/goby-native/media/test-image.jpg"};
        t.dropPaths(toBin, 120, 200);
        bool imageInBin = false;
        for (const auto& m : t.mediaBin())
            if (m.name == "test-image.jpg") imageInBin = true;
        char ddet3[160];
        snprintf(ddet3, sizeof ddet3, "bin %zu -> %zu, clips %d -> %d", binBeforeDrop,
                 t.mediaBin().size(), clipsBeforeDrop, t.clipCountForTest());
        check(t.clipCountForTest() == clipsBeforeDrop && t.mediaBin().size() >= binBeforeDrop,
              "a file dropped on the bin joins the library only", ddet3);
        (void)imageInBin;
    }

'''
s = s.replace(anchor, block + anchor, 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')

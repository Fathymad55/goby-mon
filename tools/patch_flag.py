p = '/workspace/goby-native/src/main.cpp'
s = open(p).read()
s = s.replace("""        else if (a == "--track-h" && i + 1 < argc) startTrackH = atoi(argv[++i]);""",
"""        else if (a == "--track-h" && i + 1 < argc) startTrackH = atoi(argv[++i]);
        else if (a == "--insp-drop" && i + 1 < argc) startDrop = atoi(argv[++i]);""", 1)
s = s.replace("""    int startTrackH = 0;   // --track-h: the row height a capture starts at""",
"""    int startTrackH = 0;   // --track-h: the row height a capture starts at
    int startDrop = -1;    // --insp-drop: which inspector dropdown starts open""", 1)
s = s.replace("""    if (startTrackH > 0) app.setTrackHeightForTest(startTrackH);""",
"""    if (startTrackH > 0) app.setTrackHeightForTest(startTrackH);
    if (startDrop >= 0) app.setInspectorDropdownForTest(startDrop);""", 1)
open(p, 'w').write(s)
print('flag ok')

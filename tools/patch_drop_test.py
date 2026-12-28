p = '/workspace/goby-native/src/main.cpp'
s = open(p).read()
anchor = """                          "the handles move, resize and turn the layer, and undo puts it back",
                          tdet2);"""
add = anchor + """

                    // The inspector's tile grids are dropdowns now: closed they
                    // are one button each, open they list their items, and a
                    // choice applies and closes the list.
                    {
                        t.selectFirstClipForTest();
                        t.setInspectorDropdownForTest(-1);
                        t.drawnTextsForTest(1600, 900);
                        int closedItems = t.dropdownItemsForTest();
                        t.setInspectorDropdownForTest(2);   // the blend list
                        t.drawnTextsForTest(1600, 900);
                        int openItems = t.dropdownItemsForTest();
                        t.setInspectorDropdownForTest(-1);
                        t.drawnTextsForTest(1600, 900);
                        int closedAgain = t.dropdownItemsForTest();
                        char ddet[200];
                        snprintf(ddet, sizeof ddet, "closed %d buttons, open %d items, closed %d",
                                 closedItems, openItems, closedAgain);
                        check(closedItems == 3 && openItems == 3 + 17 && closedAgain == 3,
                              "the inspector shows three dropdowns, and one opens its full list",
                              ddet);
                    }"""
assert s.count(anchor) == 1
s = s.replace(anchor, add, 1)
open(p, 'w').write(s)
print('test ok')

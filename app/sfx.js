/* sfx.js — مكتبة مؤثرات حقيقية (تسجيلات CC0) مع ترخيص ومصدر ومؤلف لكل ملف. مفيش صوت مُصنّع. */
(function(){
 window.SFX = [
 {
  "id": "chain-rattle",
  "ar": "رنة سلسلة",
  "file": "assets/sfx/chain_rattle_keys_05.ogg",
  "dur": 0.57,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/100-cc0-metal-and-wood-sfx",
  "author": "rubberduck",
  "use": "نزول عنصر / رنة"
 },
 {
  "id": "chain-rattle-long",
  "ar": "رنة سلسلة طويلة",
  "file": "assets/sfx/chain_rattle_keys_06.ogg",
  "dur": 0.64,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/100-cc0-metal-and-wood-sfx",
  "author": "rubberduck",
  "use": "نزول عنصر"
 },
 {
  "id": "creak",
  "ar": "صرير",
  "file": "assets/sfx/swing_creak_01.ogg",
  "dur": 0.48,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/100-cc0-metal-and-wood-sfx",
  "author": "rubberduck",
  "use": "نهاية حركة / تمايل"
 },
 {
  "id": "creak-short",
  "ar": "صرير قصير",
  "file": "assets/sfx/swing_creak_02.ogg",
  "dur": 0.39,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/100-cc0-metal-and-wood-sfx",
  "author": "rubberduck",
  "use": "نهاية حركة"
 },
 {
  "id": "whoosh",
  "ar": "هوا",
  "file": "assets/sfx/spin_whoosh_air.ogg",
  "dur": 1.4,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/air-woosh-move",
  "author": "Almitory",
  "use": "دوران / انتقال"
 },
 {
  "id": "penwrite",
  "ar": "قلم بيكتب على ورق",
  "file": "assets/sfx/pen-writing-paper.ogg",
  "dur": 3.2,
  "licence": "Public domain",
  "src": "https://commons.wikimedia.org/wiki/File:Writing_with_inkpen.ogg",
  "author": "stephan (pdsounds.org pen01)",
  "use": "كتابة / أوترو"
 },
 {
  "id": "winch",
  "ar": "سلسلة تقيلة",
  "file": "assets/sfx/chain_heavy_winch.ogg",
  "dur": 1.81,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/chain-winch-sounds",
  "author": "bart",
  "use": "سحب / رفع تقيل"
 }
, {
  "id": "hammer-hit",
  "ar": "ضربة شاكوش",
  "file": "assets/sfx/hammer_01.ogg",
  "dur": 0.5,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/100-cc0-metal-and-wood-sfx",
  "author": "rubberduck",
  "use": "إمباكت / ضربة عند دخول عنصر"
 },
 {
  "id": "hammer-hit-2",
  "ar": "ضربة شاكوش قصيرة",
  "file": "assets/sfx/hammer_04.ogg",
  "dur": 0.26,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/100-cc0-metal-and-wood-sfx",
  "author": "rubberduck",
  "use": "إمباكت سريع / نقر قوي"
 },
 {
  "id": "keys-tap",
  "ar": "طقطقة كيبورد",
  "file": "assets/sfx/keys_01.ogg",
  "dur": 0.41,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/100-cc0-metal-and-wood-sfx",
  "author": "rubberduck",
  "use": "كتابة / نقر"
 },
 {
  "id": "door-open",
  "ar": "فتح باب",
  "file": "assets/sfx/door_open_01.ogg",
  "dur": 0.43,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/100-cc0-metal-and-wood-sfx",
  "author": "rubberduck",
  "use": "انتقال / كشف"
 },
 {
  "id": "metal-clang",
  "ar": "رنة معدن",
  "file": "assets/sfx/metal_sheet_02.ogg",
  "dur": 0.43,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/100-cc0-metal-and-wood-sfx",
  "author": "rubberduck",
  "use": "إمباكت معدني / تنبيه"
 },
 {
  "id": "wood-squeak",
  "ar": "صرير خشب",
  "file": "assets/sfx/wood_squeak_02.ogg",
  "dur": 0.39,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/100-cc0-metal-and-wood-sfx",
  "author": "rubberduck",
  "use": "حركة خفيفة / سحب"
 }];
 window.SFXBY = function(q){ q=String(q||'').trim(); var f=null;
  window.SFX.forEach(function(s){ if(f)return; if(s.id===q||s.ar===q) f=s; });
  if(!f) window.SFX.forEach(function(s){ if(!f&&s.ar.indexOf(q)>=0) f=s; });
  return f; };
})();

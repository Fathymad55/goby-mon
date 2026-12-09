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
  "id": "winch",
  "ar": "سلسلة تقيلة",
  "file": "assets/sfx/chain_heavy_winch.ogg",
  "dur": 1.81,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/chain-winch-sounds",
  "author": "bart",
  "use": "سحب / رفع تقيل"
 }
];
 window.SFXBY = function(q){ q=String(q||'').trim(); var f=null;
  window.SFX.forEach(function(s){ if(f)return; if(s.id===q||s.ar===q) f=s; });
  if(!f) window.SFX.forEach(function(s){ if(!f&&s.ar.indexOf(q)>=0) f=s; });
  return f; };
})();

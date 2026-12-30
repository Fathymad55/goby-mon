/* ==========================================================
   cpp3d-fx2.js — دفعة البصريات/السينماتوغرافي/الخامات من cpp-3d-styles
   205 ستايل على 15 محرّك WebGL2. نفس فكرة cpp3d-fx.js: pass واحد لكل أداة،
   بيشتغل على أي layer أو نص، وبيحترم شفافية العنصر.
   مُعرّفات c32: عشان متتعارضش مع c3: بتاعة دفعة الطباعة.
   ========================================================== */
(function(){
 if(window.CPP3D2) return;
 const PRESETS = [{"id":"c32:1","n":1,"name":"Chased brass marquetry","k":"metalmat","fam":"Materials","ink":"#38270f","accent":"#bc8e4f","scale":0.86,"amt":0.45},{"id":"c32:2","n":2,"name":"Pulled amber","k":"metalmat","fam":"Materials","ink":"#381d0f","accent":"#bc754f","scale":0.91,"amt":0.55},{"id":"c32:7","n":7,"name":"Furnace halation","k":"halation","fam":"Materials","ink":"#4c3322","accent":"#f2b185","scale":1.19,"amt":0.55},{"id":"c32:9","n":9,"name":"Cathedral flash glass","k":"frost","fam":"Optics","ink":"#4c3322","accent":"#f2b285","scale":0.8,"amt":0.75},{"id":"c32:11","n":11,"name":"Slipstream basalt","k":"anamorphic","fam":"Cinematography","ink":"#223b4c","accent":"#85c5f2","scale":0.91,"amt":0.45},{"id":"c32:15","n":15,"name":"Gilt smalti","k":"claymat","fam":"Materials","ink":"#381d0f","accent":"#bc754f","scale":1.13,"amt":0.35},{"id":"c32:21","n":21,"name":"Solarised silver","k":"frost","fam":"Cinematography","ink":"#4c2822","accent":"#f29485","scale":0.97,"amt":0.45},{"id":"c32:30","n":30,"name":"Broken gilt","k":"godrays","fam":"Materials","ink":"#4c3a22","accent":"#f2c385","scale":0.97,"amt":0.35},{"id":"c32:31","n":31,"name":"Marbled crema","k":"claymat","fam":"Materials","ink":"#38220f","accent":"#bc834f","scale":1.02,"amt":0.45},{"id":"c32:34","n":34,"name":"Salt mirror","k":"metalmat","fam":"Cinematography","ink":"#38130f","accent":"#bc5a4f","scale":1.19,"amt":0.75},{"id":"c32:39","n":39,"name":"Gilded flower porcelain","k":"claymat","fam":"Materials","ink":"#38260f","accent":"#bc8d4f","scale":0.97,"amt":0.75},{"id":"c32:42","n":42,"name":"Prismatic lantern glass","k":"chromatic","fam":"Optics","ink":"#22334c","accent":"#85b0f2","scale":1.13,"amt":0.55},{"id":"c32:45","n":45,"name":"Tooled saddle leather","k":"metalmat","fam":"Materials","ink":"#381d0f","accent":"#bc744f","scale":0.8,"amt":0.35},{"id":"c32:46","n":46,"name":"Sunlit cells","k":"claymat","fam":"Materials","ink":"#381f0f","accent":"#bc7a4f","scale":0.86,"amt":0.45},{"id":"c32:53","n":53,"name":"Chitin interference","k":"claymat","fam":"Materials","ink":"#381e0f","accent":"#bc774f","scale":1.24,"amt":0.65},{"id":"c32:54","n":54,"name":"Sequential trichrome","k":"metalmat","fam":"Optics","ink":"#0f2438","accent":"#4f86bc","scale":0.8,"amt":0.75},{"id":"c32:56","n":56,"name":"Sugar and flame","k":"claymat","fam":"Materials","ink":"#38220f","accent":"#bc834f","scale":0.91,"amt":0.45},{"id":"c32:57","n":57,"name":"Piped gingerbread","k":"claymat","fam":"Materials","ink":"#381a0f","accent":"#bc6c4f","scale":0.97,"amt":0.55},{"id":"c32:61","n":61,"name":"Lapis filigree","k":"textile","fam":"Materials","ink":"#0f2438","accent":"#4f87bc","scale":1.19,"amt":0.45},{"id":"c32:63","n":63,"name":"Brilliant cut","k":"heat","fam":"Optics","ink":"#4c3022","accent":"#f2aa85","scale":0.8,"amt":0.65},{"id":"c32:66","n":66,"name":"Occultation plate","k":"frost","fam":"Optics","ink":"#22444c","accent":"#85def2","scale":0.97,"amt":0.45},{"id":"c32:72","n":72,"name":"Floodlit high speed","k":"waterfx","fam":"Cinematography","ink":"#4c2822","accent":"#f29485","scale":0.8,"amt":0.55},{"id":"c32:73","n":73,"name":"Rain lenses","k":"bokeh","fam":"Optics","ink":"#22344c","accent":"#85b5f2","scale":0.86,"amt":0.65},{"id":"c32:77","n":77,"name":"Haunted parquet","k":"filmstock","fam":"Optics","ink":"#4c2622","accent":"#f29085","scale":1.08,"amt":0.55},{"id":"c32:78","n":78,"name":"Combustion microscopy","k":"halation","fam":"Materials","ink":"#4c3422","accent":"#f2b385","scale":1.13,"amt":0.65},{"id":"c32:79","n":79,"name":"Refracted breath","k":"heat","fam":"Optics","ink":"#22464c","accent":"#85e1f2","scale":1.19,"amt":0.75},{"id":"c32:80","n":80,"name":"Amber stunt print","k":"motes","fam":"Cinematography","ink":"#4c3a22","accent":"#f2c385","scale":1.24,"amt":0.35},{"id":"c32:82","n":82,"name":"Raked glass apparition","k":"frost","fam":"Optics","ink":"#4c2922","accent":"#f29885","scale":0.86,"amt":0.55},{"id":"c32:84","n":84,"name":"Knife-edge schlieren","k":"frost","fam":"Optics","ink":"#22444c","accent":"#85def2","scale":0.97,"amt":0.75},{"id":"c32:86","n":86,"name":"Snell’s window","k":"heat","fam":"Optics","ink":"#494c22","accent":"#eaf285","scale":1.08,"amt":0.45},{"id":"c32:89","n":89,"name":"Foreground precipice","k":"tiltshift","fam":"Cinematography","ink":"#4c3422","accent":"#f2b385","scale":1.24,"amt":0.75},{"id":"c32:90","n":90,"name":"Porcelain lithophane grotto","k":"claymat","fam":"Optics","ink":"#381a0f","accent":"#bc6c4f","scale":0.8,"amt":0.35},{"id":"c32:91","n":91,"name":"Light in flight","k":"frost","fam":"Optics","ink":"#222e4c","accent":"#85a3f2","scale":0.86,"amt":0.45},{"id":"c32:93","n":93,"name":"Inferior mirage","k":"frost","fam":"Optics","ink":"#4c3922","accent":"#f2c185","scale":0.97,"amt":0.65},{"id":"c32:94","n":94,"name":"Load-bearing sunbeams","k":"godrays","fam":"Optics","ink":"#4c3722","accent":"#f2bb85","scale":1.02,"amt":0.75},{"id":"c32:96","n":96,"name":"Burning back projection","k":"metalmat","fam":"Cinematography","ink":"#38240f","accent":"#bc874f","scale":1.13,"amt":0.45},{"id":"c32:97","n":97,"name":"Pierced terracotta","k":"tiltshift","fam":"Materials","ink":"#4c3322","accent":"#f2b185","scale":1.19,"amt":0.55},{"id":"c32:98","n":98,"name":"Ripple caustics","k":"heat","fam":"Optics","ink":"#224a4c","accent":"#85ecf2","scale":1.24,"amt":0.65},{"id":"c32:99","n":99,"name":"Cylindrical mirror caricature","k":"metalmat","fam":"Optics","ink":"#382a0f","accent":"#bc984f","scale":0.8,"amt":0.75},{"id":"c32:100","n":100,"name":"Diving bell silver","k":"heat","fam":"Optics","ink":"#224c3a","accent":"#85f2c4","scale":0.86,"amt":0.35},{"id":"c32:104","n":104,"name":"Flameworked glass calligraphy","k":"frost","fam":"Optics","ink":"#22494c","accent":"#85ebf2","scale":1.08,"amt":0.75},{"id":"c32:107","n":107,"name":"Cathedral surf","k":"heat","fam":"Optics","ink":"#224c4c","accent":"#85f2f1","scale":1.24,"amt":0.55},{"id":"c32:110","n":110,"name":"Flash wall acrobatics","k":"halation","fam":"Optics","ink":"#224c37","accent":"#85f2bc","scale":0.91,"amt":0.35},{"id":"c32:117","n":117,"name":"Barefoot varnish","k":"waterfx","fam":"Materials","ink":"#4c3422","accent":"#f2b485","scale":0.8,"amt":0.55},{"id":"c32:119","n":119,"name":"Chronophotographic ranks","k":"claymat","fam":"Cinematography","ink":"#0f2638","accent":"#4f8dbc","scale":0.91,"amt":0.75},{"id":"c32:122","n":122,"name":"Mixed frame rate action","k":"halation","fam":"Cinematography","ink":"#22444c","accent":"#85def2","scale":1.08,"amt":0.55},{"id":"c32:138","n":138,"name":"Tin concertina","k":"metalmat","fam":"Materials","ink":"#38250f","accent":"#bc894f","scale":0.97,"amt":0.65},{"id":"c32:146","n":146,"name":"Clay cane portraiture","k":"claymat","fam":"Materials","ink":"#0f3835","accent":"#4fbcb4","scale":0.91,"amt":0.45},{"id":"c32:148","n":148,"name":"Vacuum-formed theatre","k":"anamorphic","fam":"Materials","ink":"#224c46","accent":"#85f2e1","scale":1.02,"amt":0.65},{"id":"c32:166","n":166,"name":"Corner shop hemisphere","k":"frost","fam":"Optics","ink":"#4c3722","accent":"#f2bb85","scale":1.02,"amt":0.45},{"id":"c32:168","n":168,"name":"Frustrated reflection","k":"lightleak","fam":"Optics","ink":"#224c4c","accent":"#85f1f2","scale":1.13,"amt":0.65},{"id":"c32:171","n":171,"name":"Needle-eye landscapes","k":"tiltshift","fam":"Optics","ink":"#223f4c","accent":"#85d0f2","scale":0.8,"amt":0.45},{"id":"c32:173","n":173,"name":"Barbershop silver","k":"frost","fam":"Optics","ink":"#4c2f22","accent":"#f2a885","scale":0.91,"amt":0.65},{"id":"c32:180","n":180,"name":"Bass bell street","k":"metalmat","fam":"Optics","ink":"#38260f","accent":"#bc8d4f","scale":0.8,"amt":0.35},{"id":"c32:185","n":185,"name":"Weather through a pocket","k":"tiltshift","fam":"Optics","ink":"#4c4222","accent":"#f2d985","scale":1.08,"amt":0.35},{"id":"c32:189","n":189,"name":"Contact print under suction","k":"claymat","fam":"Materials","ink":"#38250f","accent":"#bc8b4f","scale":0.8,"amt":0.75},{"id":"c32:194","n":194,"name":"Slit finish","k":"halation","fam":"Cinematography","ink":"#4c2922","accent":"#f29885","scale":1.08,"amt":0.75},{"id":"c32:200","n":200,"name":"Burnished graphite","k":"claymat","fam":"Materials","ink":"#38160f","accent":"#bc604f","scale":0.91,"amt":0.35},{"id":"c32:201","n":201,"name":"Ring flash rodeo","k":"halation","fam":"Cinematography","ink":"#4c3622","accent":"#f2b985","scale":0.97,"amt":0.45},{"id":"c32:208","n":208,"name":"Torch calligraphy","k":"halation","fam":"Optics","ink":"#223b4c","accent":"#85c5f2","scale":0.86,"amt":0.65},{"id":"c32:215","n":215,"name":"Whip blades","k":"metalmat","fam":"Cinematography","ink":"#38230f","accent":"#bc854f","scale":1.24,"amt":0.35},{"id":"c32:222","n":222,"name":"Scarifier sunrise","k":"claymat","fam":"Materials","ink":"#38280f","accent":"#bc914f","scale":1.13,"amt":0.55},{"id":"c32:223","n":223,"name":"Eccentric wheel throwing","k":"claymat","fam":"Materials","ink":"#381e0f","accent":"#bc764f","scale":1.19,"amt":0.65},{"id":"c32:229","n":229,"name":"Rolling copper","k":"motes","fam":"Materials","ink":"#4c2c22","accent":"#f29e85","scale":1.02,"amt":0.75},{"id":"c32:236","n":236,"name":"Bottling foam","k":"heat","fam":"Materials","ink":"#224c35","accent":"#85f2b5","scale":0.91,"amt":0.45},{"id":"c32:243","n":243,"name":"Concrete tide","k":"claymat","fam":"Materials","ink":"#381e0f","accent":"#bc784f","scale":0.8,"amt":0.65},{"id":"c32:244","n":244,"name":"Combed slipware breakers","k":"claymat","fam":"Materials","ink":"#38260f","accent":"#bc8d4f","scale":0.86,"amt":0.75},{"id":"c32:250","n":250,"name":"Film noir","k":"waterfx","fam":"Cinematography","ink":"#4c2622","accent":"#f28f85","scale":1.19,"amt":0.35},{"id":"c32:253","n":253,"name":"Zebra reflection studio","k":"frost","fam":"Optics","ink":"#22324c","accent":"#85aff2","scale":0.86,"amt":0.65},{"id":"c32:254","n":254,"name":"A lake on one eyelid","k":"heat","fam":"Optics","ink":"#4c4622","accent":"#f2e185","scale":0.91,"amt":0.75},{"id":"c32:255","n":255,"name":"Box-shaped pressure waves","k":"heat","fam":"Optics","ink":"#4c3b22","accent":"#f2c585","scale":0.97,"amt":0.35},{"id":"c32:257","n":257,"name":"Golden Age Hollywood musical","k":"metalmat","fam":"Cinematography","ink":"#381c0f","accent":"#bc724f","scale":1.08,"amt":0.55},{"id":"c32:261","n":261,"name":"Two drums at dusk","k":"claymat","fam":"Materials","ink":"#38230f","accent":"#bc854f","scale":0.8,"amt":0.45},{"id":"c32:264","n":264,"name":"Three-strip Technicolor","k":"metalmat","fam":"Cinematography","ink":"#38120f","accent":"#bc574f","scale":0.97,"amt":0.75},{"id":"c32:266","n":266,"name":"Strain grid in gel","k":"heat","fam":"Materials","ink":"#4c222a","accent":"#f28598","scale":1.08,"amt":0.45},{"id":"c32:267","n":267,"name":"Streamlining by light pipe","k":"frost","fam":"Optics","ink":"#223f4c","accent":"#85d0f2","scale":1.13,"amt":0.55},{"id":"c32:271","n":271,"name":"Tilt-shift miniatures","k":"bokeh","fam":"Optics","ink":"#4c3322","accent":"#f2b285","scale":0.86,"amt":0.45},{"id":"c32:272","n":272,"name":"Bugle bead rain","k":"claymat","fam":"Materials","ink":"#38200f","accent":"#bc7b4f","scale":0.91,"amt":0.55},{"id":"c32:273","n":273,"name":"Laminated failure","k":"filmstock","fam":"Materials","ink":"#4c3122","accent":"#f2ac85","scale":0.97,"amt":0.65},{"id":"c32:278","n":278,"name":"Chiaroscuro cinematography","k":"textile","fam":"Cinematography","ink":"#38200f","accent":"#bc7d4f","scale":1.24,"amt":0.65},{"id":"c32:280","n":280,"name":"Zebra deflectometry","k":"metalmat","fam":"Optics","ink":"#0f2638","accent":"#4f8cbc","scale":0.86,"amt":0.35},{"id":"c32:285","n":285,"name":"Hyperreal macro photography","k":"halation","fam":"Cinematography","ink":"#4c3322","accent":"#f2b185","scale":1.13,"amt":0.35},{"id":"c32:287","n":287,"name":"Air-gap interference","k":"metalmat","fam":"Optics","ink":"#38290f","accent":"#bc954f","scale":1.24,"amt":0.55},{"id":"c32:288","n":288,"name":"Vacuum fluorescent dashboard","k":"halation","fam":"Optics","ink":"#224c4c","accent":"#85f1f2","scale":0.8,"amt":0.65},{"id":"c32:290","n":290,"name":"Local slow motion","k":"motes","fam":"Cinematography","ink":"#4c3022","accent":"#f2a985","scale":0.91,"amt":0.35},{"id":"c32:292","n":292,"name":"Climbing photography","k":"halation","fam":"Cinematography","ink":"#4c3722","accent":"#f2bb85","scale":1.02,"amt":0.55},{"id":"c32:295","n":295,"name":"Electrophoretic luggage tags","k":"claymat","fam":"Materials","ink":"#38190f","accent":"#bc6a4f","scale":1.19,"amt":0.35},{"id":"c32:296","n":296,"name":"Hopper salt","k":"claymat","fam":"Materials","ink":"#381e0f","accent":"#bc774f","scale":1.24,"amt":0.45},{"id":"c32:299","n":299,"name":"Split-level underwater photography","k":"heat","fam":"Optics","ink":"#22454c","accent":"#85e0f2","scale":0.91,"amt":0.75},{"id":"c32:302","n":302,"name":"Edge-lit acrylic annunciators","k":"frost","fam":"Optics","ink":"#4c2922","accent":"#f29685","scale":1.08,"amt":0.55},{"id":"c32:303","n":303,"name":"The icicle beneath the ice","k":"godrays","fam":"Optics","ink":"#223f4c","accent":"#85cff2","scale":1.13,"amt":0.65},{"id":"c32:304","n":304,"name":"Stratified age","k":"claymat","fam":"Materials","ink":"#381d0f","accent":"#bc734f","scale":1.19,"amt":0.75},{"id":"c32:306","n":306,"name":"Sliding clay","k":"claymat","fam":"Materials","ink":"#381d0f","accent":"#bc734f","scale":0.8,"amt":0.45},{"id":"c32:308","n":308,"name":"Projection workshop","k":"frost","fam":"Optics","ink":"#22424c","accent":"#85d7f2","scale":0.91,"amt":0.65},{"id":"c32:309","n":309,"name":"Lipstick relief","k":"textile","fam":"Materials","ink":"#380f18","accent":"#bc4f68","scale":0.97,"amt":0.75},{"id":"c32:310","n":310,"name":"Liquid armour on sea kale","k":"heat","fam":"Optics","ink":"#4c3e22","accent":"#f2cd85","scale":1.02,"amt":0.35},{"id":"c32:311","n":311,"name":"Hinged water mirrors","k":"waterfx","fam":"Optics","ink":"#4c3422","accent":"#f2b285","scale":1.08,"amt":0.45},{"id":"c32:313","n":313,"name":"Arena snow","k":"motes","fam":"Materials","ink":"#22364c","accent":"#85b8f2","scale":1.19,"amt":0.65},{"id":"c32:317","n":317,"name":"A web made of suns","k":"waterfx","fam":"Optics","ink":"#22474c","accent":"#85e6f2","scale":0.91,"amt":0.55},{"id":"c32:318","n":318,"name":"Dissenting convex mirrors","k":"metalmat","fam":"Optics","ink":"#38200f","accent":"#bc7d4f","scale":0.97,"amt":0.65},{"id":"c32:320","n":320,"name":"Foam quarry","k":"claymat","fam":"Materials","ink":"#0f2038","accent":"#4f7dbc","scale":1.08,"amt":0.35},{"id":"c32:323","n":323,"name":"Inlaid manicure","k":"claymat","fam":"Materials","ink":"#0f2a38","accent":"#4f96bc","scale":1.24,"amt":0.65},{"id":"c32:328","n":328,"name":"Terrazzo fault line","k":"claymat","fam":"Materials","ink":"#381d0f","accent":"#bc754f","scale":1.02,"amt":0.65},{"id":"c32:330","n":330,"name":"Waterline fragrance","k":"heat","fam":"Optics","ink":"#22414c","accent":"#85d6f2","scale":1.13,"amt":0.35},{"id":"c32:334","n":334,"name":"Hand-tinted silent comedy","k":"halation","fam":"Cinematography","ink":"#4c4122","accent":"#f2d585","scale":0.86,"amt":0.75},{"id":"c32:338","n":338,"name":"Light through a molehill","k":"claymat","fam":"Cinematography","ink":"#38230f","accent":"#bc854f","scale":1.08,"amt":0.65},{"id":"c32:341","n":341,"name":"Neon cyberpunk","k":"halation","fam":"Cinematography","ink":"#22424c","accent":"#85d8f2","scale":1.24,"amt":0.45},{"id":"c32:342","n":342,"name":"Korean inlaid celadon","k":"claymat","fam":"Materials","ink":"#0f3826","accent":"#4fbc8d","scale":0.8,"amt":0.55},{"id":"c32:345","n":345,"name":"A cave hung with fishing lines","k":"halation","fam":"Optics","ink":"#22414c","accent":"#85d4f2","scale":0.97,"amt":0.35},{"id":"c32:348","n":348,"name":"Panning sports photography","k":"halation","fam":"Cinematography","ink":"#4c3422","accent":"#f2b385","scale":1.13,"amt":0.65},{"id":"c32:352","n":352,"name":"Wing leather at dawn","k":"frost","fam":"Optics","ink":"#4c3022","accent":"#f2a985","scale":0.86,"amt":0.55},{"id":"c32:355","n":355,"name":"Split-diopter suspense","k":"metalmat","fam":"Cinematography","ink":"#38200f","accent":"#bc7c4f","scale":1.02,"amt":0.35},{"id":"c32:357","n":357,"name":"Oil streaks on a hull","k":"anamorphic","fam":"Materials","ink":"#4c3022","accent":"#f2aa85","scale":1.13,"amt":0.55},{"id":"c32:359","n":359,"name":"The spiral room","k":"halation","fam":"Cinematography","ink":"#4c2f22","accent":"#f2a685","scale":1.24,"amt":0.75},{"id":"c32:365","n":365,"name":"Cellular running soles","k":"claymat","fam":"Materials","ink":"#34380f","accent":"#b1bc4f","scale":1.08,"amt":0.35},{"id":"c32:366","n":366,"name":"A thousand little eclipses","k":"frost","fam":"Optics","ink":"#4c3b22","accent":"#f2c685","scale":1.13,"amt":0.45},{"id":"c32:371","n":371,"name":"String envelopes","k":"frost","fam":"Optics","ink":"#4c2e22","accent":"#f2a585","scale":0.91,"amt":0.45},{"id":"c32:376","n":376,"name":"Runway shimmer","k":"frost","fam":"Optics","ink":"#4c3122","accent":"#f2ac85","scale":1.19,"amt":0.45},{"id":"c32:380","n":380,"name":"The green well","k":"godrays","fam":"Optics","ink":"#4c4622","accent":"#f2e185","scale":0.91,"amt":0.35},{"id":"c32:381","n":381,"name":"Negative tailoring","k":"heat","fam":"Optics","ink":"#4c2522","accent":"#f28d85","scale":0.97,"amt":0.45},{"id":"c32:385","n":385,"name":"Stroboscopic whirl","k":"godrays","fam":"Cinematography","ink":"#224c42","accent":"#85f2d7","scale":1.19,"amt":0.35},{"id":"c32:387","n":387,"name":"The bark remembers fire","k":"filmstock","fam":"Materials","ink":"#4c3022","accent":"#f2aa85","scale":0.8,"amt":0.55},{"id":"c32:390","n":390,"name":"Blister mosaic","k":"claymat","fam":"Materials","ink":"#38210f","accent":"#bc7f4f","scale":0.97,"amt":0.35},{"id":"c32:393","n":393,"name":"Translucent candy electronics","k":"heat","fam":"Materials","ink":"#4c3d22","accent":"#f2cb85","scale":1.13,"amt":0.65},{"id":"c32:397","n":397,"name":"Butter strata","k":"waterfx","fam":"Materials","ink":"#4c3c22","accent":"#f2c785","scale":0.86,"amt":0.55},{"id":"c32:400","n":400,"name":"Coaxial precision controls","k":"metalmat","fam":"Materials","ink":"#381e0f","accent":"#bc764f","scale":1.02,"amt":0.35},{"id":"c32:404","n":404,"name":"Cloud in broth","k":"halation","fam":"Materials","ink":"#4c3922","accent":"#f2c185","scale":1.24,"amt":0.75},{"id":"c32:407","n":407,"name":"Soft key monolith","k":"claymat","fam":"Materials","ink":"#0f1a38","accent":"#4f6cbc","scale":0.91,"amt":0.55},{"id":"c32:409","n":409,"name":"Recursive floodwater","k":"heat","fam":"Optics","ink":"#22454c","accent":"#85dff2","scale":1.02,"amt":0.75},{"id":"c32:411","n":411,"name":"Kitchen thunder","k":"claymat","fam":"Materials","ink":"#38240f","accent":"#bc864f","scale":1.13,"amt":0.45},{"id":"c32:414","n":414,"name":"Flush black glass","k":"frost","fam":"Optics","ink":"#4c2722","accent":"#f29185","scale":0.8,"amt":0.75},{"id":"c32:418","n":418,"name":"Camera obscura","k":"frost","fam":"Optics","ink":"#4c3422","accent":"#f2b385","scale":1.02,"amt":0.65},{"id":"c32:421","n":421,"name":"Culinary colour sections","k":"claymat","fam":"Materials","ink":"#0f3832","accent":"#4fbcae","scale":1.19,"amt":0.45},{"id":"c32:425","n":425,"name":"1980s music video","k":"halation","fam":"Cinematography","ink":"#4c4b22","accent":"#f2f085","scale":0.91,"amt":0.35},{"id":"c32:427","n":427,"name":"Dark-field suspension","k":"heat","fam":"Optics","ink":"#4c2422","accent":"#f28b85","scale":1.02,"amt":0.55},{"id":"c32:429","n":429,"name":"Running on holes","k":"waterfx","fam":"Optics","ink":"#224b4c","accent":"#85f0f2","scale":1.13,"amt":0.75},{"id":"c32:432","n":432,"name":"Natural-light social documentary","k":"waterfx","fam":"Cinematography","ink":"#224c46","accent":"#85f2e2","scale":0.8,"amt":0.55},{"id":"c32:435","n":435,"name":"Suspended noodle calligraphy","k":"claymat","fam":"Materials","ink":"#381d0f","accent":"#bc744f","scale":0.97,"amt":0.35},{"id":"c32:439","n":439,"name":"German Expressionist cinema","k":"halation","fam":"Cinematography","ink":"#4c2622","accent":"#f28f85","scale":1.19,"amt":0.75},{"id":"c32:441","n":441,"name":"Stacked focal relief","k":"bokeh","fam":"Optics","ink":"#4c3b22","accent":"#f2c585","scale":0.8,"amt":0.45},{"id":"c32:442","n":442,"name":"Staggered shear in pastry","k":"claymat","fam":"Materials","ink":"#38200f","accent":"#bc7c4f","scale":0.86,"amt":0.55},{"id":"c32:443","n":443,"name":"Cliff chalk","k":"claymat","fam":"Materials","ink":"#381d0f","accent":"#bc744f","scale":0.91,"amt":0.65},{"id":"c32:446","n":446,"name":"Laminated impact","k":"frost","fam":"Optics","ink":"#4c2f22","accent":"#f2a685","scale":1.08,"amt":0.45},{"id":"c32:447","n":447,"name":"Parabolic mirror cabinet","k":"tiltshift","fam":"Optics","ink":"#4c3b22","accent":"#f2c785","scale":1.13,"amt":0.55},{"id":"c32:450","n":450,"name":"A lake keeps the stars","k":"waterfx","fam":"Optics","ink":"#22304c","accent":"#85aaf2","scale":0.8,"amt":0.35},{"id":"c32:457","n":457,"name":"Eyes along the flood line","k":"frost","fam":"Optics","ink":"#22394c","accent":"#85bff2","scale":1.19,"amt":0.55},{"id":"c32:460","n":460,"name":"Spalling pier","k":"metalmat","fam":"Materials","ink":"#0f2638","accent":"#4f8cbc","scale":0.86,"amt":0.35},{"id":"c32:462","n":462,"name":"Viscous rope coiling","k":"claymat","fam":"Materials","ink":"#38200f","accent":"#bc7c4f","scale":0.97,"amt":0.55},{"id":"c32:468","n":468,"name":"Hinged looking-glass chorus","k":"frost","fam":"Optics","ink":"#4c2f22","accent":"#f2a885","scale":0.8,"amt":0.65},{"id":"c32:469","n":469,"name":"Soap-film saddle","k":"filmstock","fam":"Optics","ink":"#223d4c","accent":"#85cbf2","scale":0.86,"amt":0.75},{"id":"c32:474","n":474,"name":"Wet-plate collodion portraiture","k":"textile","fam":"Optics","ink":"#38160f","accent":"#bc614f","scale":1.13,"amt":0.75},{"id":"c32:476","n":476,"name":"Structured-light repair","k":"metalmat","fam":"Optics","ink":"#0f2c38","accent":"#4f9dbc","scale":1.24,"amt":0.45},{"id":"c32:481","n":481,"name":"Analogue video art","k":"filmstock","fam":"Cinematography","ink":"#224c4c","accent":"#85f1f2","scale":1.02,"amt":0.45},{"id":"c32:482","n":482,"name":"Feature CGI with squash and stretch","k":"halation","fam":"Cinematography","ink":"#4c3122","accent":"#f2ac85","scale":1.08,"amt":0.55},{"id":"c32:484","n":484,"name":"Peeling blacklight tape","k":"frost","fam":"Optics","ink":"#24224c","accent":"#8a85f2","scale":1.19,"amt":0.75},{"id":"c32:486","n":486,"name":"Invisible rain shelter","k":"heat","fam":"Optics","ink":"#223d4c","accent":"#85ccf2","scale":0.8,"amt":0.45},{"id":"c32:488","n":488,"name":"Swing-lens panoramic photography","k":"metalmat","fam":"Optics","ink":"#38230f","accent":"#bc854f","scale":0.91,"amt":0.65},{"id":"c32:495","n":495,"name":"Photo booth portraiture","k":"metalmat","fam":"Cinematography","ink":"#381d0f","accent":"#bc734f","scale":0.8,"amt":0.35},{"id":"c32:500","n":500,"name":"Electrical contact drawing","k":"halation","fam":"Optics","ink":"#22374c","accent":"#85baf2","scale":1.08,"amt":0.35},{"id":"c32:501","n":501,"name":"Expressive feature animation","k":"frost","fam":"Cinematography","ink":"#4c2c22","accent":"#f29e85","scale":1.13,"amt":0.45},{"id":"c32:503","n":503,"name":"Wet streets at night","k":"anamorphic","fam":"Cinematography","ink":"#22414c","accent":"#85d6f2","scale":1.24,"amt":0.65},{"id":"c32:504","n":504,"name":"High-key black-and-white photography","k":"waterfx","fam":"Cinematography","ink":"#4c3222","accent":"#f2ae85","scale":0.8,"amt":0.75},{"id":"c32:505","n":505,"name":"Reflections in a train window","k":"frost","fam":"Optics","ink":"#4c3622","accent":"#f2ba85","scale":0.86,"amt":0.35},{"id":"c32:506","n":506,"name":"White seamless packshot","k":"claymat","fam":"Cinematography","ink":"#381e0f","accent":"#bc784f","scale":0.91,"amt":0.45},{"id":"c32:507","n":507,"name":"Black-on-black rim lighting","k":"metalmat","fam":"Cinematography","ink":"#38100f","accent":"#bc504f","scale":0.97,"amt":0.55},{"id":"c32:508","n":508,"name":"Tone-on-tone studio colour","k":"chromatic","fam":"Cinematography","ink":"#4c2233","accent":"#f285b2","scale":1.02,"amt":0.65},{"id":"c32:524","n":524,"name":"Hand-bent neon script","k":"halation","fam":"Optics","ink":"#4c2223","accent":"#f28587","scale":0.91,"amt":0.75},{"id":"c32:528","n":528,"name":"Functionalist industrial design","k":"motes","fam":"Materials","ink":"#4c3022","accent":"#f2a985","scale":1.13,"amt":0.65},{"id":"c32:531","n":531,"name":"Romantic fairy-tale CGI","k":"halation","fam":"Cinematography","ink":"#222e4c","accent":"#85a4f2","scale":0.8,"amt":0.45},{"id":"c32:538","n":538,"name":"Frosted glass interface","k":"frost","fam":"Optics","ink":"#22284c","accent":"#8594f2","scale":1.19,"amt":0.65},{"id":"c32:547","n":547,"name":"Anthropomorphic feature comedy","k":"halation","fam":"Cinematography","ink":"#4c3a22","accent":"#f2c485","scale":1.19,"amt":0.55},{"id":"c32:549","n":549,"name":"Mechanical pantomime","k":"halation","fam":"Cinematography","ink":"#224c49","accent":"#85f2ea","scale":0.8,"amt":0.75},{"id":"c32:551","n":551,"name":"Early ray-traced CGI","k":"godrays","fam":"Optics","ink":"#22284c","accent":"#8594f2","scale":0.91,"amt":0.45},{"id":"c32:555","n":555,"name":"Circuit board macro","k":"metalmat","fam":"Cinematography","ink":"#0f382c","accent":"#4fbc9e","scale":1.13,"amt":0.35},{"id":"c32:566","n":566,"name":"Low-pressure sodium night","k":"halation","fam":"Cinematography","ink":"#4c3122","accent":"#f2ad85","scale":1.24,"amt":0.45},{"id":"c32:567","n":567,"name":"Epic moonlit silhouette","k":"halation","fam":"Cinematography","ink":"#22374c","accent":"#85bcf2","scale":0.8,"amt":0.55},{"id":"c32:568","n":568,"name":"Single practical lighting","k":"halation","fam":"Cinematography","ink":"#4c3322","accent":"#f2b285","scale":0.86,"amt":0.65},{"id":"c32:569","n":569,"name":"Searchlight in sea fog","k":"godrays","fam":"Cinematography","ink":"#223d4c","accent":"#85caf2","scale":0.91,"amt":0.75},{"id":"c32:570","n":570,"name":"Long-lens aerial perspective","k":"frost","fam":"Cinematography","ink":"#4c3922","accent":"#f2c185","scale":0.97,"amt":0.35},{"id":"c32:571","n":571,"name":"Pushed black-and-white 35 mm","k":"waterfx","fam":"Cinematography","ink":"#4c2622","accent":"#f28e85","scale":1.02,"amt":0.45},{"id":"c32:572","n":572,"name":"Reflected infrared photography","k":"halation","fam":"Cinematography","ink":"#4c2822","accent":"#f29585","scale":1.08,"amt":0.55},{"id":"c32:573","n":573,"name":"Tungsten-balanced colour negative","k":"halation","fam":"Cinematography","ink":"#4c3422","accent":"#f2b385","scale":1.13,"amt":0.65},{"id":"c32:574","n":574,"name":"Bleach bypass print","k":"metalmat","fam":"Cinematography","ink":"#38130f","accent":"#bc5a4f","scale":1.19,"amt":0.75},{"id":"c32:575","n":575,"name":"Super 8 daylight reversal","k":"filmstock","fam":"Cinematography","ink":"#22474c","accent":"#85e6f2","scale":1.24,"amt":0.35},{"id":"c32:581","n":581,"name":"Rotating polariser","k":"heat","fam":"Cinematography","ink":"#4c3722","accent":"#f2bc85","scale":1.08,"amt":0.45},{"id":"c32:582","n":582,"name":"Anamorphic focus pull","k":"bokeh","fam":"Cinematography","ink":"#4c3322","accent":"#f2b085","scale":1.13,"amt":0.55},{"id":"c32:583","n":583,"name":"Vertigo dolly zoom","k":"halation","fam":"Cinematography","ink":"#223f4c","accent":"#85cff2","scale":1.19,"amt":0.65},{"id":"c32:584","n":584,"name":"Rear-curtain flash","k":"halation","fam":"Cinematography","ink":"#4c2922","accent":"#f29785","scale":1.24,"amt":0.75},{"id":"c32:585","n":585,"name":"Petzval portrait","k":"bokeh","fam":"Optics","ink":"#4c3e22","accent":"#f2cf85","scale":0.8,"amt":0.35},{"id":"c32:586","n":586,"name":"Bright-field glass photography","k":"frost","fam":"Optics","ink":"#4c3222","accent":"#f2af85","scale":0.86,"amt":0.45},{"id":"c32:588","n":588,"name":"Hard sunlight still life","k":"halation","fam":"Cinematography","ink":"#4c4122","accent":"#f2d785","scale":0.97,"amt":0.65},{"id":"c32:589","n":589,"name":"Dappled daylight","k":"claymat","fam":"Cinematography","ink":"#38280f","accent":"#bc924f","scale":1.02,"amt":0.75},{"id":"c32:590","n":590,"name":"Split lighting with colour gels","k":"halation","fam":"Cinematography","ink":"#222e4c","accent":"#85a3f2","scale":1.08,"amt":0.35},{"id":"c32:604","n":604,"name":"Lenticular 3D print","k":"frost","fam":"Optics","ink":"#223a4c","accent":"#85c4f2","scale":0.86,"amt":0.75},{"id":"c32:605","n":605,"name":"Glossy eco-futurism","k":"waterfx","fam":"Optics","ink":"#223d4c","accent":"#85ccf2","scale":0.91,"amt":0.35},{"id":"c32:607","n":607,"name":"İznik underglaze ceramics","k":"claymat","fam":"Materials","ink":"#0f2738","accent":"#4f8ebc","scale":1.02,"amt":0.55},{"id":"c32:611","n":611,"name":"Automotive strip lighting","k":"halation","fam":"Cinematography","ink":"#4c2222","accent":"#f28586","scale":1.24,"amt":0.45},{"id":"c32:612","n":612,"name":"Tilt-shift time-lapse photography","k":"tiltshift","fam":"Cinematography","ink":"#22494c","accent":"#85ebf2","scale":0.8,"amt":0.55},{"id":"c32:613","n":613,"name":"Luxury watch photography","k":"metalmat","fam":"Cinematography","ink":"#0f2838","accent":"#4f93bc","scale":0.86,"amt":0.65},{"id":"c32:614","n":614,"name":"Backlit beverage photography","k":"bokeh","fam":"Cinematography","ink":"#4c3b22","accent":"#f2c585","scale":0.91,"amt":0.75},{"id":"c32:615","n":615,"name":"Aerial wildlife tracking","k":"frost","fam":"Cinematography","ink":"#2c4c22","accent":"#9ff285","scale":0.97,"amt":0.35},{"id":"c32:618","n":618,"name":"Levitating food photography","k":"halation","fam":"Cinematography","ink":"#4c3e22","accent":"#f2ce85","scale":1.13,"amt":0.65},{"id":"c32:621","n":621,"name":"Editorial double exposure","k":"halation","fam":"Cinematography","ink":"#4c2f22","accent":"#f2a785","scale":0.8,"amt":0.45},{"id":"c32:622","n":622,"name":"Product colourway lineup","k":"halation","fam":"Cinematography","ink":"#4c2c22","accent":"#f2a085","scale":0.86,"amt":0.55},{"id":"c32:627","n":627,"name":"Turned wooden toys","k":"filmstock","fam":"Materials","ink":"#4c3b22","accent":"#f2c685","scale":1.13,"amt":0.55}];
 const BY_ID = {}; PRESETS.forEach(p=>BY_ID[p.id]=p);

 const VS = "#version 300 es\nin vec2 aPos; out vec2 vUv;\nvoid main(){vUv=aPos*0.5+0.5;gl_Position=vec4(aPos,0.,1.);}";

 const FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 outColor;
uniform sampler2D uSrc;
uniform vec2 uRes;
uniform int uMode;
uniform float uScale, uAmt, uTime;
uniform vec3 uInk, uAcc;

float hash(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  float a=hash(i), b=hash(i+vec2(1,0)), c=hash(i+vec2(0,1)), d=hash(i+vec2(1,1));
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
float lum(vec3 c){ return dot(c, vec3(0.2126,0.7152,0.0722)); }
vec3 tex(vec2 uv){ return texture(uSrc, clamp(uv, vec2(0.0), vec2(1.0))).rgb; }
vec2 px(){ return 1.0/uRes; }

// --- 0 halation: bright areas bloom and bleed a warm ring, like film
vec3 mHalation(vec2 uv, vec3 c){
  float r = (2.0+6.0*uAmt)*max(1.0,uRes.x/1080.0);
  vec3 acc = vec3(0.0);
  for(int i=0;i<8;i++){
    float a = 6.2831853*float(i)/8.0;
    acc += tex(uv + vec2(cos(a),sin(a))*r*px());
  }
  acc /= 8.0;
  vec3 bright = max(acc - 0.62, 0.0);
  vec3 halo = bright * vec3(1.0,0.45,0.30) * 1.6 * uAmt;
  return c + halo;
}
// --- 1 anamorphic: horizontal streaks from the hottest points
vec3 mAnamorphic(vec2 uv, vec3 c){
  vec3 acc = vec3(0.0);
  float w = 0.0016*uScale;
  for(int i=-6;i<=6;i++){
    float t = float(i)/6.0;
    acc += tex(uv + vec2(t*w*3.0, 0.0))*exp(-abs(t)*2.2);
  }
  acc /= 6.0;
  vec3 streak = max(acc-0.55,0.0)*vec3(0.45,0.70,1.0)*2.2*uAmt;
  return c + streak;
}
// --- 2 chromatic: radial colour split
vec3 mChromatic(vec2 uv, vec3 c){
  vec2 d = (uv-0.5);
  float k = 0.0060*uScale*uAmt;
  float r = tex(uv - d*k).r;
  float g = c.g;
  float b = tex(uv + d*k).b;
  return vec3(r,g,b);
}
// --- 3 bokeh: wide blur that keeps highlights as soft discs
vec3 mBokeh(vec2 uv, vec3 c){
  vec3 acc = vec3(0.0); float wsum=0.0;
  float rad = (2.0+7.0*uAmt)*max(1.0,uRes.x/1080.0);
  for(int i=0;i<12;i++){
    float a = 6.2831853*float(i)/12.0;
    float rr = rad*(0.45+0.55*fract(float(i)*0.37+0.13));
    vec2 o = vec2(cos(a),sin(a))*rr*px();
    float w = 1.0;
    acc += tex(uv+o)*w; wsum += w;
  }
  acc /= wsum;
  vec3 hot = max(acc-0.70,0.0)*2.0;
  return mix(c, acc, 0.55) + hot*vec3(1.0,0.95,0.85)*uAmt;
}
// --- 4 tilt-shift: blur grows away from a horizontal band
vec3 mTiltShift(vec2 uv, vec3 c){
  float d = abs(uv.y-0.5)*2.0;
  float k = smoothstep(0.25,1.0,d)*uAmt;
  vec3 acc = vec3(0.0);
  for(int i=0;i<8;i++){
    float a = 6.2831853*float(i)/8.0;
    acc += tex(uv + vec2(cos(a),sin(a))*k*6.0*px());
  }
  acc/=8.0;
  return mix(c, acc, k*0.9);
}
// --- 5 god rays: radial march from the frame's hot spot
vec3 mGodRays(vec2 uv, vec3 c){
  vec2 light = vec2(0.5, 0.86);
  // find the brightest of a few candidates so the rays come from the real source
  float best=0.0;
  vec2 cands[5];
  cands[0]=vec2(0.5,0.86); cands[1]=vec2(0.25,0.80); cands[2]=vec2(0.75,0.80);
  cands[3]=vec2(0.5,0.62); cands[4]=vec2(0.5,0.96);
  for(int i=0;i<5;i++){ float l=lum(tex(cands[i])); if(l>best){best=l; light=cands[i];} }
  vec2 dir = (light-uv);
  float acc=0.0, trans=1.0;
  for(int i=1;i<=8;i++){
    float t=float(i)/8.0;
    vec2 p = uv + dir*t*0.85;
    float l = lum(tex(p));
    trans *= (1.0 - 0.10*step(0.55,l));
    acc += trans*exp(-t*1.1)*0.1;
  }
  vec3 rays = uAcc*acc*uAmt*(0.9+2.6*best);
  return c + rays;
}
// --- 6 light leak: warm wash from one edge
vec3 mLightLeak(vec2 uv, vec3 c){
  float side = 0.5+0.5*sin(uTime*0.2);
  float g = exp(-pow((uv.x-side*1.2+0.1)/0.55,2.0));
  vec3 leak = mix(vec3(1.0,0.55,0.25), vec3(1.0,0.85,0.45), uv.y)*g*uAmt*0.55;
  return c + leak;
}
// --- 7 frost: frosted glass, blurred through a still noise surface
vec3 mFrost(vec2 uv, vec3 c){
  vec3 acc=vec3(0.0);
  for(int i=0;i<9;i++){
    float a=6.2831853*float(i)/9.0;
    vec2 o=vec2(cos(a),sin(a))*noise(uv*uRes*0.02+float(i))*3.0*px()*(1.0+uAmt*3.0);
    acc+=tex(uv+o);
  }
  acc/=9.0;
  float frost = noise(uv*uRes*0.35)*0.5+noise(uv*uRes*0.9)*0.5;
  return mix(c, acc, 0.65+0.3*uAmt) + vec3(0.75,0.82,0.92)*frost*0.06*uAmt;
}
// --- 8 heat: shimmering displacement, strongest near the bottom
vec3 mHeat(vec2 uv, vec3 c){
  float amp = 0.0035*uAmt*(0.35+0.65*(1.0-uv.y));
  float x = sin(uv.y*38.0+uTime*4.0)*amp + sin(uv.y*17.0-uTime*2.3)*amp*0.6;
  float y = cos(uv.x*24.0+uTime*3.1)*amp*0.5;
  return tex(uv+vec2(x,y));
}
// --- 9 water: ripple refraction plus a caustic shimmer
vec3 mWater(vec2 uv, vec3 c){
  vec2 p = uv*uRes/max(1.0,uScale*10.0);
  float t = uTime*0.7;
  float dx = sin(p.y*3.1+t)*0.5 + sin(p.y*7.3-t*1.7)*0.25;
  float dy = cos(p.x*2.7-t*1.1)*0.5 + cos(p.x*6.1+t*0.9)*0.25;
  vec2 off = vec2(dx,dy)*0.006*uAmt;
  vec3 col = tex(uv+off);
  float caustic = pow(max(0.0, sin(p.x*2.3+t)*sin(p.y*2.9-t*1.3)), 6.0);
  col += uAcc*caustic*uAmt*0.95;
  return col;
}
// --- 10 motes: floating dust catching the light
vec3 mMotes(vec2 uv, vec3 c){
  vec3 col=c;
  float k = max(1.0,uRes.x/1080.0);
  for(int i=0;i<14;i++){
    float fi=float(i);
    vec2 seed=vec2(hash(vec2(fi,1.0)), hash(vec2(fi,3.0)));
    vec2 sp=vec2(seed.x+uTime*0.02*(0.5+hash(vec2(fi,7.0))),
                 seed.y-uTime*0.03*(0.4+hash(vec2(fi,11.0))));
    vec2 d=(uv-fract(sp))*uRes/k;
    float r=1.6+2.4*hash(vec2(fi,5.0));
    float dd=dot(d,d)/(r*r);
    float m=(1.0-clamp(dd,0.0,1.0));
    m*=m*0.55*uAmt;
    col += vec3(1.0,0.92,0.78)*m;
  }
  return col;
}
// --- 11 film stock: grain, gate weave, slight halation and colour drift
vec3 mFilmStock(vec2 uv, vec3 c){
  vec2 weave = vec2(sin(uTime*0.9), cos(uTime*1.3))*0.0006*uAmt;
  vec3 col = tex(uv+weave);
  float g = hash(uv*uRes+uTime*31.0)-0.5;
  col += g*0.055*uAmt;
  col *= vec3(1.03,1.0,0.96);
  col = mix(col, col*vec3(0.92,1.0,1.06), 0.25);
  float vig = 1.0-0.35*pow(length((uv-0.5)*vec2(1.1,1.0)),2.0)*uAmt;
  return col*vig;
}
// --- 12 clay material: matte, soft shading, thumbprint surface
vec3 mClay(vec2 uv, vec3 c){
  float l = lum(c);
  float soft = floor(l*6.0)/6.0;
  vec3 mat = mix(uInk, uAcc, clamp(soft*0.9+0.1,0.0,1.0));
  vec3 col = mix(c, mat*(0.40+0.95*l), 0.60);
  float bump = noise(uv*uRes*0.09)*0.5+noise(uv*uRes*0.3)*0.5;
  col *= 0.86+0.26*bump;
  vec3 n = normalize(vec3((bump-0.5)*1.6, (noise(uv*uRes*0.12+7.0)-0.5)*1.6, 1.0));
  float spec = pow(max(dot(n, normalize(vec3(0.4,0.7,0.6))),0.0), 6.0);
  return col + vec3(1.0,0.97,0.92)*spec*0.10;
}
// --- 13 metal material: contrast, anisotropic sheen, rim
vec3 mMetal(vec2 uv, vec3 c){
  float l = clamp((lum(c)-0.12)/0.76,0.0,1.0);
  vec3 col = mix(c, mix(uInk, uAcc, pow(l,0.75))*(0.42+1.00*l), 0.55);
  float sweep = 0.5+0.5*sin((uv.x*0.7+uv.y*0.5)*9.0+uTime*0.6);
  col += uAcc*pow(sweep,8.0)*0.35*uAmt;
  vec2 e=1.5/uRes;
  float edge = abs(lum(tex(uv+vec2(e.x,0)))-lum(tex(uv-vec2(e.x,0))))
             + abs(lum(tex(uv+vec2(0,e.y)))-lum(tex(uv-vec2(0,e.y))));
  col += uAcc*clamp(edge*3.0,0.0,1.0)*0.25;
  return col;
}
// --- 14 textile: woven threads over a softened image
vec3 mTextile(vec2 uv, vec3 c){
  vec2 p = uv*uRes/max(1.0,uScale*3.0);
  float warp = 0.5+0.5*sin(p.x*3.14159);
  float weft = 0.5+0.5*sin(p.y*3.14159);
  float weave = (warp*weft);
  float thread = 0.85+0.30*weave;
  vec3 col = c*thread;
  col += uAcc*(1.0-weave)*0.045*uAmt;
  vec2 o = vec2(sin(p.y*3.14159), sin(p.x*3.14159))*1.2*px()*uAmt;
  return mix(col, tex(uv+o)*thread, 0.22);
}

void main(){
  vec4 s=texture(uSrc,vUv);
  if(s.a<0.004){ outColor=vec4(0.0); return; }
  vec3 c=s.rgb;
  vec3 col;
  if(uMode==0) col=mHalation(vUv,c);
  else if(uMode==1) col=mAnamorphic(vUv,c);
  else if(uMode==2) col=mChromatic(vUv,c);
  else if(uMode==3) col=mBokeh(vUv,c);
  else if(uMode==4) col=mTiltShift(vUv,c);
  else if(uMode==5) col=mGodRays(vUv,c);
  else if(uMode==6) col=mLightLeak(vUv,c);
  else if(uMode==7) col=mFrost(vUv,c);
  else if(uMode==8) col=mHeat(vUv,c);
  else if(uMode==9) col=mWater(vUv,c);
  else if(uMode==10) col=mMotes(vUv,c);
  else if(uMode==11) col=mFilmStock(vUv,c);
  else if(uMode==12) col=mClay(vUv,c);
  else if(uMode==13) col=mMetal(vUv,c);
  else col=mTextile(vUv,c);
  outColor=vec4(clamp(col,0.0,1.0)*s.a, s.a);
}`;

 const MODE={halation:0,anamorphic:1,chromatic:2,bokeh:3,tiltshift:4,godrays:5,lightleak:6,
             frost:7,heat:8,waterfx:9,motes:10,filmstock:11,claymat:12,metalmat:13,textile:14};
 const MODE_AR={halation:'هالو وتوهج',anamorphic:'أنامورفيك',chromatic:'زيغ لوني',bokeh:'بوكيه',
   tiltshift:'تيلت-شيفت',godrays:'أعمدة نور',lightleak:'تسريب ضوء',frost:'زجاج مصنفر',
   heat:'اهتزاز حراري',waterfx:'ماء وكاوستيكس',motes:'ذرات',filmstock:'فيلم',claymat:'طين وحجر',
   metalmat:'معدن',textile:'نسيج'};

 let gl=null, prog=null, vao=null, tex0=null, cv=null;
 function init(){
  cv=document.createElement('canvas'); cv.width=cv.height=2;
  gl=cv.getContext('webgl2',{alpha:true,premultipliedAlpha:false,antialias:false,preserveDrawingBuffer:true,depth:false});
  if(!gl) return false;
  const mk=(t,src)=>{const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));return s;};
  prog=gl.createProgram();
  gl.attachShader(prog,mk(gl.VERTEX_SHADER,VS));
  gl.attachShader(prog,mk(gl.FRAGMENT_SHADER,FS));
  gl.bindAttribLocation(prog,0,'aPos');
  gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  vao=gl.createVertexArray(); gl.bindVertexArray(vao);
  const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.bindVertexArray(null);
  tex0=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tex0);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  return true;
 }
 function hex(h){ h=(h||'#888888').replace('#','');
   return [parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255]; }

 function apply(g,f,src,w,h,t,free){
  if(!gl && !init()) return;
  const p=BY_ID[f.type]||PRESETS[0];
  const RW=Math.min(1920,Math.max(2,Math.round(w))), RH=Math.min(1920,Math.max(2,Math.round(h)));
  if(cv.width!==RW||cv.height!==RH){ cv.width=RW; cv.height=RH; }
  gl.viewport(0,0,RW,RH);
  gl.bindTexture(gl.TEXTURE_2D,tex0);
  try{ gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src); }catch(e){ return; }
  gl.useProgram(prog); gl.bindVertexArray(vao);
  gl.uniform1i(gl.getUniformLocation(prog,'uSrc'),0);
  gl.uniform2f(gl.getUniformLocation(prog,'uRes'),RW,RH);
  gl.uniform1i(gl.getUniformLocation(prog,'uMode'),MODE[p.k]||0);
  gl.uniform1f(gl.getUniformLocation(prog,'uScale'),(p.scale||1)*Math.max(1,RW/1080));
  gl.uniform1f(gl.getUniformLocation(prog,'uAmt'),f.amount==null?(p.amt==null?0.7:p.amt):f.amount);
  gl.uniform1f(gl.getUniformLocation(prog,'uTime'),t||0);
  const ik=hex(f.ink||p.ink), ak=hex(f.accent||p.accent);
  gl.uniform3f(gl.getUniformLocation(prog,'uInk'),ik[0],ik[1],ik[2]);
  gl.uniform3f(gl.getUniformLocation(prog,'uAcc'),ak[0],ak[1],ak[2]);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  gl.bindVertexArray(null);
  g.save();
  g.globalAlpha=f.op==null?1:f.op;
  if(f.blend) g.globalCompositeOperation=f.blend;
  g.drawImage(cv,0,0,w,h);
  g.restore();
  return true;
 }
 function list(){ return PRESETS.map(p=>[p.id, '#'+p.n+' '+p.name]); }
 function groups(){ const out={}; PRESETS.forEach(p=>{ (out[p.k]=out[p.k]||[]).push(p.id); });
   return Object.keys(out).map(k=>[MODE_AR[k]+' ('+out[k].length+')', out[k]]); }
 function defaults(id){ const p=BY_ID[id]||PRESETS[0];
   return {type:p.id, op:1, blend:'source-over', layer:'over', amount:p.amt==null?0.7:p.amt, ink:p.ink, accent:p.accent}; }

 window.CPP3D2={list,groups,defaults,apply,presets:PRESETS,info:id=>BY_ID[id],MODE_AR,version:1};

 try{
  if(window.STFX && !window.STFX.__cpp3d2){
   const orig=window.STFX.apply;
   window.STFX.apply=function(g,f,src,w,h,t,free){
    if(f && typeof f.type==='string' && f.type.indexOf('c32:')===0) return apply(g,f,src,w,h,t,free);
    return orig.apply(window.STFX,arguments);
   };
   window.STFX.LIST.push.apply(window.STFX.LIST, list());
   if(window.STFX.GROUPS) window.STFX.GROUPS.push.apply(window.STFX.GROUPS, groups());
   window.STFX.__cpp3d2=1;
  }
 }catch(e){}
})();

/* Goby mon — مكتبة قوالب الكروت الجاهزة (الصينية)
   كل قالب = إعدادات كارت كاملة + نص عربي مكتوب زي مادة النشرة (مش نص عشوائي).
   التجميع على حسب اللي بينشر: عاجل وأخبار، أرقام، تصريحات، مقارنات،
   «إيه اللي حصل»، تحذيرات وتصحيحات، رياضة، اقتصاد، ومحايدة لأي حاجة تانية. */
(function(){
 if(window.CARDPRESETS)return;
 const P=o=>Object.assign({
  tpl:"board",aspect:"9:16",lay:"auto",align:"top",hang:"chain",len:.42,angle0:24,damp:.11,
  idle:.35,lock:0,shadow:1,scale:1,panel:"#f4f1ea",ink:"#151515",cap:"",tag:"",tagCol:"#c62828",
  dur:6
 },o||{});

 const GROUPS=[
  {id:"news",name:"عاجل وأخبار",items:[
   {label:"عاجل — صورة وعنوان تحتها",p:P({paper:0,style:"clean",lay:"under",tag:"عاجل",title:"انقطاع الكهرباء عن 3 مناطق في الجيزة",sub:"الشركة: الصيانة خلصت والساعة 8 بالليل",cap:"متابعة ميدانية"})},
   {label:"عاجل — عنوان فوق الصورة",p:P({paper:0,style:"tape",lay:"over",tag:"عاجل",panel:"#f4f1ea",title:"القبض على المتهم الثالث في واقعة المخزن",sub:"النيابة أمرت بحبسه 4 أيام على ذمة التحقيق"})},
   {label:"خبر — كارت نص بس",p:P({paper:0,style:"pin",lay:"auto",title:"مجلس الوزراء يوافق على لائحة جديدة للإيجار",sub:"بتتطبق من أول الشهر الجاي على العقود الجديدة",align:"center",angle0:12})},
   {label:"خبر — كابشن أسود",p:P({paper:0,style:"clip",lay:"under",title:"افتتاح محور جديد يربط 6 أكتوبر بالدائري",sub:"بيقلل المسافة 12 كيلومتر",cap:"تصوير: محمد سالم"})},
   {label:"خبر محلي — ورق أبيض",p:P({paper:0,style:"frame",lay:"under",panel:"#ffffff",ink:"#101010",title:"إغلاق طريق الهرم جزئيًا لمدة أسبوع",sub:"التحويلة من شارع الملك فيصل",angle0:6})},
   {label:"عاجل — خلفية غامقة",p:P({paper:0,style:"mat",lay:"over",panel:"#1f2430",ink:"#f4f1ea",tag:"عاجل",tagCol:"#ff5252",title:"رفع حالة الطوارئ في المحافظات الساحلية",sub:"متوقع أمطار غزيرة من بكرة الصبح"})}
  ]},
  {id:"numbers",name:"أرقام وإحصاءات",items:[
   {label:"رقم كبير — نسبة",p:P({paper:0,style:"ruled",lay:"auto",big:1,title:"38%",sub:"زيادة في أسعار الشحن خلال 6 شهور",align:"center",angle0:10})},
   {label:"رقم كبير — مبلغ",p:P({paper:0,style:"scallop",lay:"auto",big:1,title:"2.4 مليار",sub:"قيمة الصادرات الزراعية الربع الأول",align:"center",angle0:14,panel:"#ffffff"})},
   {label:"رقم كبير — عدد",p:P({paper:0,style:"sticker",lay:"auto",big:1,title:"1.2 مليون",sub:"مشترك جديد في خدمات الإنترنت",align:"center",angle0:18})},
   {label:"إحصائية — صورة ورقم",p:P({paper:0,style:"twine",lay:"under",big:1,title:"17%",sub:"نسبة البطالة في الربع الأخير",cap:"المصدر: الجهاز المركزي للتعبئة"})},
   {label:"رقم على خلفية غامقة",p:P({paper:0,style:"ribbon",lay:"auto",big:1,panel:"#12161f",ink:"#f5f0e6",title:"9.7",sub:"مليار جنيه استثمارات جديدة",align:"center",angle0:0})},
   {label:"مؤشر — تغيّر",p:P({paper:0,style:"peg",lay:"auto",big:1,title:"+4.3%",sub:"مؤشر البورصة الرئيسي خلال الأسبوع",align:"center",angle0:8,panel:"#eef7ee",ink:"#146c2e"})}
  ]},
  {id:"quotes",name:"تصريحات",items:[
   {label:"تصريح — نص كبير",p:P({paper:0,style:"sleeve",lay:"auto",title:"«مش هنسمح بأي تلاعب في الأسعار»",sub:"وزير التموين في مؤتمر صحفي",align:"center",angle0:6})},
   {label:"تصريح — مع صورة",p:P({paper:0,style:"spiral",lay:"under",title:"«المشروع هيفتح أبوابه قبل الصيف»",sub:"محافظ الجيزة خلال جولة تفقدية",cap:"تصوير: إسلام فتحي"})},
   {label:"تصريح — عنوان فوق الصورة",p:P({paper:0,style:"brass",lay:"over",title:"«الرقم اللي اتقال مش دقيق»",sub:"متحدث الوزارة يوضح تفاصيل القرار"})},
   {label:"تصريح قصير",p:P({paper:0,style:"stack",lay:"auto",title:"«محتاجين وقت»",sub:"مدير المستشفى عن أزمة الأسرّة",align:"center",angle0:0,panel:"#fff8e1"})},
   {label:"تصريح — ورق كريمي",p:P({paper:0,style:"hazard",lay:"auto",panel:"#f3e9d2",title:"«التعليم مش هيبقى زي الأول»",sub:"نائب الوزير في لقاء تلفزيوني",align:"center",angle0:20})},
   {label:"تصريح — خلفية غامقة",p:P({paper:0,style:"crumple",lay:"auto",panel:"#1b1b1b",ink:"#f6f2e8",title:"«الملف ده مش هيتقفل النهاردة»",sub:"مصدر قضائي لـ«جوبي مون»",align:"center",angle0:14})}
  ]},
  {id:"compare",name:"مقارنات",items:[
   {label:"قبل وبعد — صورة ونص",p:P({paper:0,style:"sticky",lay:"under",title:"قبل: 45 جنيه",sub:"بعد: 62 جنيه للكيلو",cap:"مقارنة أسعار سوق العبور"})},
   {label:"مقارنة رقمين",p:P({paper:0,style:"zigzag",lay:"auto",big:1,title:"2023 ← 2024",sub:"من 12 ألف لـ 19 ألف جنيه",align:"center",angle0:10})},
   {label:"الفرق بين العرضين",p:P({paper:0,style:"measure",lay:"auto",title:"الفرق بين العرضين",sub:"الفرق 40% في السعر النهائي",align:"center",angle0:8})},
   {label:"مقارنة — جدول بسيط",p:P({paper:0,style:"notebook",lay:"auto",title:"الأول: 3 شهور",sub:"التاني: 7 شهور — نفس التكلفة",align:"center",angle0:6})},
   {label:"مقارنة — ورق أبيض",p:P({paper:0,style:"chalktray",lay:"auto",panel:"#ffffff",title:"قبل القرار: 1200 جنيه",sub:"بعد القرار: 1650 جنيه",align:"center",angle0:16})},
   {label:"مقارنة — صورة فوق",p:P({paper:0,style:"folder",lay:"under",title:"سعر السنة اللي فاتت",sub:"وسعر النهاردة — نفس الصنف",cap:"المصدر: بيانات السوق"})}
  ]},
  {id:"recap",name:"إيه اللي حصل",items:[
   {label:"ملخص — 3 نقاط",p:P({paper:0,style:"canvas",lay:"auto",title:"إيه اللي حصل النهاردة",sub:"1) وقفة في المحطة\n2) تأخير 40 دقيقة\n3) تحويل المسار",align:"top",angle0:8})},
   {label:"تسلسل زمني",p:P({paper:0,style:"clipboard",lay:"auto",title:"من 6 الصبح لـ 9 بالليل",sub:"بداية الأزمة — قرار الإغلاق — عودة التشغيل",align:"center",angle0:12})},
   {label:"ملخص — مع صورة",p:P({paper:0,style:"mosaic",lay:"under",title:"خمس ساعات من التوقف",sub:"السبب: عطل في خط الضغط",cap:"ملخص الواقعة"})},
   {label:"ملخص — نقاط مرقمة",p:P({paper:0,style:"gridgraph",lay:"auto",panel:"#ffffff",title:"الخلاصة في 3 سطور",sub:"السبب — المتضررين — اللي جاي",align:"center",angle0:18})},
   {label:"ملخص — خلفية غامقة",p:P({paper:0,style:"perforated",lay:"auto",panel:"#151a22",ink:"#efe9dd",title:"إيه اللي حصل في الجلسة",sub:"الشاهد الأول — المستندات — التأجيل",align:"center",angle0:0})},
   {label:"ملخص — عنوان فوق الصورة",p:P({paper:0,style:"metal",lay:"over",title:"قصة يوم واحد",sub:"من الاعتقال لحد الإفراج"})}
  ]},
  {id:"warn",name:"تحذيرات وتصحيحات",items:[
   {label:"تحذير — ورق أصفر",p:P({paper:0,style:"wax",lay:"auto",panel:"#fff4d6",ink:"#5a3d00",tag:"تحذير",tagCol:"#b26a00",title:"بلاش مية الصنبور في المناطق دي",sub:"حتى إشعار تاني من الشركة",align:"center",angle0:8})},
   {label:"تصحيح — أحمر",p:P({paper:0,style:"ticket",lay:"auto",panel:"#fdecec",ink:"#7a1414",tag:"تصحيح",tagCol:"#c62828",title:"الرقم اللي نشرناه كان غلط",sub:"الصحيح 24 مش 42 — بنعتذر",align:"center",angle0:14})},
   {label:"تحذير — صورة",p:P({paper:0,style:"cork",lay:"under",tag:"تحذير",tagCol:"#b26a00",title:"إخلاء 12 وحدة سكنية",sub:"بعد تصدع في واجهة العمارة",cap:"الدفاع المدني"})},
   {label:"تصحيح — خلفية غامقة",p:P({paper:0,style:"chalk",lay:"auto",panel:"#2a1212",ink:"#f4f4f0",tag:"تصحيح",tagCol:"#ff6b6b",title:"الخبر ده مش صحيح",sub:"المصدر نفى اللي اتداول",align:"center",angle0:0})},
   {label:"تحذير — رقم كبير",p:P({paper:0,style:"wood",lay:"auto",big:1,panel:"#fff4d6",ink:"#5a3d00",title:"40°",sub:"درجة الحرارة المتوقعة بكرة",align:"center",angle0:10})},
   {label:"تحذير — مرور",p:P({paper:0,style:"badge",lay:"auto",title:"إغلاق كوبري الجلاء 3 أيام",sub:"استخدم محور صفط اللبن",align:"center",angle0:20})}
  ]},
  {id:"sports",name:"رياضة",items:[
   {label:"نتيجة مباراة",p:P({paper:0,style:"stamp",lay:"auto",big:1,title:"2 - 1",sub:"الأهلي × الزمالك — الدوري المصري",align:"center",angle0:10})},
   {label:"نتيجة — صورة",p:P({paper:0,style:"glass",lay:"under",big:1,title:"3 - 0",sub:"فوز خارج الأرض",cap:"الجولة 14"})},
   {label:"هدف — كارت سريع",p:P({paper:0,style:"tv",lay:"auto",panel:"#101820",ink:"#f2f2f2",title:"هدف في الدقيقة 89",sub:"من ضربة جزاء",align:"center",angle0:0})},
   {label:"جدول — مركز",p:P({paper:0,style:"leather",ink:"#f6efe2",lay:"auto",title:"الأهلي في المركز الأول",sub:"26 نقطة من 10 ماتشات",align:"center",angle0:16})},
   {label:"إصابة — خبر",p:P({paper:0,style:"holo",lay:"auto",panel:"#fff1f1",ink:"#7a1414",title:"غياب 6 أسابيع",sub:"إصابة في أربطة الركبة",align:"center",angle0:6})},
   {label:"مباراة — عنوان فوق الصورة",p:P({paper:0,style:"receipt",lay:"over",title:"الليلة 8 بالليل",sub:"الاستاد الدولي — بطولة أفريقيا"})}
  ]},
  {id:"econ",name:"اقتصاد",items:[
   {label:"سعر — صورة",p:P({paper:0,style:"neon",ink:"#151515",lay:"under",big:1,title:"62 جنيه",sub:"سعر كيلو اللحمة البلدى",cap:"سوق العبور النهاردة"})},
   {label:"تغيّر — أحمر",p:P({paper:0,style:"kraft",lay:"auto",big:1,panel:"#fdecec",ink:"#7a1414",title:"-8%",sub:"تراجع مؤشر العقارات",align:"center",angle0:8})},
   {label:"تغيّر — أخضر",p:P({paper:0,style:"blueprint",lay:"auto",big:1,panel:"#eef7ee",ink:"#e8f0ff",title:"+12%",sub:"نمو الصادرات غير البترولية",align:"center",angle0:12})},
   {label:"سعر الدولار",p:P({paper:0,style:"carbon",ink:"#f0f0f0",lay:"auto",big:1,title:"48.20",sub:"سعر الدولار في البنوك النهاردة",align:"center",angle0:0,panel:"#ffffff"})},
   {label:"قرار اقتصادي",p:P({paper:0,style:"postcard",lay:"auto",title:"البنك المركزي يثبّت الفائدة",sub:"على 27.25% للعائد الأساسي",align:"center",angle0:18})},
   {label:"اقتصاد — عنوان فوق الصورة",p:P({paper:0,style:"marble",lay:"over",title:"رفع أسعار الوقود الليلة",sub:"القرار يسري من 12 بالليل"})}
  ]},
  {id:"neutral",name:"محايدة لأي حاجة",items:[
   {label:"كارت أبيض بسيط",p:P({paper:0,style:"goldfoil",lay:"auto",panel:"#ffffff",title:"عنوان الكارت",sub:"سطر توضيحي قصير",align:"center",angle0:10})},
   {label:"كارت ورق كريمي",p:P({paper:0,style:"denim",ink:"#f2f6ff",lay:"auto",title:"عنوان الكارت",sub:"سطر توضيحي قصير",align:"center",angle0:18})},
   {label:"صورة بس",p:P({paper:0,style:"clean",lay:"auto",cap:"كابشن الصورة"})},
   {label:"صورة وعنوان تحتها",p:P({paper:0,style:"tape",lay:"under",title:"عنوان تحت الصورة",sub:"سطر توضيحي",cap:"مصدر الصورة"})},
   {label:"عنوان فوق الصورة",p:P({paper:0,style:"pin",lay:"over",title:"عنوان على الصورة",sub:"سطر توضيحي"})},
   {label:"كارت نص بس",p:P({paper:0,style:"clip",lay:"auto",title:"عنوان الكارت",sub:"سطر توضيحي قصير",align:"top",angle0:6})}
  ]},
  {id:"extra",name:"ستايلات إضافية",items:[
   {label:"سبورة وطباشير — عنوان",p:P({paper:0,style:"chalk",ink:"#f4f4f0",lay:"auto",title:"الحصة بكرة الصبح الساعة 8",sub:"ممنوع التأخير",align:"center",angle0:10})},
   {label:"نيون — رقم مضيء",p:P({paper:0,style:"neon",ink:"#151515",lay:"auto",big:1,title:"24 ساعة",sub:"خدمة العملاء شغالة على مدار اليوم",align:"center",angle0:0})},
   {label:"لوح زجاج — عنوان",p:P({paper:0,style:"glass",lay:"auto",title:"الافتتاح الرسمي الخميس الجاي",sub:"الدعوة للجمهور من 5 العصر",align:"center",angle0:12})},
   {label:"لوح خشب — خبر محلي",p:P({paper:0,style:"wood",lay:"auto",title:"ورشة النجارة في الحارة بتفتح أبوابها للشباب",sub:"تدريب مجاني 3 أيام",align:"top",angle0:14})},
   {label:"جينز — كارت شبابي",p:P({paper:0,style:"denim",ink:"#f2f6ff",lay:"auto",title:"مهرجان الموسيقى في الساحل",sub:"تذاكر من 300 جنيه",align:"center",angle0:8})},
   {label:"ورق ذهبي — جائزة",p:P({paper:0,style:"goldfoil",lay:"auto",big:1,title:"الأول",sub:"فريق الجامعة في مسابقة الروبوت",align:"center",angle0:10})},
   {label:"رخام — تصريح",p:P({paper:0,style:"marble",lay:"auto",title:"«المشروع هيتسلم قبل آخر السنة»",sub:"وزير النقل في مؤتمر صحفي",align:"center",angle0:16})},
   {label:"ألياف كربون — تقنية",p:P({paper:0,style:"carbon",ink:"#f0f0f0",lay:"auto",big:1,title:"120 ميجا",sub:"سرعة الإنترنت الجديدة في المحافظة",align:"center",angle0:6})},
   {label:"مخطط هندسي — مشروع",p:P({paper:0,style:"blueprint",ink:"#e8f0ff",lay:"auto",title:"محور جديد يربط 6 أكتوبر بالدائري",sub:"بيقلل المسافة 12 كيلومتر",align:"center",angle0:4})},
   {label:"جلد مخيط — قرار",p:P({paper:0,style:"leather",ink:"#f6efe2",lay:"auto",title:"البنك المركزي يثبّت الفائدة",sub:"على 27.25% للعائد الأساسي",align:"center",angle0:12})},
   {label:"كرافت مخيّط — إعلان",p:P({paper:0,style:"kraft",lay:"auto",title:"سوق الجمعة بيتفتح بكرة الصبح",sub:"من 7 لـ2 في ميدان الحي",align:"center",angle0:18})},
   {label:"لوح معدن — تحذير",p:P({paper:0,style:"metal",lay:"auto",tag:"تحذير",tagCol:"#e65100",title:"أمطار غزيرة على السواحل من بكرة",sub:"الأرصاد نصحت بتأجيل الرحلات البحرية",align:"center",angle0:8})},
   {label:"لوح فلين — إعلانات",p:P({paper:0,style:"cork",lay:"auto",title:"مدرسة الحي بتقبل تسجيل KG",sub:"التقديم لحد آخر الشهر",align:"top",angle0:14})},
   {label:"هولوجرام — إحصائية",p:P({paper:0,style:"holo",lay:"auto",big:1,title:"62%",sub:"من الشباب بيدفعوا أونلاين في 2026",align:"center",angle0:10})},
   {label:"برواز تلفزيون — خبر",p:P({paper:0,style:"tv",lay:"auto",title:"قرار عاجل: تعطيل الدراسة بكرة",sub:"بسبب حالة الطقس",align:"center",angle0:0})},
   {label:"فاتورة — أرقام",p:P({paper:0,style:"receipt",lay:"auto",big:1,title:"48.20",sub:"سعر الدولار في البنك الأهلي النهاردة",align:"center",angle0:2})},
   {label:"بطاقة بريدية — صورة",p:P({paper:0,style:"postcard",lay:"under",title:"كورنيش الإسكندرية بعد التطوير",sub:"افتتاح المرحلة الأولى الأسبوع الجاي",cap:"تصوير: فريق التحرير",angle0:6})},
   {label:"بج بحبل — إنجاز",p:P({paper:0,style:"badge",lay:"auto",title:"المركز الأول للفريق",sub:"في مسابقة البرمجة على مستوى الجمهورية",align:"center",angle0:12})},
   {label:"ختم بريدي — تصحيح",p:P({paper:0,style:"stamp",lay:"auto",tag:"تصحيح",tagCol:"#1a237e",title:"تصحيح لما نشرناه أمس عن أسعار البنزين",sub:"السعر الرسمي 13.75 جنيه مش 14.25",align:"center",angle0:10})},
   {label:"ختم شمع — قرار رسمي",p:P({paper:0,style:"wax",lay:"auto",title:"قرار جمهوري بتعديل لائحة الإيجار",sub:"يسري على العقود الجديدة",align:"center",angle0:8})},
   {label:"تذكرة مثقبة — فعالية",p:P({paper:0,style:"ticket",lay:"auto",title:"حفل الجمعة في دار الأوبرا",sub:"التذاكر نفدت والانتظار من 6 المسا",align:"center",angle0:6})}
  ]}
 ];

 const ALL=[];
 GROUPS.forEach(g=>g.items.forEach((it,i)=>{
  it.params=it.p;                       /* نفس المرجع، عشان أي حد يقرأ items.params يلاقيها */
  ALL.push({id:g.id+"-"+i,group:g.id,groupName:g.name,label:it.label,params:it.p});
 }));


 /* تصحيحات مقاسة على فريمات مصدّرة: أسطر بتطلع برة الورق أو تباينها ضعيف */
 const PATCH={
  "هدف — كارت سريع":{ink:"#f4f1ea"},   /* برواز تلفزيون غامق: حبر غامق كان بيضيع */
  "ألياف كربون — تقنية":{sub:""},
  "سعر الدولار":{sub:""},
  "خبر محلي — ورق أبيض":{sub:"التحويلة من فيصل"},
  "مقارنة — جدول بسيط":{sub:"7 شهور بنفس التكلفة"},
  "جدول — مركز":{sub:"26 نقطة في 10 ماتشات",ink:"#2a2118"},
  "جلد مخيط — قرار":{sub:"على 27.25%",ink:"#2a2118"},
  "سعر — صورة":{sub:""},
  "عاجل — صورة وعنوان تحتها":{sub:"الصيانة خلصت 8 بالليل"},
  "خبر — كابشن أسود":{sub:"أقصر بـ12 كيلومتر"},
  "إحصائية — صورة ورقم":{sub:""},
  "تصريح — مع صورة":{sub:"خلال جولة تفقدية"},
  "قبل وبعد — صورة ونص":{sub:"بعد: 62 جنيه"},
  "مقارنة — صورة فوق":{sub:"نفس الصنف النهاردة"},
  "ملخص — مع صورة":{sub:"عطل في خط الضغط"},
  "تحذير — صورة":{sub:"تصدع في الواجهة"},
  "نتيجة — صورة":{sub:""},
  "بطاقة بريدية — صورة":{sub:"المرحلة الأولى"}
 };
 ALL.forEach(x=>{const q=PATCH[x.label];if(q)Object.assign(x.params,q)});
 window.CARDPRESETS={groups:GROUPS,all:ALL,
  byGroup(id){return ALL.filter(x=>x.group===id)},
  count(){return ALL.length}};
})();

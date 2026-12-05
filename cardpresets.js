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
   {label:"عاجل — صورة وعنوان تحتها",p:P({lay:"under",tag:"عاجل",title:"انقطاع الكهرباء عن 3 مناطق في الجيزة",sub:"الشركة: الصيانة خلصت والساعة 8 بالليل",cap:"متابعة ميدانية"})},
   {label:"عاجل — عنوان فوق الصورة",p:P({lay:"over",tag:"عاجل",panel:"#f4f1ea",title:"القبض على المتهم الثالث في واقعة المخزن",sub:"النيابة أمرت بحبسه 4 أيام على ذمة التحقيق"})},
   {label:"خبر — كارت نص بس",p:P({lay:"auto",title:"مجلس الوزراء يوافق على لائحة جديدة للإيجار",sub:"بتتطبق من أول الشهر الجاي على العقود الجديدة",align:"center",angle0:12})},
   {label:"خبر — كابشن أسود",p:P({lay:"under",title:"افتتاح محور جديد يربط 6 أكتوبر بالدائري",sub:"بيقلل المسافة 12 كيلومتر",cap:"تصوير: محمد سالم"})},
   {label:"خبر محلي — ورق أبيض",p:P({lay:"under",panel:"#ffffff",ink:"#101010",title:"إغلاق طريق الهرم جزئيًا لمدة أسبوع",sub:"التحويلة من شارع الملك فيصل",angle0:6})},
   {label:"عاجل — خلفية غامقة",p:P({lay:"over",panel:"#1f2430",ink:"#f4f1ea",tag:"عاجل",tagCol:"#ff5252",title:"رفع حالة الطوارئ في المحافظات الساحلية",sub:"متوقع أمطار غزيرة من بكرة الصبح"})}
  ]},
  {id:"numbers",name:"أرقام وإحصاءات",items:[
   {label:"رقم كبير — نسبة",p:P({lay:"auto",big:1,title:"38%",sub:"زيادة في أسعار الشحن خلال 6 شهور",align:"center",angle0:10})},
   {label:"رقم كبير — مبلغ",p:P({lay:"auto",big:1,title:"2.4 مليار",sub:"قيمة الصادرات الزراعية الربع الأول",align:"center",angle0:14,panel:"#ffffff"})},
   {label:"رقم كبير — عدد",p:P({lay:"auto",big:1,title:"1.2 مليون",sub:"مشترك جديد في خدمات الإنترنت",align:"center",angle0:18})},
   {label:"إحصائية — صورة ورقم",p:P({lay:"under",big:1,title:"17%",sub:"نسبة البطالة في الربع الأخير",cap:"المصدر: الجهاز المركزي للتعبئة"})},
   {label:"رقم على خلفية غامقة",p:P({lay:"auto",big:1,panel:"#12161f",ink:"#f5f0e6",title:"9.7",sub:"مليار جنيه استثمارات جديدة",align:"center",angle0:0})},
   {label:"مؤشر — تغيّر",p:P({lay:"auto",big:1,title:"+4.3%",sub:"مؤشر البورصة الرئيسي خلال الأسبوع",align:"center",angle0:8,panel:"#eef7ee",ink:"#146c2e"})}
  ]},
  {id:"quotes",name:"تصريحات",items:[
   {label:"تصريح — نص كبير",p:P({lay:"auto",title:"«مش هنسمح بأي تلاعب في الأسعار»",sub:"وزير التموين في مؤتمر صحفي",align:"center",angle0:6})},
   {label:"تصريح — مع صورة",p:P({lay:"under",title:"«المشروع هيفتح أبوابه قبل الصيف»",sub:"محافظ الجيزة خلال جولة تفقدية",cap:"تصوير: إسلام فتحي"})},
   {label:"تصريح — عنوان فوق الصورة",p:P({lay:"over",title:"«الرقم اللي اتقال مش دقيق»",sub:"متحدث الوزارة يوضح تفاصيل القرار"})},
   {label:"تصريح قصير",p:P({lay:"auto",title:"«محتاجين وقت»",sub:"مدير المستشفى عن أزمة الأسرّة",align:"center",angle0:0,panel:"#fff8e1"})},
   {label:"تصريح — ورق كريمي",p:P({lay:"auto",panel:"#f3e9d2",title:"«التعليم مش هيبقى زي الأول»",sub:"نائب الوزير في لقاء تلفزيوني",align:"center",angle0:20})},
   {label:"تصريح — خلفية غامقة",p:P({lay:"auto",panel:"#1b1b1b",ink:"#f6f2e8",title:"«الملف ده مش هيتقفل النهاردة»",sub:"مصدر قضائي لـ«جوبي مون»",align:"center",angle0:14})}
  ]},
  {id:"compare",name:"مقارنات",items:[
   {label:"قبل وبعد — صورة ونص",p:P({lay:"under",title:"قبل: 45 جنيه",sub:"بعد: 62 جنيه للكيلو",cap:"مقارنة أسعار سوق العبور"})},
   {label:"مقارنة رقمين",p:P({lay:"auto",big:1,title:"2023 ← 2024",sub:"من 12 ألف لـ 19 ألف جنيه",align:"center",angle0:10})},
   {label:"الفرق بين العرضين",p:P({lay:"auto",title:"الفرق بين العرضين",sub:"الفرق 40% في السعر النهائي",align:"center",angle0:8})},
   {label:"مقارنة — جدول بسيط",p:P({lay:"auto",title:"الأول: 3 شهور",sub:"التاني: 7 شهور — نفس التكلفة",align:"center",angle0:6})},
   {label:"مقارنة — ورق أبيض",p:P({lay:"auto",panel:"#ffffff",title:"قبل القرار: 1200 جنيه",sub:"بعد القرار: 1650 جنيه",align:"center",angle0:16})},
   {label:"مقارنة — صورة فوق",p:P({lay:"under",title:"سعر السنة اللي فاتت",sub:"وسعر النهاردة — نفس الصنف",cap:"المصدر: بيانات السوق"})}
  ]},
  {id:"recap",name:"إيه اللي حصل",items:[
   {label:"ملخص — 3 نقاط",p:P({lay:"auto",title:"إيه اللي حصل النهاردة",sub:"1) وقفة في المحطة\n2) تأخير 40 دقيقة\n3) تحويل المسار",align:"top",angle0:8})},
   {label:"تسلسل زمني",p:P({lay:"auto",title:"من 6 الصبح لـ 9 بالليل",sub:"بداية الأزمة — قرار الإغلاق — عودة التشغيل",align:"center",angle0:12})},
   {label:"ملخص — مع صورة",p:P({lay:"under",title:"خمس ساعات من التوقف",sub:"السبب: عطل في خط الضغط",cap:"ملخص الواقعة"})},
   {label:"ملخص — نقاط مرقمة",p:P({lay:"auto",panel:"#ffffff",title:"الخلاصة في 3 سطور",sub:"السبب — المتضررين — اللي جاي",align:"center",angle0:18})},
   {label:"ملخص — خلفية غامقة",p:P({lay:"auto",panel:"#151a22",ink:"#efe9dd",title:"إيه اللي حصل في الجلسة",sub:"الشاهد الأول — المستندات — التأجيل",align:"center",angle0:0})},
   {label:"ملخص — عنوان فوق الصورة",p:P({lay:"over",title:"قصة يوم واحد",sub:"من الاعتقال لحد الإفراج"})}
  ]},
  {id:"warn",name:"تحذيرات وتصحيحات",items:[
   {label:"تحذير — ورق أصفر",p:P({lay:"auto",panel:"#fff4d6",ink:"#5a3d00",tag:"تحذير",tagCol:"#b26a00",title:"بلاش مية الصنبور في المناطق دي",sub:"حتى إشعار تاني من الشركة",align:"center",angle0:8})},
   {label:"تصحيح — أحمر",p:P({lay:"auto",panel:"#fdecec",ink:"#7a1414",tag:"تصحيح",tagCol:"#c62828",title:"الرقم اللي نشرناه كان غلط",sub:"الصحيح 24 مش 42 — بنعتذر",align:"center",angle0:14})},
   {label:"تحذير — صورة",p:P({lay:"under",tag:"تحذير",tagCol:"#b26a00",title:"إخلاء 12 وحدة سكنية",sub:"بعد تصدع في واجهة العمارة",cap:"الدفاع المدني"})},
   {label:"تصحيح — خلفية غامقة",p:P({lay:"auto",panel:"#2a1212",ink:"#ffe9e9",tag:"تصحيح",tagCol:"#ff6b6b",title:"الخبر ده مش صحيح",sub:"المصدر نفى اللي اتداول",align:"center",angle0:0})},
   {label:"تحذير — رقم كبير",p:P({lay:"auto",big:1,panel:"#fff4d6",ink:"#5a3d00",title:"40°",sub:"درجة الحرارة المتوقعة بكرة",align:"center",angle0:10})},
   {label:"تحذير — مرور",p:P({lay:"auto",title:"إغلاق كوبري الجلاء 3 أيام",sub:"استخدم محور صفط اللبن",align:"center",angle0:20})}
  ]},
  {id:"sports",name:"رياضة",items:[
   {label:"نتيجة مباراة",p:P({lay:"auto",big:1,title:"2 - 1",sub:"الأهلي × الزمالك — الدوري المصري",align:"center",angle0:10})},
   {label:"نتيجة — صورة",p:P({lay:"under",big:1,title:"3 - 0",sub:"فوز خارج الأرض",cap:"الجولة 14"})},
   {label:"هدف — كارت سريع",p:P({lay:"auto",panel:"#101820",ink:"#f2f2f2",title:"هدف في الدقيقة 89",sub:"من ضربة جزاء",align:"center",angle0:0})},
   {label:"جدول — مركز",p:P({lay:"auto",title:"الأهلي في المركز الأول",sub:"26 نقطة من 10 ماتشات",align:"center",angle0:16})},
   {label:"إصابة — خبر",p:P({lay:"auto",panel:"#fff1f1",ink:"#7a1414",title:"غياب 6 أسابيع",sub:"إصابة في أربطة الركبة",align:"center",angle0:6})},
   {label:"مباراة — عنوان فوق الصورة",p:P({lay:"over",title:"الليلة 8 بالليل",sub:"الاستاد الدولي — بطولة أفريقيا"})}
  ]},
  {id:"econ",name:"اقتصاد",items:[
   {label:"سعر — صورة",p:P({lay:"under",big:1,title:"62 جنيه",sub:"سعر كيلو اللحمة البلدى",cap:"سوق العبور النهاردة"})},
   {label:"تغيّر — أحمر",p:P({lay:"auto",big:1,panel:"#fdecec",ink:"#7a1414",title:"-8%",sub:"تراجع مؤشر العقارات",align:"center",angle0:8})},
   {label:"تغيّر — أخضر",p:P({lay:"auto",big:1,panel:"#eef7ee",ink:"#146c2e",title:"+12%",sub:"نمو الصادرات غير البترولية",align:"center",angle0:12})},
   {label:"سعر الدولار",p:P({lay:"auto",big:1,title:"48.20",sub:"سعر الدولار في البنوك النهاردة",align:"center",angle0:0,panel:"#ffffff"})},
   {label:"قرار اقتصادي",p:P({lay:"auto",title:"البنك المركزي يثبّت الفائدة",sub:"على 27.25% للعائد الأساسي",align:"center",angle0:18})},
   {label:"اقتصاد — عنوان فوق الصورة",p:P({lay:"over",title:"رفع أسعار الوقود الليلة",sub:"القرار يسري من 12 بالليل"})}
  ]},
  {id:"neutral",name:"محايدة لأي حاجة",items:[
   {label:"كارت أبيض بسيط",p:P({lay:"auto",panel:"#ffffff",title:"عنوان الكارت",sub:"سطر توضيحي قصير",align:"center",angle0:10})},
   {label:"كارت ورق كريمي",p:P({lay:"auto",title:"عنوان الكارت",sub:"سطر توضيحي قصير",align:"center",angle0:18})},
   {label:"صورة بس",p:P({lay:"auto",cap:"كابشن الصورة"})},
   {label:"صورة وعنوان تحتها",p:P({lay:"under",title:"عنوان تحت الصورة",sub:"سطر توضيحي",cap:"مصدر الصورة"})},
   {label:"عنوان فوق الصورة",p:P({lay:"over",title:"عنوان على الصورة",sub:"سطر توضيحي"})},
   {label:"كارت نص بس",p:P({lay:"auto",title:"عنوان الكارت",sub:"سطر توضيحي قصير",align:"top",angle0:6})}
  ]}
 ];

 const ALL=[];
 GROUPS.forEach(g=>g.items.forEach((it,i)=>{
  it.params=it.p;                       /* نفس المرجع، عشان أي حد يقرأ items.params يلاقيها */
  ALL.push({id:g.id+"-"+i,group:g.id,groupName:g.name,label:it.label,params:it.p});
 }));

 window.CARDPRESETS={groups:GROUPS,all:ALL,
  byGroup(id){return ALL.filter(x=>x.group===id)},
  count(){return ALL.length}};
})();

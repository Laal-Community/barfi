# Turkish course, A1 part 2 (daily life). Mirrors German section "de-a1-2" / English "a1-2". See scripts/tr_SPEC.md.
#
# Level alignment (all wording original):
# - Yunus Emre Enstitüsü (YEE), "Türkçe Öğretimi Ortak Metni" / CEFR-based Turkish teaching standards
#   (https://www.yee.org.tr/tr/node/68). A1 grammar order taken from YEE "Yedi İklim Türkçe A1" contents:
#   mı/değil, var/yok, -de/-den/-e/-i cases, şimdiki zaman (-iyor), iyelik ekleri
#   (https://www.yee.org.tr/tr/yayinlar/yedi-iklim-turkce-a1-ders-kitabi).
# - YEE A1 thematic word lists ("Resimlerle Kelime Öğreniyorum", ~600 A1 words; themes include yiyecek ve içecekler,
#   meyve ve sebzeler, zaman, saat, sağlık, hava, renkler) (https://mostar.yee.org.tr/tr/node/11906).
# - TYS (Türkçe Yeterlik Sınavı) everyday themes: shopping, health, weather, daily routine.

SECTIONS = [
  ("tr-a1-2", "A1", "A1 · زندگی روزمره", "A1 · ورځنی ژوند",
   "غذا و بازار، روز و ساعت، زمان حال -iyor، منفی و سؤال، بدن، لباس، هوا، طبیعت و صفت‌ها.",
   "خواړه او بازار، ورځ او وخت، اوسنی وخت -iyor، منفي او پوښتنه، بدن، جامې، هوا، طبیعت او صفتونه.",
   [
    ("tr-a1-09", "غذا و نوشیدنی", "خواړه او څښاک", "غذا، نوشیدنی و میوه، و جمع با -ler و -lar.", "خواړه، څښاک او مېوې، او جمع له -ler او -lar سره.", ["tr-yemek", "tr-icecek", "tr-meyve"]),
    ("tr-a1-10", "سبزی، وعده و بازار", "سابه، خواړه او بازار", "سبزی‌ها، وعده‌های غذا و خرید با … istiyorum و Kaç lira?", "سابه، د ورځې خواړه او پېرل له … istiyorum او Kaç lira? سره.", ["tr-sebze", "tr-ogun", "tr-alisveris"]),
    ("tr-a1-11", "روز و وقت", "ورځ او وخت", "روزها، ماه‌ها و ساعت: Saat kaç?", "ورځې، میاشتې او وخت: Saat kaç?", ["tr-gunler", "tr-aylar", "tr-saat"]),
    ("tr-a1-12", "هر روز", "هره ورځ", "فعل‌های روزانه، زمان حال با -iyor و فعل در آخر جمله.", "ورځني فعلونه، اوسنی وخت له -iyor سره او فعل د جملې په پای کې.", ["tr-fiiller", "tr-iyor", "tr-gunluk"]),
    ("tr-a1-13", "منفی و سؤال", "منفي او پوښتنه", "منفی با -mıyor و değil، سؤال با mı و کلمه‌های سؤالی.", "منفي له -mıyor او değil سره، پوښتنه له mı او پوښتنیزو کلمو سره.", ["tr-olumsuz", "tr-mi-soru", "tr-soru-kelime"]),
    ("tr-a1-14", "بدن و احساس", "بدن او احساس", "اعضای بدن، احساس‌ها و نزد داکتر: … ağrıyor.", "د بدن غړي، احساسات او ډاکټر ته تګ: … ağrıyor.", ["tr-vucut", "tr-duygular", "tr-doktor"]),
    ("tr-a1-15", "لباس و هوا", "جامې او هوا", "لباس‌ها، giymek و takmak، و هوای امروز.", "جامې، giymek او takmak، او د نن هوا.", ["tr-giysi", "tr-giymek", "tr-hava"]),
    ("tr-a1-16", "فصل‌ها، طبیعت و حیوانات", "موسمونه، طبیعت او څاروي", "فصل‌ها، طبیعت با -de var، و حیوانات.", "موسمونه، طبیعت له -de var سره، او څاروي.", ["tr-mevsim", "tr-doga", "tr-hayvan"]),
    ("tr-a1-17", "صفت‌ها و مفعول", "صفتونه او مفعول", "صفت‌ها، متضادها و پسوند مفعول -ı.", "صفتونه، ضدونه او د مفعول وروستاړی -ı.", ["tr-sifat", "tr-zit", "tr-belirtme"]),
   ]),
]

LESSONS = [
  # --- tr-a1-09 food & drinks & fruit ---
  ("tr-yemek", "غذا", "خواړه",
   "ترکی حرف تعریف و جنس ندارد: ekmek یعنی «نان» یا «یک نان». فعل همیشه در آخر جمله می‌آید: Ekmek yiyorum (نان می‌خورم).",
   "ترکي آرتیکل او جنس نه لري: ekmek یعنې «ډوډۍ». فعل تل د جملې په پای کې راځي: Ekmek yiyorum (ډوډۍ خورم).",
   [("🍞", "ekmek", "نان", "ډوډۍ"), ("🍚", "pilav", "پلو", "پلاو"), ("🥩", "et", "گوشت", "غوښه"), ("🥚", "yumurta", "تخم مرغ", "هګۍ")],
   [("Ekmek ve pilav yiyorum.", "من نان و پلو می‌خورم.", "زه ډوډۍ او پلاو خورم."),
    ("Et çok lezzetli.", "گوشت خیلی مزه‌دار است.", "غوښه ډېره خوندوره ده."),
    ("Zahra bir yumurta yiyor.", "زهرا یک تخم مرغ می‌خورد.", "زهرا یوه هګۍ خوري.")]),

  ("tr-icecek", "نوشیدنی‌ها", "څښاکونه",
   "با içmek (نوشیدن) بگو چه می‌نوشی: Çay içiyorum. «… ister misin?» یعنی «… می‌خواهی؟».",
   "له içmek (څښل) سره ووایه چې څه څښې: Çay içiyorum. «… ister misin?» یعنې «… غواړې؟».",
   [("💧", "su", "آب", "اوبه"), ("🍵", "çay", "چای", "چای"), ("🥛", "süt", "شیر", "شيدې"), ("🧃", "meyve suyu", "آب میوه", "د مېوو اوبه")],
   [("Her sabah çay içiyorum.", "هر صبح چای می‌نوشم.", "هر سهار چای څښم."),
    ("Su ister misin?", "آب می‌خواهی؟", "اوبه غواړې؟"),
    ("Süt çok soğuk.", "شیر خیلی سرد است.", "شيدې ډېرې سړې دي.")]),

  ("tr-meyve", "میوه‌ها", "مېوې",
   "جمع با -ler یا -lar ساخته می‌شود (هماهنگی واکه‌ها): اگر واکهٔ آخر e، i، ö، ü باشد -ler (üzümler) و اگر a، ı، o، u باشد -lar (elmalar).",
   "جمع له -ler یا -lar سره جوړېږي (د غږیزو توريو همغږي): که وروستی غږیز e، i، ö، ü وي -ler (üzümler) او که a، ı، o، u وي -lar (elmalar).",
   [("🍎", "elma", "سیب", "مڼه"), ("🍌", "muz", "کیله", "کېله"), ("🍊", "portakal", "مالته", "مالټه"), ("🍇", "üzüm", "انگور", "انګور")],
   [("Herat'ın üzümleri çok tatlı.", "انگورهای هرات خیلی شیرین است.", "د هرات انګور ډېر خواږه دي."),
    ("Elma kırmızı.", "سیب سرخ است.", "مڼه سره ده."),
    ("Muzları çok seviyorum.", "کیله را خیلی دوست دارم.", "کېلې ډېرې خوښوم.")]),

  # --- tr-a1-10 vegetables, meals, shopping ---
  ("tr-sebze", "سبزی‌ها", "سابه",
   "سبزی‌های بازار را به ترکی بگو. بعد از عدد اسم جمع نمی‌شود: iki domates (دو بادنجان رومی)، نه iki domatesler.",
   "د بازار سابه په ترکي ووایه. له شمېرې وروسته نوم جمع نه کېږي: iki domates (دوه رومي بانجان)، نه iki domatesler.",
   [("🥔", "patates", "کچالو", "کچالو"), ("🍅", "domates", "بادنجان رومی", "رومي بانجان"), ("🥦", "sebze", "سبزی", "سابه"), ("🥗", "salata", "سلاته", "سلاته")],
   [("Patates ve domates alıyoruz.", "ما کچالو و بادنجان رومی می‌خریم.", "موږ کچالو او رومي بانجان اخلو."),
    ("Domatesler çok taze.", "بادنجان رومی‌ها خیلی تازه است.", "رومي بانجان ډېر تازه دي."),
    ("Annem salata yapıyor.", "مادرم سلاته درست می‌کند.", "مور مې سلاته جوړوي.")]),

  ("tr-ogun", "وعده‌های غذا", "د ورځې خواړه",
   "kahvaltı صبحانه است. yemek هم «غذا» است و هم «خوردن». «گرسنه‌ام» در ترکی Acıktım است (یعنی «گرسنه شدم»).",
   "kahvaltı ناری دی. yemek هم «خواړه» دي او هم «خوړل». «وږی یم» په ترکي کې Acıktım دی (یعنې «وږی شوم»).",
   [("🍳", "kahvaltı", "صبحانه", "ناری"), ("🍲", "öğle yemeği", "نان چاشت", "د غرمې ډوډۍ"), ("🌙", "akşam yemeği", "نان شب", "د ماښام ډوډۍ"), ("😋", "acıktım", "گرسنه شدم", "وږی شوم")],
   [("Kahvaltı saat yedide.", "صبحانه ساعت هفت است.", "ناری په اوو بجو دی."),
    ("Çok acıktım.", "خیلی گرسنه شدم.", "ډېر وږی شوم."),
    ("Akşam yemeğini birlikte yiyoruz.", "نان شب را با هم می‌خوریم.", "د ماښام ډوډۍ یوځای خورو.")]),

  ("tr-alisveris", "خرید", "پېرل",
   "در دکان بگو «… istiyorum» (… می‌خواهم) و قیمت را با «Kaç lira?» یا «Ne kadar?» بپرس. پول ترکیه لیره است.",
   "په دوکان کې ووایه «… istiyorum» (… غواړم) او بیه له «Kaç lira?» یا «Ne kadar?» سره وپوښته. د ترکیې پیسې لیره ده.",
   [("🙏", "istiyorum", "می‌خواهم", "غواړم"), ("💵", "Kaç lira", "چند لیره", "څو لیرې"), ("🛒", "pazar", "بازار", "بازار"), ("💰", "para", "پول", "پیسې")],
   [("Bir kilo elma istiyorum.", "یک کیلو سیب می‌خواهم.", "یو کیلو مڼې غواړم."),
    ("Ekmek kaç lira?", "نان چند لیره است؟", "ډوډۍ په څو لیرې ده؟"),
    ("Bu on lira.", "این ده لیره است.", "دا لس لیرې ده.")]),

  # --- tr-a1-11 days, months, time ---
  ("tr-gunler", "روزهای هفته", "د اونۍ ورځې",
   "روزها: pazartesi، salı، çarşamba، perşembe، cuma، cumartesi، pazar. دقت کن: pazar هم «یکشنبه» است و هم «بازار». «روز جمعه» = cuma günü.",
   "ورځې: pazartesi، salı، çarşamba، perşembe، cuma، cumartesi، pazar. پام کوه: pazar هم «یکشنبه» ده او هم «بازار». «د جمعې په ورځ» = cuma günü.",
   [("1️⃣", "pazartesi", "دوشنبه", "دوشنبه"), ("🕌", "cuma", "جمعه", "جمعه"), ("🎉", "hafta sonu", "آخر هفته", "د اونۍ پای"), ("📅", "bugün", "امروز", "نن")],
   [("Bugün pazartesi.", "امروز دوشنبه است.", "نن دوشنبه ده."),
    ("Cuma günü büyükanneme gidiyoruz.", "روز جمعه پیش مادرکلانم می‌رویم.", "د جمعې په ورځ انا ته ځو."),
    ("Hafta sonu ne yapıyorsun?", "آخر هفته چه کار می‌کنی؟", "د اونۍ په پای څه کوې؟")]),

  ("tr-aylar", "ماه‌ها و سال", "میاشتې او کال",
   "ماه‌های ترکی نام خودشان را دارند: ocak (جنوری)، şubat، mart … temmuz (جولای). «در» با پسوند -da/-de/-ta/-te: ocakta (در جنوری)، temmuzda.",
   "د ترکي میاشتو خپل نومونه دي: ocak (جنوري)، şubat، mart … temmuz (جولای). «په … کې» له -da/-de/-ta/-te سره: ocakta (په جنوري کې)، temmuzda.",
   [("❄️", "ocak", "جنوری", "جنوري"), ("☀️", "temmuz", "جولای", "جولای"), ("🗓️", "ay", "ماه", "میاشت"), ("📆", "yıl", "سال", "کال")],
   [("Ocakta hava soğuk.", "در جنوری هوا سرد است.", "په جنوري کې هوا سړه ده."),
    ("Doğum günüm temmuzda.", "تولدم در جولای است.", "زما د زېږون ورځ په جولای کې ده."),
    ("Bir yılda on iki ay var.", "یک سال دوازده ماه دارد.", "یو کال دولس میاشتې لري.")]),

  ("tr-saat", "ساعت چند است؟", "څو بجې دي؟",
   "بپرس Saat kaç? جواب: Saat sekiz (ساعت هشت). «نیم» = buçuk: sekiz buçuk. برای «ساعت چند؟» یک کار بگو Saat kaçta? و جواب: sekizde.",
   "وپوښته Saat kaç? ځواب: Saat sekiz (اته بجې). «نیم» = buçuk: sekiz buçuk. د یو کار د وخت لپاره ووایه Saat kaçta? او ځواب: sekizde.",
   [("❓", "Saat kaç", "ساعت چند است", "څو بجې دي"), ("🕰️", "saat", "ساعت", "ساعت"), ("🌓", "buçuk", "نیم", "نیم"), ("🕒", "çeyrek", "ربع", "پاو")],
   [("Saat sekiz.", "ساعت هشت است.", "اته بجې دي."),
    ("Saat sekiz buçuk.", "ساعت هشت و نیم است.", "اته نیمې بجې دي."),
    ("Pardon, saat kaç?", "ببخشید، ساعت چند است؟", "بښنه غواړم، څو بجې دي؟")]),

  # --- tr-a1-12 verbs, -iyor, routine ---
  ("tr-fiiller", "فعل‌های روزانه", "ورځني فعلونه",
   "مصدر ترکی به -mek یا -mak ختم می‌شود. اگر واکهٔ آخر ریشه e، i، ö، ü باشد -mek (gitmek) و اگر a، ı، o، u باشد -mak (uyumak).",
   "د ترکي مصدر په -mek یا -mak پای ته رسېږي. که د رېښې وروستی غږیز e، i، ö، ü وي -mek (gitmek) او که a، ı، o، u وي -mak (uyumak).",
   [("🍽️", "yemek", "خوردن", "خوړل"), ("😴", "uyumak", "خوابیدن", "ویده کېدل"), ("🚶", "gitmek", "رفتن", "تلل"), ("📖", "öğrenmek", "آموختن", "زده کول")],
   [("Türkçe öğreniyorum.", "ترکی می‌آموزم.", "ترکي زده کوم."),
    ("Biz okula gidiyoruz.", "ما به مکتب می‌رویم.", "موږ ښوونځي ته ځو."),
    ("Bebek uyuyor.", "کودک خواب است.", "ماشوم ویده دی.")]),

  ("tr-iyor", "زمان حال -iyor", "اوسنی وخت -iyor",
   "زمان حال: ریشه + -iyor + پسوند شخص: yaşıyorum، yaşıyorsun، yaşıyor، yaşıyoruz. -iyor با هماهنگی واکه‌ها -ıyor، -uyor، -üyor هم می‌شود. اگر ریشه به واکه ختم شود، آن واکه می‌افتد: yaşa → yaşıyor.",
   "اوسنی وخت: رېښه + -iyor + د شخص وروستاړی: yaşıyorum، yaşıyorsun، yaşıyor، yaşıyoruz. -iyor د غږیزو همغږۍ له مخې -ıyor، -uyor، -üyor هم کېږي. که رېښه په غږیز پای ته ورسېږي، هغه غږیز لوېږي: yaşa → yaşıyor.",
   [("🙋", "yaşıyorum", "زندگی می‌کنم", "اوسېږم"), ("👉", "yaşıyorsun", "زندگی می‌کنی", "اوسېږې"), ("👤", "yaşıyor", "زندگی می‌کند", "اوسېږي"), ("👥", "yaşıyoruz", "زندگی می‌کنیم", "اوسېږو")],
   [("Kabil'de yaşıyorum.", "در کابل زندگی می‌کنم.", "په کابل کې اوسېږم."),
    ("Nerede yaşıyorsun?", "کجا زندگی می‌کنی؟", "چېرته اوسېږې؟"),
    ("Farid İstanbul'da yaşıyor.", "فرید در استانبول زندگی می‌کند.", "فرید په استانبول کې اوسېږي.")]),

  ("tr-gunluk", "کارهای هر روز", "د هرې ورځې کارونه",
   "ترتیب جملهٔ ترکی: فاعل + زمان + جا یا مفعول + فعل. فعل همیشه آخر است: (Ben) saat altıda kalkıyorum. ضمیر را معمولاً نمی‌گوییم، چون پسوند فعل شخص را نشان می‌دهد.",
   "د ترکي جملې ترتیب: فاعل + وخت + ځای یا مفعول + فعل. فعل تل په پای کې دی: (Ben) saat altıda kalkıyorum. ضمیر معمولاً نه وایو، ځکه د فعل وروستاړی شخص ښيي.",
   [("⏰", "kalkmak", "برخاستن", "پاڅېدل"), ("🪥", "diş fırçalamak", "دندان شستن", "غاښونه مینځل"), ("🚌", "otobüse binmek", "سوار بس شدن", "په بس کې سپرېدل"), ("🏠", "eve dönmek", "به خانه برگشتن", "کور ته راستنېدل")],
   [("Saat altıda kalkıyorum.", "ساعت شش برمی‌خیزم.", "په شپږو بجو پاڅېږم."),
    ("Sonra dişlerimi fırçalıyorum.", "بعد دندان‌هایم را می‌شویم.", "بیا خپل غاښونه مینځم."),
    ("Akşam eve dönüyorum.", "شام به خانه برمی‌گردم.", "ماښام کور ته راستنېږم.")]),

  # --- tr-a1-13 negation, mı questions, question words ---
  ("tr-olumsuz", "منفی: -mıyor، değil، yok", "منفي: -mıyor، değil، yok",
   "فعل منفی: ریشه + -me/-ma؛ با -iyor می‌شود -miyor، -mıyor، -muyor، -müyor: gelmiyorum، içmiyorum. برای اسم و صفت değil (pahalı değil). «ندارم/نیست» = yok (arabam yok).",
   "منفي فعل: رېښه + -me/-ma؛ له -iyor سره -miyor، -mıyor، -muyor، -müyor کېږي: gelmiyorum، içmiyorum. د نوم او صفت لپاره değil (pahalı değil). «نه لرم/نشته» = yok (arabam yok).",
   [("🚫", "değil", "نیست (برای اسم و صفت)", "نه دی (د نوم او صفت لپاره)"), ("🈳", "yok", "وجود ندارد", "نشته"), ("❌", "gelmiyorum", "نمی‌آیم", "نه راځم"), ("🙅", "hayır", "نخیر", "نه")],
   [("Arabam yok.", "من موتر ندارم.", "زه موټر نه لرم."),
    ("Bu pahalı değil.", "این گران نیست.", "دا ګران نه دی."),
    ("Hayır, kahve içmiyorum.", "نخیر، قهوه نمی‌نوشم.", "نه، قهوه نه څښم.")]),

  ("tr-mi-soru", "سؤال بلی یا نخیر با mı", "د هو یا نه پوښتنه له mı سره",
   "سؤال بلی/نخیر با ذرهٔ mı ساخته می‌شود که جدا نوشته می‌شود و با هماهنگی واکه‌ها mı، mi، mu، mü است: Yorgun musun? Çay var mı?",
   "د هو/نه پوښتنه له mı ذرې سره جوړېږي چې بېله لیکل کېږي او د غږیزو همغږۍ له مخې mı، mi، mu، mü ده: Yorgun musun? Çay var mı?",
   [("❔", "mi", "آیا (ذرهٔ سؤال)", "ایا (د پوښتنې ذره)"), ("👍", "evet", "بلی", "هو"), ("🫙", "var mı", "آیا هست", "ایا شته"), ("🤷", "belki", "شاید", "ښايي")],
   [("Zamanın var mı?", "وقت داری؟", "وخت لرې؟"),
    ("Yorgun musun?", "خسته هستی؟", "ستړی یې؟"),
    ("Gulnaz bugün geliyor mu?", "آیا گلناز امروز می‌آید؟", "ایا ګلناز نن راځي؟")]),

  ("tr-soru-kelime", "کلمه‌های سؤالی", "پوښتنیزې کلمې",
   "کلمهٔ سؤالی معمولاً درست پیش از فعل می‌آید و فعل باز هم آخر است: Nerede yaşıyorsun? با کلمهٔ سؤالی دیگر mı لازم نیست.",
   "پوښتنیزه کلمه معمولاً له فعل مخکې راځي او فعل بیا هم په پای کې وي: Nerede yaşıyorsun? له پوښتنیزې کلمې سره نور mı ته اړتیا نشته.",
   [("🤔", "ne", "چه", "څه"), ("📍", "nerede", "کجا", "چېرته"), ("⏳", "ne zaman", "چه وقت", "کله"), ("🧑", "kim", "کی", "څوک")],
   [("Adın ne?", "نامت چیست؟", "نوم دې څه دی؟"),
    ("Ne zaman geliyorsun?", "چه وقت می‌آیی؟", "کله راځې؟"),
    ("Kitap nerede?", "کتاب کجاست؟", "کتاب چېرته دی؟")]),

  # --- tr-a1-14 body, feelings, doctor ---
  ("tr-vucut", "بدن", "بدن",
   "اعضای بدن را با پسوند ملکی بگو: başım (سرم)، gözüm (چشمم)، elim (دستم). پسوند «ـم» با هماهنگی واکه‌ها -ım، -im، -um، -üm است.",
   "د بدن غړي له ملکي وروستاړي سره ووایه: başım (زما سر)، gözüm (زما سترګه)، elim (زما لاس). دا وروستاړی د غږیزو همغږۍ له مخې -ım، -im، -um، -üm دی.",
   [("🙆", "baş", "سر", "سر"), ("👁️", "göz", "چشم", "سترګه"), ("✋", "el", "دست", "لاس"), ("🫃", "karın", "شکم", "خېټه")],
   [("Ellerimi yıkıyorum.", "دست‌هایم را می‌شویم.", "خپل لاسونه مینځم."),
    ("Bebeğin gözleri büyük.", "چشم‌های کودک کلان است.", "د ماشوم سترګې لویې دي."),
    ("Zaid'in eli soğuk.", "دست زید سرد است.", "د زید لاس سوړ دی.")]),

  ("tr-duygular", "احساس‌ها", "احساسات",
   "«هستم» در ترکی پسوند است: mutluyum (خوشحالم)، yorgunsun (خسته‌ای)، hastayız (مریض هستیم). برای «او» پسوند لازم نیست: Aida yorgun.",
   "«یم» په ترکي کې وروستاړی دی: mutluyum (خوشحاله یم)، yorgunsun (ستړی یې)، hastayız (ناروغ یو). د «هغه» لپاره وروستاړی نه غواړي: Aida yorgun.",
   [("😊", "mutlu", "خوشحال", "خوشحاله"), ("😢", "üzgün", "غمگین", "خپه"), ("🥱", "yorgun", "خسته", "ستړی"), ("🤒", "hasta", "مریض", "ناروغ")],
   [("Bugün çok mutluyum.", "امروز خیلی خوشحالم.", "نن ډېر خوشحاله یم."),
    ("Aida biraz yorgun.", "آیدا کمی خسته است.", "آیدا لږه ستړې ده."),
    ("Neden üzgünsün?", "چرا غمگین هستی؟", "ولې خپه یې؟")]),

  ("tr-doktor", "نزد داکتر", "ډاکټر ته",
   "برای درد بگو: عضو + پسوند ملکی + ağrıyor: Başım ağrıyor (سرم درد می‌کند)، Karnım ağrıyor. داکتر می‌پرسد: Neyiniz var? (چه مشکلی دارید؟). با داکتر siz (شما) بگو.",
   "د درد لپاره ووایه: غړی + ملکي وروستاړی + ağrıyor: Başım ağrıyor (سر مې درد کوي)، Karnım ağrıyor. ډاکټر پوښتي: Neyiniz var? (څه ستونزه لرئ؟). له ډاکټر سره siz (تاسو) ووایه.",
   [("🤕", "ağrıyor", "درد می‌کند", "درد کوي"), ("🩺", "doktor", "داکتر", "ډاکټر"), ("💊", "ilaç", "دوا", "درمل"), ("🌡️", "ateş", "تب", "تبه")],
   [("Başım çok ağrıyor.", "سرم خیلی درد می‌کند.", "سر مې ډېر درد کوي."),
    ("Ateşim var.", "تب دارم.", "تبه لرم."),
    ("Günde iki kez ilaç alın.", "روزی دو بار دوا بخورید.", "په ورځ کې دوه ځله درمل وخورئ.")]),

  # --- tr-a1-15 clothes, giymek, weather ---
  ("tr-giysi", "لباس‌ها", "جامې",
   "صفت و رنگ پیش از اسم می‌آیند: beyaz gömlek (پیراهن سفید). «یک … سفید» = beyaz bir gömlek؛ bir بین صفت و اسم می‌آید.",
   "صفت او رنګ له نوم مخکې راځي: beyaz gömlek (سپین کمیس). «یو سپین …» = beyaz bir gömlek؛ bir د صفت او نوم ترمنځ راځي.",
   [("👔", "gömlek", "پیراهن", "کمیس"), ("👖", "pantolon", "پتلون", "پتلون"), ("👞", "ayakkabı", "بوت", "بوټ"), ("🧥", "ceket", "کرتی", "جاکټ")],
   [("Beyaz bir gömlek istiyorum.", "یک پیراهن سفید می‌خواهم.", "یو سپین کمیس غواړم."),
    ("Bu pantolon çok güzel.", "این پتلون خیلی زیباست.", "دا پتلون ډېر ښکلی دی."),
    ("Ayakkabılarım yeni.", "بوت‌هایم نو است.", "زما بوټان نوي دي.")]),

  ("tr-giymek", "پوشیدن: giymek و takmak", "اغوستل: giymek او takmak",
   "giymek برای لباس است (ceket giyiyorum). برای کلاه، عینک و ساعت takmak می‌گوییم (şapka takıyorum). «از تن کشیدن» = çıkarmak.",
   "giymek د جامو لپاره دی (ceket giyiyorum). د خولۍ، عینکو او ساعت لپاره takmak وایو (şapka takıyorum). «ایستل» = çıkarmak.",
   [("🧥", "giymek", "پوشیدن", "اغوستل"), ("👟", "çıkarmak", "از تن کشیدن", "ایستل"), ("🧢", "takmak", "به سر یا چشم کردن (کلاه، عینک)", "پر سر یا سترګو کول (خولۍ، عینکې)"), ("🥶", "üşümek", "سردی خوردن", "یخ کېدل")],
   [("Kışın kalın ceket giyiyorum.", "در زمستان کرتی ضخیم می‌پوشم.", "په ژمي کې پنډ جاکټ اغوندم."),
    ("Lütfen ayakkabılarını çıkar.", "لطفاً بوت‌هایت را بکش.", "مهرباني وکړه، بوټان دې وباسه."),
    ("Saad şapka takıyor çünkü üşüyor.", "سعد کلاه می‌گذارد چون سردش است.", "سعد خولۍ پر سر کوي ځکه چې یخ یې دی.")]),

  ("tr-hava", "هوا", "هوا",
   "بپرس Hava nasıl? (هوا چطور است؟). «باران می‌بارد» = Yağmur yağıyor و «برف می‌بارد» = Kar yağıyor.",
   "وپوښته Hava nasıl? (هوا څنګه ده؟). «باران ورېږي» = Yağmur yağıyor او «واوره ورېږي» = Kar yağıyor.",
   [("🌤️", "hava", "هوا", "هوا"), ("☀️", "güneşli", "آفتابی", "لمریز"), ("🌧️", "yağmur", "باران", "باران"), ("🌨️", "kar", "برف", "واوره")],
   [("Bugün hava güneşli.", "امروز هوا آفتابی است.", "نن هوا لمریزه ده."),
    ("Yağmur yağıyor.", "باران می‌بارد.", "باران ورېږي."),
    ("Kabil'de kar yağıyor.", "در کابل برف می‌بارد.", "په کابل کې واوره ورېږي.")]),

  # --- tr-a1-16 seasons, nature, animals ---
  ("tr-mevsim", "فصل‌ها", "موسمونه",
   "فصل‌ها: ilkbahar، yaz، sonbahar، kış. «در زمستان» = kışın و «در تابستان» = yazın؛ برای بهار و خزان بگو ilkbaharda، sonbaharda.",
   "موسمونه: ilkbahar، yaz، sonbahar، kış. «په ژمي کې» = kışın او «په دوبي کې» = yazın؛ د پسرلي او منې لپاره ووایه ilkbaharda، sonbaharda.",
   [("🌸", "ilkbahar", "بهار", "پسرلی"), ("🏖️", "yaz", "تابستان", "دوبی"), ("🍂", "sonbahar", "خزان", "منی"), ("⛄", "kış", "زمستان", "ژمی")],
   [("Kışın Kabil çok soğuk.", "در زمستان کابل خیلی سرد است.", "په ژمي کې کابل ډېر سوړ وي."),
    ("Yazın İzmir'e gidiyoruz.", "در تابستان به ازمیر می‌رویم.", "په دوبي کې ازمیر ته ځو."),
    ("En sevdiğim mevsim ilkbahar.", "فصل دلخواهم بهار است.", "زما تر ټولو خوښ موسم پسرلی دی.")]),

  ("tr-doga", "طبیعت", "طبیعت",
   "برای «در … هست» بگو اسم + -da/-de + var: Dağda kar var (در کوه برف هست). بعد از ç، f، h، k، p، s، ş، t پسوند -ta/-te می‌شود: ağaçta.",
   "د «په … کې شته» لپاره ووایه نوم + -da/-de + var: Dağda kar var (په غره کې واوره شته). له ç، f، h، k، p، s، ş، t وروسته وروستاړی -ta/-te کېږي: ağaçta.",
   [("⛰️", "dağ", "کوه", "غر"), ("🏞️", "nehir", "دریا", "سیند"), ("🌳", "ağaç", "درخت", "ونه"), ("🌼", "çiçek", "گل", "ګل")],
   [("Afganistan'da çok dağ var.", "در افغانستان کوه زیاد است.", "په افغانستان کې ډېر غرونه دي."),
    ("Nehrin yanında ağaçlar var.", "کنار دریا درخت‌ها هست.", "د سیند تر څنګ ونې دي."),
    ("Bahçede güzel çiçekler var.", "در باغ گل‌های زیبا هست.", "په باغ کې ښکلي ګلان دي.")]),

  ("tr-hayvan", "حیوانات", "څاروي",
   "جمع حیوانات با -ler/-lar: kediler، kuşlar، atlar. «… دارم» = …(i)m var: bir kedim var (یک پشک دارم).",
   "د څارویو جمع له -ler/-lar سره: kediler، kuşlar، atlar. «… لرم» = …(i)m var: bir kedim var (یوه پیشو لرم).",
   [("🐕", "köpek", "سگ", "سپی"), ("🐈", "kedi", "پشک", "پیشو"), ("🐦", "kuş", "پرنده", "مرغۍ"), ("🐎", "at", "اسپ", "آس")],
   [("Zaid'in bir köpeği var.", "زید یک سگ دارد.", "زید یو سپی لري."),
    ("Kuşlar ağaçta.", "پرنده‌ها روی درخت هستند.", "مرغۍ په ونه کې دي."),
    ("Köyümüzde iki at var.", "در قریهٔ ما دو اسپ هست.", "زموږ په کلي کې دوه آسونه دي.")]),

  # --- tr-a1-17 adjectives, opposites, accusative ---
  ("tr-sifat", "صفت‌ها", "صفتونه",
   "صفت پیش از اسم می‌آید و هیچ‌وقت تغییر نمی‌کند: büyük ev، büyük evler. «یک خانهٔ کلان» = büyük bir ev.",
   "صفت له نوم مخکې راځي او هېڅکله نه بدلېږي: büyük ev، büyük evler. «یو لوی کور» = büyük bir ev.",
   [("🏰", "büyük", "کلان", "لوی"), ("🐭", "küçük", "خورد", "کوچنی"), ("🌹", "güzel", "زیبا", "ښکلی"), ("💎", "pahalı", "گران", "ګران")],
   [("Büyük bir evimiz var.", "ما یک خانهٔ کلان داریم.", "موږ یو لوی کور لرو."),
    ("Bu çanta çok pahalı.", "این بکس خیلی گران است.", "دا بکس ډېر ګران دی."),
    ("Herat güzel bir şehir.", "هرات یک شهر زیباست.", "هرات یو ښکلی ښار دی.")]),

  ("tr-zit", "متضادها", "ضدونه",
   "صفت‌ها را جفت‌جفت یاد بگیر: sıcak ↔ soğuk، eski ↔ yeni. eski برای چیزهاست؛ برای آدم «پیر» = yaşlı.",
   "صفتونه جوړه جوړه زده کړه: sıcak ↔ soğuk، eski ↔ yeni. eski د شیانو لپاره دی؛ د انسان لپاره «زوړ» = yaşlı.",
   [("🔥", "sıcak", "گرم", "ګرم"), ("🧊", "soğuk", "سرد", "سوړ"), ("📻", "eski", "کهنه", "زوړ"), ("✨", "yeni", "نو", "نوی")],
   [("Çay sıcak, su soğuk.", "چای گرم است و آب سرد.", "چای ګرم دی او اوبه سړې."),
    ("Telefonum eski.", "تلفونم کهنه است.", "زما ټیلیفون زوړ دی."),
    ("Araba yeni, eski değil.", "موتر نو است، کهنه نیست.", "موټر نوی دی، زوړ نه دی.")]),

  ("tr-belirtme", "مفعول معین: -ı", "ټاکلی مفعول: -ı",
   "مفعول معین (همان چیز مشخص، مثل «را») پسوند -ı، -i، -u، -ü می‌گیرد: Elmayı yiyorum (سیب را می‌خورم). بعد از واکه y می‌آید: elma → elmayı، su → suyu. مفعول نامعین پسوند ندارد: Elma yiyorum. p آخر به b تبدیل می‌شود: kitap → kitabı.",
   "ټاکلی مفعول (هماغه معلوم شی) -ı، -i، -u، -ü وروستاړی اخلي: Elmayı yiyorum (هغه مڼه خورم). له غږیز وروسته y راځي: elma → elmayı، su → suyu. ناټاکلی مفعول وروستاړی نه لري: Elma yiyorum. وروستی p په b بدلېږي: kitap → kitabı.",
   [("🍎", "elmayı", "سیب را (همان سیب)", "هغه مڼه (ټاکلې)"), ("📕", "kitabı", "کتاب را", "هغه کتاب (ټاکلی)"), ("💧", "suyu", "آب را", "هغې اوبه (ټاکلې)"), ("🫵", "seni", "تو را", "تا")],
   [("Elmayı yiyorum.", "سیب را می‌خورم.", "هغه مڼه خورم."),
    ("Kitabı masaya koyuyorum.", "کتاب را روی میز می‌گذارم.", "کتاب په مېز ږدم."),
    ("Seni çok seviyorum.", "تو را خیلی دوست دارم.", "تا ډېر خوښوم.")]),
]


def S(text, fa, ps, wrong):
    return {"text": text, "meaning": {"fa": fa, "ps": ps}, "wrong": wrong}


def Q(prompt, options, answer):
    return {"prompt": prompt, "options": options, "answer": answer}


MORE = {
  "tr-a1-09": {
    "sentences": [
      S("Ben her sabah çay içiyorum.", "من هر صبح چای می‌نوشم.", "زه هر سهار چای څښم.",
        ["Ben her sabah çay içiyorsun.", "Ben her sabah çay içiyor."]),
      S("Biz et ve pilav yiyoruz.", "ما گوشت و پلو می‌خوریم.", "موږ غوښه او پلاو خورو.",
        ["Biz et ve pilav yiyorum.", "Biz et ve pilav yiyorsun."]),
      S("Elmalar çok tatlı.", "سیب‌ها خیلی شیرین است.", "مڼې ډېرې خوږې دي.",
        ["Elmaler çok tatlı.", "Elmalır çok tatlı."]),
    ],
    "reading": {
      "passage": ["Farid Herat'ta yaşıyor.", "Sabah ekmek ve bir yumurta yiyor.", "Siyah çay içiyor.",
                  "Öğlen et ve pilav yiyor.", "Sonra Herat'ın üzümlerini yiyor."],
      "questions": [
        Q("Farid sabah ne içiyor?", ["Meyve suyu", "Siyah çay", "Su"], 1),
        Q("Farid öğlen ne yiyor?", ["Ekmek ve yumurta", "Et ve pilav", "Muz"], 1),
        Q("Üzümler nereden?", ["Kabil'den", "Ankara'dan", "Herat'tan"], 2),
      ],
    },
  },
  "tr-a1-10": {
    "sentences": [
      S("Ben bir kilo domates istiyorum.", "من یک کیلو بادنجان رومی می‌خواهم.", "زه یو کیلو رومي بانجان غواړم.",
        ["Ben bir kilo domates istiyoruz.", "Ben bir kilo domates istiyor."]),
      S("Salata kaç lira?", "سلاته چند لیره است؟", "سلاته په څو لیرې ده؟",
        ["Salata kim lira?", "Salata nerede lira?"]),
      S("Kahvaltıda ekmek yiyorum.", "در صبحانه نان می‌خورم.", "په ناري کې ډوډۍ خورم.",
        ["Kahvaltıde ekmek yiyorum.", "Kahvaltıta ekmek yiyorum."]),
    ],
    "reading": {
      "passage": ["Zahra pazara gidiyor.", "Patates ve domates istiyor.", "Bir kilo patates yirmi lira.",
                  "Domatesler otuz lira.", "Akşam Zahra aile için çorba yapıyor."],
      "questions": [
        Q("Zahra ne istiyor?", ["Elma ve muz", "Patates ve domates", "Et ve pilav"], 1),
        Q("Bir kilo patates kaç lira?", ["On lira", "Yirmi lira", "Elli lira"], 1),
        Q("Zahra akşam ne yapıyor?", ["Çorba", "Pilav", "Çay"], 0),
      ],
    },
  },
  "tr-a1-11": {
    "sentences": [
      S("Saat sekiz buçuk.", "ساعت هشت و نیم است.", "اته نیمې بجې دي.",
        ["Saat sekiz yarım.", "Saat sekiz çeyrek."]),
      S("Ocakta hava çok soğuk.", "در جنوری هوا خیلی سرد است.", "په جنوري کې هوا ډېره سړه ده.",
        ["Ocakte hava çok soğuk.", "Ocakda hava çok soğuk."]),
      S("Saat kaçta kalkıyorsun?", "ساعت چند برمی‌خیزی؟", "په څو بجو پاڅېږې؟",
        ["Saat kaçte kalkıyorsun?", "Saat nerede kalkıyorsun?"]),
    ],
    "reading": {
      "passage": ["Bugün cumartesi.", "Aida saat sekizde kalkıyor.", "Saat dokuzda kahvaltı yapıyor.",
                  "Öğleden sonra arkadaşıyla parka gidiyor.", "Pazartesi günü okula gidiyor."],
      "questions": [
        Q("Bugün hangi gün?", ["Cuma", "Cumartesi", "Pazar"], 1),
        Q("Aida saat kaçta kalkıyor?", ["Yedide", "Sekizde", "Dokuzda"], 1),
        Q("Aida pazartesi nereye gidiyor?", ["Parka", "Okula", "Pazara"], 1),
      ],
    },
  },
  "tr-a1-12": {
    "sentences": [
      S("Ben her gün Türkçe öğreniyorum.", "من هر روز ترکی می‌آموزم.", "زه هره ورځ ترکي زده کوم.",
        ["Ben her gün Türkçe öğreniyoruz.", "Ben her gün Türkçe öğreniyor."]),
      S("Saad saat yedide kalkıyor.", "سعد ساعت هفت برمی‌خیزد.", "سعد په اوو بجو پاڅېږي.",
        ["Saad saat yedide kalkıyorum.", "Saad saat yedide kalkıyorsun."]),
      S("Biz okula gidiyoruz.", "ما به مکتب می‌رویم.", "موږ ښوونځي ته ځو.",
        ["Biz okula gidiyorum.", "Biz okula gidiyorsunuz."]),
    ],
    "reading": {
      "passage": ["Gulnaz Kabil'de yaşıyor.", "Her sabah saat altıda kalkıyor.", "Dişlerini fırçalıyor ve kahvaltı yapıyor.",
                  "Sonra otobüsle işe gidiyor.", "Akşam eve dönüyor ve kitap okuyor."],
      "questions": [
        Q("Gulnaz saat kaçta kalkıyor?", ["Altıda", "Sekizde", "Onda"], 0),
        Q("Gulnaz işe nasıl gidiyor?", ["Arabayla", "Otobüsle", "Yürüyerek"], 1),
        Q("Gulnaz akşam ne yapıyor?", ["Kitap okuyor", "Televizyon izliyor", "Uyuyor"], 0),
      ],
    },
  },
  "tr-a1-13": {
    "sentences": [
      S("Ben kahve içmiyorum.", "من قهوه نمی‌نوشم.", "زه قهوه نه څښم.",
        ["Ben kahve içmıyorum.", "Ben kahve içmiyorsun."]),
      S("Yorgun musun?", "خسته هستی؟", "ستړی یې؟",
        ["Yorgun misin?", "Yorgun mısın?"]),
      S("Nerede yaşıyorsun?", "کجا زندگی می‌کنی؟", "چېرته اوسېږې؟",
        ["Kim yaşıyorsun?", "Nereye yaşıyorsun?"]),
    ],
    "reading": {
      "passage": ["Zaid bir öğrenci.", "Zaid'in arabası yok.", "Okula otobüsle gidiyor.",
                  "Kahve içmiyor, çay içiyor.", "Cuma günü okula gitmiyor."],
      "questions": [
        Q("Zaid'in arabası var mı?", ["Evet, var.", "Hayır, yok."], 1),
        Q("Zaid ne içiyor?", ["Kahve", "Çay", "Süt"], 1),
        Q("Zaid hangi gün okula gitmiyor?", ["Pazartesi", "Cuma", "Salı"], 1),
      ],
    },
  },
  "tr-a1-14": {
    "sentences": [
      S("Başım çok ağrıyor.", "سرم خیلی درد می‌کند.", "سر مې ډېر درد کوي.",
        ["Başım çok ağrıyorum.", "Başım çok ağrıyorsun."]),
      S("Bugün çok yorgunum.", "امروز خیلی خسته‌ام.", "نن ډېر ستړی یم.",
        ["Bugün çok yorgunım.", "Bugün çok yorgunüm."]),
      S("Yarın doktora gidiyorum.", "فردا نزد داکتر می‌روم.", "سبا ډاکټر ته ځم.",
        ["Yarın doktorda gidiyorum.", "Yarın doktordan gidiyorum."]),
    ],
    "reading": {
      "passage": ["Saad bugün hasta.", "Başı ağrıyor ve ateşi var.", "Annesiyle doktora gidiyor.",
                  "Doktor ona ilaç veriyor.", "Saad iki gün evde dinleniyor."],
      "questions": [
        Q("Saad'ın neresi ağrıyor?", ["Başı", "Eli", "Karnı"], 0),
        Q("Saad kiminle doktora gidiyor?", ["Babasıyla", "Annesiyle", "Arkadaşıyla"], 1),
        Q("Saad kaç gün evde dinleniyor?", ["Bir", "İki", "Üç"], 1),
      ],
    },
  },
  "tr-a1-15": {
    "sentences": [
      S("Ben kışın ceket giyiyorum.", "من در زمستان کرتی می‌پوشم.", "زه په ژمي کې جاکټ اغوندم.",
        ["Ben kışın ceket takıyorum.", "Ben kışın ceket giyiyor."]),
      S("Bugün yağmur yağıyor.", "امروز باران می‌بارد.", "نن باران ورېږي.",
        ["Bugün yağmur yağıyorum.", "Bugün yağmur yağıyorsun."]),
      S("Aida gözlük takıyor.", "آیدا عینک می‌زند.", "آیدا عینکې پر سترګو کوي.",
        ["Aida gözlük giyiyor.", "Aida gözlük takıyorum."]),
    ],
    "reading": {
      "passage": ["Bugün Kabil'de hava soğuk.", "Sabah kar yağıyor.", "Aida kalın bir ceket giyiyor.",
                  "Başına bir şapka takıyor.", "Öğleden sonra hava güneşli."],
      "questions": [
        Q("Kabil'de hava nasıl?", ["Sıcak", "Soğuk", "Yağmurlu"], 1),
        Q("Aida ne giyiyor?", ["Kalın bir ceket", "Beyaz bir gömlek", "Yeni bir pantolon"], 0),
        Q("Öğleden sonra hava nasıl?", ["Karlı", "Güneşli", "Yağmurlu"], 1),
      ],
    },
  },
  "tr-a1-16": {
    "sentences": [
      S("Kışın dağlarda kar var.", "در زمستان در کوه‌ها برف هست.", "په ژمي کې په غرونو کې واوره وي.",
        ["Kışın dağlerde kar var.", "Kışın dağlarta kar var."]),
      S("Bahçede iki kedi var.", "در باغ دو پشک هست.", "په باغ کې دوه پیشوګانې دي.",
        ["Bahçede iki kediler var.", "Bahçeda iki kedi var."]),
      S("Yazın İzmir'e gidiyoruz.", "در تابستان به ازمیر می‌رویم.", "په دوبي کې ازمیر ته ځو.",
        ["Yazın İzmir'a gidiyoruz.", "Yazın İzmir'de gidiyoruz."]),
    ],
    "reading": {
      "passage": ["Farid'in ailesi ilkbaharda Bamyan'a gidiyor.", "İlkbaharda Bamyan çok güzel.", "Dağlar yüksek ve nehirler temiz.",
                  "Ağaçlarda kuşlar var.", "Farid bir köyde atları görüyor."],
      "questions": [
        Q("Aile nereye gidiyor?", ["Herat'a", "Bamyan'a", "İstanbul'a"], 1),
        Q("Ağaçlarda ne var?", ["Kediler", "Kuşlar", "Atlar"], 1),
        Q("Farid köyde ne görüyor?", ["Atları", "Köpekleri", "Çiçekleri"], 0),
      ],
    },
  },
  "tr-a1-17": {
    "sentences": [
      S("Ben elmayı yiyorum.", "من سیب را می‌خورم.", "زه هغه مڼه خورم.",
        ["Ben elmayi yiyorum.", "Ben elmaı yiyorum."]),
      S("Farid suyu içiyor.", "فرید آب را می‌نوشد.", "فرید هغه اوبه څښي.",
        ["Farid suyı içiyor.", "Farid suyü içiyor."]),
      S("Kitabı masaya koyuyorum.", "کتاب را روی میز می‌گذارم.", "کتاب په مېز ږدم.",
        ["Kitapı masaya koyuyorum.", "Kitabi masaya koyuyorum."]),
    ],
    "reading": {
      "passage": ["Zahra'nın yeni bir çantası var.", "Yeni çanta büyük ve kırmızı.", "Eski çantası küçük ve siyah.",
                  "Zahra yeni çantayı çok seviyor.", "Eski çantayı kız kardeşine veriyor."],
      "questions": [
        Q("Yeni çanta nasıl?", ["Küçük ve siyah", "Büyük ve kırmızı", "Eski ve beyaz"], 1),
        Q("Eski çanta ne renk?", ["Siyah", "Kırmızı", "Mavi"], 0),
        Q("Zahra eski çantayı kime veriyor?", ["Annesine", "Kız kardeşine", "Arkadaşına"], 1),
      ],
    },
  },
}

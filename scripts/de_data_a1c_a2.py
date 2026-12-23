# German course, A1 part 3 and A2 (Dari and Pashto). Shape follows scripts/de_SPEC.md and mirrors
# en_course.py sections "a1-3", "a2-1", "a2-2", en_more_data.py (A2) and the English more.json files.
# Levels follow the CEFR A1/A2 descriptors (Goethe-Institut, Profile Deutsch). All wording is our own.

SECTIONS = [
  ("de-a1-3", "A1", "A1 · دنیای اطراف", "A1 · شاوخوا نړۍ",
   "شهر و سفر، کار، können و wollen، سرگرمی، Perfekt و کمپیوتر.", "ښار او سفر، کار، können او wollen، سرګرمۍ، Perfekt او کمپیوټر.",
   [
    ("de-a1-18", "شهر و خدمات", "ښار او خدمتونه", "پسته‌خانه، بانک و پولیس، جاهای شهر و in و auf و unter با Dativ.", "پوسته‌خانه، بانک او پولیس، د ښار ځایونه او in او auf او unter له Dativ سره.", ["de-post-bank", "de-places", "de-prepositions"]),
    ("de-a1-19", "راه و سفر", "لار او سفر", "جهت‌ها، وسیله‌های رفت‌وآمد و سفر.", "لوري، د تګ راتګ وسایل او سفر.", ["de-directions", "de-transport", "de-travel"]),
    ("de-a1-20", "کار و شغل", "کار او دنده", "شغل‌ها، فعل‌های کاری و کلمه‌های دفتر.", "دندې، د کار فعلونه او د دفتر کلمې.", ["de-jobs", "de-workverbs", "de-office"]),
    ("de-a1-21", "توانستن و خواستن", "کولای شم او غواړم", "können، wollen، möchten و مؤدبانه حرف زدن.", "können، wollen، möchten او په ادب خبرې کول.", ["de-koennen", "de-wollen", "de-polite"]),
    ("de-a1-22", "سرگرمی و ورزش", "سرګرمۍ او ورزش", "mögen و gern، سرگرمی و ورزش.", "mögen او gern، سرګرمۍ او ورزش.", ["de-moegen", "de-hobbies", "de-sports"]),
    ("de-a1-23", "گذشته", "تېر وخت", "Perfekt با haben و sein، و vor برای «پیش».", "Perfekt له haben او sein سره، او vor د «وړاندې» لپاره.", ["de-perfekt1", "de-perfekt-sein", "de-vor"]),
    ("de-a1-24", "آخر هفته و برنامه", "د اونۍ پای او پلان", "آخر هفته، تلفن و برنامهٔ آینده.", "د اونۍ پای، ټیلیفون او راتلونکی پلان.", ["de-wochenende", "de-telefon", "de-future"]),
    ("de-a1-25", "کمپیوتر و انترنت", "کمپیوټر او انټرنېټ", "کمپیوتر، انترنت و کلمه‌های تکنالوژی.", "کمپیوټر، انټرنېټ او د ټکنالوژۍ کلمې.", ["de-computer", "de-internet", "de-tech"]),
   ]),
  ("de-a2-1", "A2", "A2 · زندگی و تجربه‌ها", "A2 · ژوند او تجربې",
   "فعل‌های جداشدنی، Perfekt و قصه، و مقایسه و توصیف.", "جلا کېدونکي فعلونه، Perfekt او کیسه، او پرتله او بیانول.",
   [
    ("de-a2-01", "هر روز و چند وقت یک بار", "هره ورځ او څو ځله", "فعل‌های جداشدنی و immer، oft، manchmal، nie.", "جلا کېدونکي فعلونه او immer، oft، manchmal، nie.", ["de-trennbar1", "de-trennbar2", "de-haeufigkeit"]),
    ("de-a2-02", "قصه‌های گذشته", "د تېر وخت کیسې", "Perfekt فعل‌های باقاعده و بی‌قاعده، و قصهٔ کار و آموزش.", "د منظمو او نامنظمو فعلونو Perfekt، او د کار او زده کړې کیسه.", ["de-perfekt2", "de-perfekt3", "de-beruf"]),
    ("de-a2-03", "مقایسه و توصیف", "پرتله او بیانول", "größer، am größten و توصیف آدم‌ها.", "größer، am größten او د خلکو بیانول.", ["de-komparativ", "de-superlativ", "de-describe"]),
   ]),
  ("de-a2-2", "A2", "A2 · بیرون از خانه", "A2 · له کوره بهر",
   "خانه و دعوت، خرید و اداره، و سلامتی و سفر.", "کور او بلنه، پېرل او اداره، او روغتیا او سفر.",
   [
    ("de-a2-04", "خانه، دعوت و وقت", "کور، بلنه او وخت", "خانه و کرایه، دعوت کردن و وقت گرفتن.", "کور او کرایه، بلنه ورکول او وخت ټاکل.", ["de-wohnung", "de-einladen", "de-termin"]),
    ("de-a2-05", "خرید، اداره و رستورانت", "پېرل، اداره او رستورانت", "قیمت، فورمه و امضا در اداره، و رستورانت.", "بیه، په اداره کې فورمه او لاسلیک، او رستورانت.", ["de-preise", "de-amt", "de-im-restaurant"]),
    ("de-a2-06", "سلامتی و سفر", "روغتیا او سفر", "مریضی، sollen و müssen، و سفر و هوتل.", "ناروغي، sollen او müssen، او سفر او هوټل.", ["de-gesundheit", "de-sollen", "de-hotel"]),
   ]),
]

LESSONS = [
  # ------------------------------------------------------------------ A1 · de-a1-18 city
  ("de-post-bank", "پسته‌خانه، بانک و پولیس", "پوسته‌خانه، بانک او پولیس",
   "در پسته‌خانه (die Post) نامه و بسته می‌فرستی و در بانک (die Bank) حساب (das Konto) داری. اگر کمک لازم بود، پولیس (die Polizei) را صدا کن؛ در آلمان شمارهٔ پولیس ۱۱۰ است.", "په پوسته‌خانه (die Post) کې لیک او پارسل لېږې او په بانک (die Bank) کې حساب (das Konto) لرې. که مرستې ته اړتیا وه، پولیس (die Polizei) راوغواړه؛ په جرمني کې د پولیسو شمېره ۱۱۰ ده.",
   [("📮", "die Post", "پسته‌خانه", "پوسته‌خانه"), ("✉️", "die Briefmarke", "تکت پستی", "د پوستې ټکټ"), ("🏦", "die Bank", "بانک", "بانک"), ("🚓", "die Polizei", "پولیس", "پولیس")],
   [("Ich brauche eine Briefmarke.", "من یک تکت پستی لازم دارم.", "ما ته د پوستې یو ټکټ پکار دی."),
    ("Wo ist die Bank?", "بانک کجاست؟", "بانک چېرته دی؟"),
    ("Ich habe ein Konto bei der Bank.", "من در بانک حساب دارم.", "زه په بانک کې حساب لرم.")]),

  ("de-places", "مکتب، شفاخانه و ایستگاه", "ښوونځی، روغتون او سټېشن",
   "بگو کجا هستی و کجا می‌روی. in dem کوتاه می‌شود: im Supermarkt.", "ووایه چېرته یې او چېرته ځې. in dem لنډېږي: im Supermarkt.",
   [("🏫", "die Schule", "مکتب", "ښوونځی"), ("🛒", "der Supermarkt", "سوپرمارکیت", "سوپرمارکېټ"), ("🏥", "das Krankenhaus", "شفاخانه", "روغتون"), ("🚉", "der Bahnhof", "ایستگاه ریل", "د اورګاډي سټېشن")],
   [("Ich bin im Supermarkt.", "من در سوپرمارکیت هستم.", "زه په سوپرمارکېټ کې یم."),
    ("Das Krankenhaus ist neben der Moschee.", "شفاخانه پهلوی مسجد است.", "روغتون د جومات څنګ ته دی."),
    ("Der Bahnhof in Hamburg ist sehr groß.", "ایستگاه ریل هامبورگ خیلی بزرگ است.", "د هامبورګ د اورګاډي سټېشن ډېر لوی دی.")]),

  ("de-prepositions", "در، روی، زیر", "کې، پر، لاندې",
   "in، auf و unter وقتی جای چیزی را می‌گویند با Dativ می‌آیند: der و das → dem، die → der. in dem = im.", "in، auf او unter چې د یو شي ځای ښيي له Dativ سره راځي: der او das → dem، die → der. in dem = im.",
   [("📥", "in", "در (داخل)", "کې"), ("⬆️", "auf", "روی", "پر"), ("⬇️", "unter", "زیر", "لاندې"), ("🏠", "im Haus", "در خانه", "په کور کې")],
   [("Das Buch liegt auf dem Tisch.", "کتاب روی میز است.", "کتاب پر مېز پروت دی."),
    ("Die Katze ist unter dem Bett.", "پشک زیر بستر است.", "پیشو د کټ لاندې ده."),
    ("Farid ist in der Schule.", "فرید در مکتب است.", "فرید په ښوونځي کې دی.")]),

  # ------------------------------------------------------------------ de-a1-19 directions, transport, travel
  ("de-directions", "راست، چپ، مستقیم", "ښي، کیڼ، نېغ",
   "راه را بپرس و نشان بده. با Sie فعل اول می‌آید: Gehen Sie geradeaus.", "لار وپوښته او وښیه. له Sie سره فعل لومړی راځي: Gehen Sie geradeaus.",
   [("👉", "rechts", "راست", "ښي"), ("👈", "links", "چپ", "کیڼ"), ("⬆️", "geradeaus", "مستقیم", "نېغ"), ("📐", "die Ecke", "کنج", "کونج")],
   [("Gehen Sie bitte geradeaus.", "لطفاً مستقیم بروید.", "مهرباني وکړئ نېغ لاړ شئ."),
    ("Dann gehen Sie links.", "بعد به چپ بروید.", "بیا کیڼ لوري ته لاړ شئ."),
    ("Die Apotheke ist an der Ecke.", "دواخانه سر کنج است.", "درملتون په کونج کې دی.")]),

  ("de-transport", "بس، تکسی، قطار", "بس، ټکسي، اورګاډی",
   "برای وسیلهٔ رفت‌وآمد mit + Dativ بگو: mit dem Bus، mit der Bahn. برای وسیله فعل fahren می‌آید.", "د تګ راتګ د وسیلې لپاره mit + Dativ ووایه: mit dem Bus، mit der Bahn. د وسیلې لپاره fahren فعل راځي.",
   [("🚌", "der Bus", "بس", "بس"), ("🚕", "das Taxi", "تکسی", "ټکسي"), ("🚆", "der Zug", "قطار", "اورګاډی"), ("🚲", "das Fahrrad", "بایسکل", "بایسکل")],
   [("Ich fahre mit dem Bus.", "من با بس می‌روم.", "زه په بس کې ځم."),
    ("Zahra nimmt ein Taxi.", "زهرا تکسی می‌گیرد.", "زهرا ټکسي نیسي."),
    ("Der Zug nach Hamburg kommt gleich.", "قطار هامبورگ همین حالا می‌رسد.", "د هامبورګ اورګاډی همدا اوس راځي.")]),

  ("de-travel", "سفر", "سفر",
   "کلمه‌های میدان هوایی و تکت. برای شهر و کشور nach می‌آید: nach Berlin.", "د هوايي ډګر او ټکټ کلمې. د ښار او هېواد لپاره nach راځي: nach Berlin.",
   [("✈️", "der Flughafen", "میدان هوایی", "هوايي ډګر"), ("🎫", "die Fahrkarte", "تکت", "ټکټ"), ("🧳", "der Koffer", "بکس سفری", "د سفر بکس"), ("🛂", "der Pass", "پاسپورت", "پاسپورټ")],
   [("Ich fliege nach Berlin.", "من به برلین پرواز می‌کنم.", "زه برلین ته الوزم."),
    ("Wo ist mein Pass?", "پاسپورتم کجاست؟", "زما پاسپورټ چېرته دی؟"),
    ("Eine Fahrkarte nach Hamburg, bitte.", "یک تکت به هامبورگ، لطفاً.", "هامبورګ ته یو ټکټ، مهرباني.")]),

  # ------------------------------------------------------------------ de-a1-20 jobs
  ("de-jobs", "شغل‌ها", "دندې",
   "شغل زنانه معمولاً -in می‌گیرد: Lehrer → Lehrerin. با شغل article نمی‌آید: Ich bin Lehrer.", "د ښځو دنده معمولاً -in اخلي: Lehrer → Lehrerin. له دندې سره article نه راځي: Ich bin Lehrer.",
   [("👨‍🏫", "der Lehrer", "معلم", "ښوونکی"), ("👩‍⚕️", "die Ärztin", "داکتر (زن)", "ډاکټره"), ("👨‍🍳", "der Koch", "آشپز", "آشپز"), ("🛍️", "die Verkäuferin", "فروشنده (زن)", "پلورونکې")],
   [("Was sind Sie von Beruf?", "شغل شما چیست؟", "ستاسې دنده څه ده؟"),
    ("Ich bin Lehrer.", "من معلم هستم.", "زه ښوونکی یم."),
    ("Gulnaz ist Ärztin in Herat.", "گلناز در هرات داکتر است.", "ګلناز په هرات کې ډاکټره ده.")]),

  ("de-workverbs", "کار کردن و نوشتن", "کار کول او لیکل",
   "پایان فعل با شخص عوض می‌شود: ich arbeite، du arbeitest، er arbeitet، wir arbeiten.", "د فعل پای له شخص سره بدلېږي: ich arbeite، du arbeitest، er arbeitet، wir arbeiten.",
   [("💼", "arbeiten", "کار کردن", "کار کول"), ("📝", "schreiben", "نوشتن", "لیکل"), ("📞", "telefonieren", "تلفن کردن", "ټیلیفون کول"), ("🤝", "helfen", "کمک کردن", "مرسته کول")],
   [("Ich arbeite in Kabul.", "من در کابل کار می‌کنم.", "زه په کابل کې کار کوم."),
    ("Saad schreibt eine E-Mail.", "سعد یک ایمیل می‌نویسد.", "سعد یو برېښنالیک لیکي."),
    ("Ich helfe dir gern.", "با خوشی کمکت می‌کنم.", "په خوښۍ درسره مرسته کوم.")]),

  ("de-office", "در دفتر", "په دفتر کې",
   "کلمه‌های دفتر. Stock یعنی منزل ساختمان: im ersten Stock.", "د دفتر کلمې. Stock یعنې د ودانۍ پوړ: im ersten Stock.",
   [("🏢", "das Büro", "دفتر", "دفتر"), ("🖨️", "der Drucker", "پرنتر", "پرنټر"), ("🧑‍💼", "der Kollege", "همکار", "همکار"), ("👔", "der Chef", "آمر", "مشر")],
   [("Das Büro ist im ersten Stock.", "دفتر در منزل اول است.", "دفتر په لومړي پوړ کې دی."),
    ("Mein Kollege kommt um neun.", "همکارم ساعت نه می‌آید.", "زما همکار په نهو بجو راځي."),
    ("Der Chef ist heute nicht da.", "آمر امروز این‌جا نیست.", "مشر نن دلته نشته.")]),

  # ------------------------------------------------------------------ de-a1-21 modal verbs
  ("de-koennen", "می‌توانم: können", "کولای شم: können",
   "können فعل کمکی است: خودش جای دوم است و فعل اصلی به آخر جمله می‌رود: Ich kann gut schwimmen. ich kann، du kannst، er kann.", "können مرستندوی فعل دی: پخپله دوهم ځای کې وي او اصلي فعل د جملې پای ته ځي: Ich kann gut schwimmen. ich kann، du kannst، er kann.",
   [("💪", "können", "توانستن", "توانېدل"), ("🗣️", "sprechen", "حرف زدن", "خبرې کول"), ("🏊", "schwimmen", "شنا کردن", "لامبو وهل"), ("🚗", "Auto fahren", "موتر راندن", "موټر چلول")],
   [("Ich kann Deutsch sprechen.", "من می‌توانم آلمانی حرف بزنم.", "زه کولای شم الماني خبرې وکړم."),
    ("Kannst du schwimmen?", "می‌توانی شنا کنی؟", "لامبو وهلای شې؟"),
    ("Zaid kann gut Auto fahren.", "زید خوب موتر می‌راند.", "زید ښه موټر چلولای شي.")]),

  ("de-wollen", "می‌خواهم: wollen و möchten", "غواړم: wollen او möchten",
   "wollen خواستن محکم است و möchten مؤدبانه‌تر. فعل دوم به آخر می‌رود: Ich will Deutsch lernen. ich will، du willst، er will.", "wollen کلک غوښتل دي او möchten په ادب. دوهم فعل پای ته ځي: Ich will Deutsch lernen. ich will، du willst، er will.",
   [("🎯", "wollen", "خواستن", "غوښتل"), ("🙏", "möchten", "میل داشتن (مؤدبانه)", "په ادب غوښتل"), ("🌍", "reisen", "سفر کردن", "سفر کول"), ("📚", "lernen", "یاد گرفتن", "زده کول")],
   [("Ich will Deutsch lernen.", "می‌خواهم آلمانی یاد بگیرم.", "غواړم الماني زده کړم."),
    ("Wir wollen nach Berlin reisen.", "می‌خواهیم به برلین سفر کنیم.", "غواړو برلین ته سفر وکړو."),
    ("Ich möchte einen Tee, bitte.", "یک چای می‌خواهم، لطفاً.", "یو چای غواړم، مهرباني.")]),

  ("de-polite", "لطفاً و تشکر", "مهرباني او مننه",
   "برای خواهش مؤدبانه از Könnten Sie ...? و bitte استفاده کن. با کسی که نمی‌شناسی Sie بگو، نه du.", "د ادب لرونکې غوښتنې لپاره Könnten Sie ...? او bitte وکاروه. له ناآشنا سره Sie ووایه، نه du.",
   [("🙏", "bitte", "لطفاً", "مهرباني وکړه"), ("🙌", "danke", "تشکر", "مننه"), ("😔", "Entschuldigung", "ببخشید", "بښنه غواړم"), ("❓", "Könnten Sie ...?", "می‌توانید ...؟", "کولای شئ ...؟")],
   [("Könnten Sie mir bitte helfen?", "لطفاً می‌توانید کمکم کنید؟", "مهرباني وکړئ، له ما سره مرسته کولای شئ؟"),
    ("Entschuldigung, wo ist der Bahnhof?", "ببخشید، ایستگاه ریل کجاست؟", "بښنه غواړم، د اورګاډي سټېشن چېرته دی؟"),
    ("Vielen Dank für Ihre Hilfe.", "از کمک‌تان خیلی تشکر.", "ستاسې له مرستې ډېره مننه.")]),

  # ------------------------------------------------------------------ de-a1-22 likes, hobbies, sports
  ("de-moegen", "دوست دارم: mögen و gern", "خوښوم: mögen او gern",
   "mögen با اسم می‌آید: Ich mag Mantu. gern بعد از فعل می‌آید: Ich spiele gern. lieber یعنی بیشتر دوست دارم.", "mögen له نوم سره راځي: Ich mag Mantu. gern له فعل وروسته راځي: Ich spiele gern. lieber یعنې ډېر یې خوښوم.",
   [("❤️", "mögen", "دوست داشتن", "خوښول"), ("😊", "gern", "با علاقه", "په خوښۍ"), ("👍", "lieber", "بیشتر (ترجیح)", "غوره"), ("🙅", "nicht gern", "بی‌علاقه", "په ناخوښۍ")],
   [("Ich mag Mantu.", "من منتو را دوست دارم.", "زه منتو خوښوم."),
    ("Farid spielt gern Fußball.", "فرید فوتبال بازی کردن را دوست دارد.", "فرید فوټبال لوبه خوښوي."),
    ("Ich trinke lieber Tee.", "من چای را بیشتر دوست دارم.", "زه چای ډېره خوښوم.")]),

  ("de-hobbies", "سرگرمی‌ها", "سرګرمۍ",
   "دربارهٔ وقت آزاد حرف بزن. اگر جمله با کلمهٔ دیگری شروع شود، فعل باز هم جای دوم است: In meiner Freizeit male ich.", "د وزګار وخت په اړه خبرې وکړه. که جمله په بله کلمه پیل شي، فعل بیا هم دوهم ځای کې دی: In meiner Freizeit male ich.",
   [("📖", "lesen", "خواندن", "لوستل"), ("🎨", "malen", "نقاشی کردن", "انځور کښل"), ("🎵", "die Musik", "موسیقی", "موسیقي"), ("🧑‍🍳", "kochen", "آشپزی کردن", "پخلی کول")],
   [("Was ist dein Hobby?", "سرگرمی تو چیست؟", "ستا سرګرمي څه ده؟"),
    ("Aida liest gern Bücher.", "آیدا کتاب خواندن را دوست دارد.", "آیدا کتابونه لوستل خوښوي."),
    ("In meiner Freizeit male ich.", "در وقت آزادم نقاشی می‌کنم.", "په وزګار وخت کې انځورونه کښم.")]),

  ("de-sports", "ورزش", "ورزش",
   "با بازی‌های توپی فعل spielen می‌آید: Fußball spielen. روزها با am می‌آیند: am Freitag.", "له توپ لوبو سره spielen فعل راځي: Fußball spielen. ورځې له am سره راځي: am Freitag.",
   [("⚽", "der Fußball", "فوتبال", "فوټبال"), ("🏅", "der Sport", "ورزش", "ورزش"), ("🏃", "laufen", "دویدن", "منډې وهل"), ("🎲", "das Spiel", "بازی (مسابقه)", "لوبه")],
   [("Wir spielen am Freitag Fußball.", "ما روز جمعه فوتبال بازی می‌کنیم.", "موږ د جمعې په ورځ فوټبال لوبه کوو."),
    ("Kricket ist in Afghanistan beliebt.", "کرکت در افغانستان محبوب است.", "کرکټ په افغانستان کې ډېر خوښېږي."),
    ("Ich laufe jeden Morgen.", "من هر صبح می‌دوم.", "زه هر سهار منډې وهم.")]),

  # ------------------------------------------------------------------ de-a1-23 Perfekt intro
  ("de-perfekt1", "گذشته با haben", "تېر وخت له haben سره",
   "در گفتار آلمانی برای گذشته Perfekt می‌گویند: haben جای دوم + Partizip در آخر جمله. Partizip باقاعده: ge + ریشه + t (machen → gemacht).", "په الماني خبرو کې د تېر وخت لپاره Perfekt وايي: haben دوهم ځای کې + Partizip د جملې په پای کې. منظم Partizip: ge + ریښه + t (machen → gemacht).",
   [("✅", "gemacht", "انجام داده", "کړی"), ("🛍️", "gekauft", "خریده", "اخیستی"), ("📚", "gelernt", "یاد گرفته", "زده کړی"), ("⚽", "gespielt", "بازی کرده", "لوبه کړې")],
   [("Ich habe Brot gekauft.", "من نان خریدم.", "ما ډوډۍ واخیسته."),
    ("Wir haben Deutsch gelernt.", "ما آلمانی یاد گرفتیم.", "موږ الماني زده کړه."),
    ("Hast du Fußball gespielt?", "فوتبال بازی کردی؟", "فوټبال دې لوبه کړه؟")]),

  ("de-perfekt-sein", "گذشته با sein", "تېر وخت له sein سره",
   "فعل‌هایی که رفتن از جایی به جایی را می‌گویند Perfekt را با sein می‌سازند: Ich bin gegangen. بسیاری از آن‌ها Partizip بی‌قاعده دارند (-en).", "هغه فعلونه چې له یو ځای بل ځای ته تګ ښيي Perfekt له sein سره جوړوي: Ich bin gegangen. ډېری یې نامنظم Partizip لري (-en).",
   [("🚶", "gegangen", "رفته (پیاده)", "تللی"), ("🚗", "gefahren", "رفته (با موتر)", "په موټر تللی"), ("🏃", "gekommen", "آمده", "راغلی"), ("✈️", "geflogen", "پرواز کرده", "الوتلی")],
   [("Ich bin nach Hause gegangen.", "من به خانه رفتم.", "زه کور ته لاړم."),
    ("Zahra ist nach Herat gefahren.", "زهرا به هرات رفت.", "زهرا هرات ته لاړه."),
    ("Wann bist du gekommen?", "کی آمدی؟", "کله راغلې؟")]),

  ("de-vor", "پیش: vor", "وړاندې: vor",
   "«پیش» در آلمانی vor + Dativ است و قبل از زمان می‌آید: vor zwei Jahren. war یعنی «بودم/بود».", "«وړاندې» په الماني کې vor + Dativ دی او له وخت مخکې راځي: vor zwei Jahren. war یعنې «وم/و».",
   [("⏮️", "vor einer Woche", "یک هفته پیش", "یوه اونۍ وړاندې"), ("📆", "gestern", "دیروز", "پرون"), ("🗓️", "letztes Jahr", "سال گذشته", "تېر کال"), ("🕒", "vor zwei Stunden", "دو ساعت پیش", "دوه ساعته وړاندې")],
   [("Ich war vor einer Woche in Berlin.", "من یک هفته پیش در برلین بودم.", "زه یوه اونۍ وړاندې په برلین کې وم."),
    ("Gestern habe ich gearbeitet.", "دیروز کار کردم.", "پرون مې کار وکړ."),
    ("Er ist vor zwei Jahren gekommen.", "او دو سال پیش آمد.", "هغه دوه کاله وړاندې راغی.")]),

  # ------------------------------------------------------------------ de-a1-24 weekend, phone, future
  ("de-wochenende", "آخر هفته", "د اونۍ پای",
   "دربارهٔ آخر هفته حرف بزن. فعل‌هایی مثل ausschlafen جدا می‌شوند: Ich schlafe aus.", "د اونۍ د پای په اړه خبرې وکړه. د ausschlafen په څېر فعلونه جلا کېږي: Ich schlafe aus.",
   [("🎉", "das Wochenende", "آخر هفته", "د اونۍ پای"), ("😴", "ausschlafen", "تا دیر خوابیدن", "تر ناوخته ویده کېدل"), ("👪", "besuchen", "دیدن رفتن", "لیدو ته تلل"), ("🌳", "der Park", "پارک", "پارک")],
   [("Am Wochenende besuche ich meine Oma.", "آخر هفته به دیدن مادرکلانم می‌روم.", "د اونۍ په پای کې خپلې انا ته ځم."),
    ("Am Freitag schlafe ich aus.", "روز جمعه تا دیر می‌خوابم.", "د جمعې په ورځ تر ناوخته ویده کېږم."),
    ("Wir gehen in den Park.", "ما به پارک می‌رویم.", "موږ پارک ته ځو.")]),

  ("de-telefon", "تلفن و پیام", "ټیلیفون او پیغام",
   "anrufen جدا می‌شود: Ich rufe dich an. در تلفن خودت را این‌طور معرفی کن: Hier spricht ...", "anrufen جلا کېږي: Ich rufe dich an. په ټیلیفون کې ځان داسې ور وپېژنه: Hier spricht ...",
   [("📱", "das Handy", "موبایل", "موبایل"), ("📞", "anrufen", "زنگ زدن", "زنګ وهل"), ("💬", "die Nachricht", "پیام", "پیغام"), ("🔢", "die Nummer", "شماره", "شمېره")],
   [("Ich rufe dich morgen an.", "فردا به تو زنگ می‌زنم.", "سبا درته زنګ وهم."),
    ("Wie ist deine Nummer?", "شماره‌ات چند است؟", "ستا شمېره څه ده؟"),
    ("Hallo, hier spricht Saad.", "سلام، سعد هستم.", "سلام، سعد یم.")]),

  ("de-future", "فردا و هفتهٔ آینده", "سبا او راتلونکې اونۍ",
   "برای آینده آلمانی‌ها بیشتر حال + کلمهٔ زمان می‌گویند: Morgen fahre ich. werden + فعل در آخر هم آینده را می‌سازد: Ich werde lernen.", "د راتلونکي لپاره الماني خلک ډېری وخت حال + د وخت کلمه وايي: Morgen fahre ich. werden + په پای کې فعل هم راتلونکی جوړوي: Ich werde lernen.",
   [("🔜", "morgen", "فردا", "سبا"), ("📅", "nächste Woche", "هفتهٔ آینده", "راتلونکې اونۍ"), ("🔮", "werden", "شدن (فعل آینده)", "کېدل (د راتلونکي فعل)"), ("⏰", "später", "بعداً", "وروسته")],
   [("Morgen fahre ich nach Herat.", "فردا به هرات می‌روم.", "سبا هرات ته ځم."),
    ("Ich werde Deutsch lernen.", "من آلمانی یاد خواهم گرفت.", "زه به الماني زده کړم."),
    ("Nächste Woche besuchen wir Hamburg.", "هفتهٔ آینده به هامبورگ می‌رویم.", "راتلونکې اونۍ هامبورګ ته ځو.")]),

  # ------------------------------------------------------------------ de-a1-25 computer & internet
  ("de-computer", "کمپیوتر", "کمپیوټر",
   "کلمه‌های کمپیوتر را با article یاد بگیر: der Computer، der Bildschirm، die Datei. drucken یعنی چاپ کردن.", "د کمپیوټر کلمې له article سره زده کړه: der Computer، der Bildschirm، die Datei. drucken یعنې چاپول.",
   [("💻", "der Computer", "کمپیوتر", "کمپیوټر"), ("🖨️", "drucken", "چاپ کردن", "چاپول"), ("📁", "die Datei", "فایل", "فایل"), ("🖥️", "der Bildschirm", "صفحهٔ نمایش", "سکرین")],
   [("Mein Computer ist neu.", "کمپیوترم نو است.", "زما کمپیوټر نوی دی."),
    ("Der Drucker funktioniert nicht.", "پرنتر کار نمی‌کند.", "پرنټر کار نه کوي."),
    ("Schalte bitte den Computer ein.", "لطفاً کمپیوتر را روشن کن.", "مهرباني وکړه کمپیوټر روښانه کړه.")]),

  ("de-internet", "انترنت و ایمیل", "انټرنېټ او برېښنالیک",
   "کلمه‌های انترنت. بسیاری از آن‌ها از انگلیسی آمده‌اند اما article آلمانی دارند: das Internet، die E-Mail.", "د انټرنېټ کلمې. ډېری یې له انګلیسي راغلې خو الماني article لري: das Internet، die E-Mail.",
   [("🌐", "das Internet", "انترنت", "انټرنېټ"), ("📧", "die E-Mail", "ایمیل", "برېښنالیک"), ("🔑", "das Passwort", "رمز", "پټنوم"), ("📶", "online", "آنلاین", "آنلاین")],
   [("Das Internet ist sehr langsam.", "انترنت خیلی آهسته است.", "انټرنېټ ډېر ورو دی."),
    ("Ich schreibe dir eine E-Mail.", "برایت یک ایمیل می‌نویسم.", "تا ته یو برېښنالیک لیکم."),
    ("Wie ist das Passwort?", "رمز چیست؟", "پټنوم څه دی؟")]),

  ("de-tech", "ذخیره، دانلود، جستجو", "ساتل، ښکته کول، لټول",
   "فعل‌های تکنالوژی. herunterladen جدا می‌شود: Ich lade die Datei herunter.", "د ټکنالوژۍ فعلونه. herunterladen جلا کېږي: Ich lade die Datei herunter.",
   [("💾", "speichern", "ذخیره کردن", "خوندي کول"), ("⬇️", "herunterladen", "دانلود کردن", "ښکته کول"), ("🔍", "suchen", "جستجو کردن", "لټول"), ("🔗", "die Seite", "صفحهٔ انترنت", "انټرنېټي پاڼه")],
   [("Ich speichere die Datei.", "من فایل را ذخیره می‌کنم.", "زه فایل خوندي کوم."),
    ("Die Seite ist auf Deutsch.", "این صفحه به آلمانی است.", "دا پاڼه په الماني ده."),
    ("Ich lade die Datei herunter.", "من فایل را دانلود می‌کنم.", "زه فایل ښکته کوم.")]),

  # ================================================================== A2 · de-a2-01 separable verbs & frequency
  ("de-trennbar1", "فعل‌های جداشدنی", "جلا کېدونکي فعلونه",
   "در فعل‌هایی مثل aufstehen پیشوند جدا می‌شود و به آخر جمله می‌رود: Ich stehe um sechs Uhr auf. فعل اصلی جای دوم می‌ماند.", "په aufstehen غوندې فعلونو کې مختاړی جلا کېږي او د جملې پای ته ځي: Ich stehe um sechs Uhr auf. اصلي فعل دوهم ځای کې پاتې کېږي.",
   [("⏰", "aufstehen", "بیدار شدن (برخاستن)", "پاڅېدل"), ("▶️", "anfangen", "شروع شدن", "پیلېدل"), ("🛒", "einkaufen", "خرید کردن", "سودا کول"), ("📺", "fernsehen", "تلویزیون دیدن", "تلویزیون کتل")],
   [("Ich stehe um sechs Uhr auf.", "من ساعت شش بیدار می‌شوم.", "زه په شپږو بجو پاڅېږم."),
    ("Der Unterricht fängt um acht an.", "درس ساعت هشت شروع می‌شود.", "درس په اتو بجو پیلېږي."),
    ("Am Samstag kaufe ich ein.", "روز شنبه خرید می‌کنم.", "د شنبې په ورځ سودا کوم.")]),

  ("de-trennbar2", "با من می‌آیی؟", "راسره ځې؟",
   "با فعل کمکی، فعل جداشدنی سر هم در آخر جمله می‌آید: Ich muss aufräumen. در سؤال هم پیشوند آخر است: Kommst du mit?", "له مرستندوي فعل سره، جلا کېدونکی فعل یوځای د جملې په پای کې راځي: Ich muss aufräumen. په پوښتنه کې هم مختاړی په پای کې دی: Kommst du mit?",
   [("🧹", "aufräumen", "جمع و جور کردن", "سمول"), ("🚶‍♂️", "mitkommen", "همراه آمدن", "ورسره تلل"), ("↩️", "zurückkommen", "برگشتن", "بېرته راتلل"), ("🚘", "abholen", "رفتن دنبال کسی", "چا پسې تلل")],
   [("Kommst du mit?", "با ما می‌آیی؟", "راسره ځې؟"),
    ("Ich hole dich um fünf ab.", "ساعت پنج دنبالت می‌آیم.", "په پنځو بجو درپسې راځم."),
    ("Ich muss heute mein Zimmer aufräumen.", "امروز باید اتاقم را جمع و جور کنم.", "نن باید خپله کوټه سمه کړم.")]),

  ("de-haeufigkeit", "همیشه، گاهی، هرگز", "تل، کله کله، هېڅکله",
   "بگو یک کار را چند وقت یک بار می‌کنی. این کلمه‌ها بعد از فعل می‌آیند: Ich trinke immer Tee. اگر اول جمله باشند، فعل جای دوم است.", "ووایه چې یو کار څو ځله کوې. دا کلمې له فعل وروسته راځي: Ich trinke immer Tee. که د جملې په سر کې وي، فعل دوهم ځای کې دی.",
   [("💯", "immer", "همیشه", "تل"), ("🔁", "oft", "اکثراً", "ډېر ځله"), ("🌗", "manchmal", "گاهی", "کله کله"), ("🚫", "nie", "هرگز", "هېڅکله")],
   [("Ich trinke immer grünen Tee.", "من همیشه چای سبز می‌نوشم.", "زه تل شنه چای څښم."),
    ("Zahra kommt nie zu spät.", "زهرا هرگز دیر نمی‌آید.", "زهرا هېڅکله ناوخته نه راځي."),
    ("Manchmal sehe ich am Abend fern.", "گاهی شب‌ها تلویزیون می‌بینم.", "کله کله ماښام تلویزیون ګورم.")]),

  # ------------------------------------------------------------------ de-a2-02 Perfekt stories
  ("de-perfekt2", "Perfekt فعل‌های باقاعده", "د منظمو فعلونو Perfekt",
   "فعل باقاعده: ge + ریشه + t. در فعل جداشدنی ge وسط می‌آید: einkaufen → eingekauft. فعل‌های be- و ver- ge نمی‌گیرند: besuchen → besucht.", "منظم فعل: ge + ریښه + t. په جلا کېدونکي فعل کې ge منځ ته راځي: einkaufen → eingekauft. د be- او ver- فعلونه ge نه اخلي: besuchen → besucht.",
   [("💼", "gearbeitet", "کار کرده", "کار کړی"), ("🛒", "eingekauft", "خرید کرده", "سودا کړې"), ("🧹", "aufgeräumt", "جمع و جور کرده", "سمه کړې"), ("👵", "besucht", "دیدن کرده", "کتلي")],
   [("Ich habe gestern lange gearbeitet.", "دیروز تا دیر کار کردم.", "پرون مې تر ناوخته کار وکړ."),
    ("Wir haben im Supermarkt eingekauft.", "ما از سوپرمارکیت خرید کردیم.", "موږ له سوپرمارکېټ څخه سودا وکړه."),
    ("Hast du dein Zimmer aufgeräumt?", "اتاقت را جمع و جور کردی؟", "خپله کوټه دې سمه کړه؟")]),

  ("de-perfekt3", "Perfekt فعل‌های بی‌قاعده", "د نامنظمو فعلونو Perfekt",
   "فعل‌های بی‌قاعده Partizip را با ge + ... + en می‌سازند و گاهی واول آن‌ها عوض می‌شود: trinken → getrunken، schreiben → geschrieben. این‌ها را حفظ کن.", "نامنظم فعلونه Partizip په ge + ... + en جوړوي او کله کله یې غږیز توری بدلېږي: trinken → getrunken، schreiben → geschrieben. دا یې یاد کړه.",
   [("🍽️", "gegessen", "خورده", "خوړلي"), ("🥤", "getrunken", "نوشیده", "څښلي"), ("👀", "gesehen", "دیده", "لیدلي"), ("✍️", "geschrieben", "نوشته", "لیکلي")],
   [("Ich habe Kabuli Palau gegessen.", "من قابلی پلو خوردم.", "ما قابلي پلو وخوړ."),
    ("Hast du den Film gesehen?", "فلم را دیدی؟", "فلم دې ولید؟"),
    ("Aida hat einen Brief geschrieben.", "آیدا یک نامه نوشت.", "آیدا یو لیک ولیکه.")]),

  ("de-beruf", "کار و آموزش", "کار او زده کړه",
   "دربارهٔ کار و درس گذشته‌ات با Perfekt حرف بزن: Ich habe eine Ausbildung gemacht. شغل با als می‌آید: Ich arbeite als Koch. die Stelle یعنی جای کار (وظیفه).", "د خپل تېر کار او زده کړې په اړه په Perfekt خبرې وکړه: Ich habe eine Ausbildung gemacht. دنده له als سره راځي: Ich arbeite als Koch. die Stelle یعنې د کار ځای (دنده).",
   [("🎓", "die Ausbildung", "آموزش مسلکی", "مسلکي زده کړه"), ("💼", "die Stelle", "وظیفه", "دنده"), ("💶", "das Gehalt", "معاش", "معاش"), ("📄", "die Bewerbung", "درخواست کار", "د کار غوښتنلیک")],
   [("Ich habe in Kabul eine Ausbildung gemacht.", "من در کابل آموزش مسلکی دیده‌ام.", "ما په کابل کې مسلکي زده کړه کړې ده."),
    ("Ich habe drei Jahre als Koch gearbeitet.", "من سه سال به‌حیث آشپز کار کرده‌ام.", "ما درې کاله د آشپز په توګه کار کړی دی."),
    ("Ich suche eine neue Stelle.", "من دنبال وظیفهٔ نو هستم.", "زه نوې دنده لټوم.")]),

  # ------------------------------------------------------------------ de-a2-03 comparison & describing
  ("de-komparativ", "بزرگ‌تر از: als", "تر ... لوی: als",
   "برای مقایسه به صفت -er اضافه کن و als بگو: klein → kleiner als. در صفت‌های کوتاه a و o و u معمولاً ä و ö و ü می‌شوند: groß → größer، alt → älter.", "د پرتلې لپاره صفت ته -er ورزیات کړه او als ووایه: klein → kleiner als. په لنډو صفتونو کې a او o او u معمولاً ä او ö او ü کېږي: groß → größer، alt → älter.",
   [("🐘", "größer", "بزرگ‌تر", "لوی تر"), ("🐭", "kleiner", "کوچک‌تر", "کوچنی تر"), ("👴", "älter", "مسن‌تر", "مشر تر"), ("⚖️", "als", "از (در مقایسه)", "تر (په پرتله کې)")],
   [("Kabul ist größer als Herat.", "کابل از هرات بزرگ‌تر است.", "کابل تر هرات لوی دی."),
    ("Mein Bruder ist älter als ich.", "برادرم از من بزرگ‌تر است.", "زما ورور تر ما مشر دی."),
    ("Der Zug ist schneller als der Bus.", "قطار از بس تیزتر است.", "اورګاډی تر بس ګړندی دی.")]),

  ("de-superlativ", "بزرگ‌ترین: am ...sten", "تر ټولو لوی: am ...sten",
   "برای «ترین» بگو am + صفت + sten: am schnellsten. بی‌قاعده‌ها: gut → besser → am besten، gern → lieber → am liebsten.", "د «تر ټولو» لپاره ووایه am + صفت + sten: am schnellsten. نامنظم: gut → besser → am besten، gern → lieber → am liebsten.",
   [("🏆", "am größten", "بزرگ‌ترین", "تر ټولو لوی"), ("🥇", "am besten", "بهترین", "تر ټولو ښه"), ("👍", "besser", "بهتر", "ښه تر"), ("💖", "am liebsten", "از همه بیشتر (دوست داشتن)", "تر ټولو ډېر خوښ")],
   [("Zahra läuft am schnellsten.", "زهرا از همه تیزتر می‌دود.", "زهرا تر ټولو ګړندۍ منډه وهي."),
    ("Ich esse am liebsten Mantu.", "از همه بیشتر منتو را دوست دارم.", "منتو مې تر ټولو ډېر خوښ دي."),
    ("Wer spielt am besten Kricket?", "چه کسی از همه بهتر کرکت بازی می‌کند؟", "څوک تر ټولو ښه کرکټ لوبه کوي؟")]),

  ("de-describe", "توصیف آدم‌ها", "د خلکو بیانول",
   "برای توصیف ظاهر از sein و haben استفاده کن: Er ist groß. Sie hat lange Haare. Haare در آلمانی جمع است.", "د بڼې د بیانولو لپاره sein او haben وکاروه: Er ist groß. Sie hat lange Haare. Haare په الماني کې جمع دی.",
   [("📏", "groß", "قدبلند", "جګ"), ("💇", "die Haare", "موی", "وېښتان"), ("🌟", "hübsch", "قشنگ", "ښکلی"), ("😊", "freundlich", "خوش‌برخورد", "خوش اخلاقه")],
   [("Saad ist groß und sehr freundlich.", "سعد قدبلند و خیلی خوش‌برخورد است.", "سعد جګ او ډېر خوش اخلاقه دی."),
    ("Sie hat lange schwarze Haare.", "او موهای دراز و سیاه دارد.", "هغه اوږده تور وېښتان لري."),
    ("Meine Schwester ist sehr hübsch.", "خواهرم خیلی قشنگ است.", "زما خور ډېره ښکلې ده.")]),

  # ------------------------------------------------------------------ de-a2-04 plans, invitations, appointments
  ("de-wohnung", "خانهٔ نو و کرایه", "نوی کور او کرایه",
   "برای خانهٔ کرایی: die Miete یعنی کرایه و der Vermieter یعنی صاحب‌خانه. umziehen (کوچ کردن) جدا می‌شود و Perfekt آن با sein است: Wir sind umgezogen.", "د کرایي کور لپاره: die Miete یعنې کرایه او der Vermieter یعنې د کور خاوند. umziehen (کډه کول) جلا کېږي او Perfekt یې له sein سره دی: Wir sind umgezogen.",
   [("🏢", "die Wohnung", "آپارتمان", "اپارتمان"), ("💶", "die Miete", "کرایه", "کرایه"), ("🔑", "der Vermieter", "صاحب‌خانه", "د کور خاوند"), ("📦", "umziehen", "کوچ کردن", "کډه کول")],
   [("Wir suchen eine neue Wohnung.", "ما دنبال یک آپارتمان نو هستیم.", "موږ یو نوی اپارتمان لټوو."),
    ("Die Miete ist 600 Euro im Monat.", "کرایه ماهانه ۶۰۰ یورو است.", "کرایه په میاشت کې ۶۰۰ یورو ده."),
    ("Wir sind nach Hamburg umgezogen.", "ما به هامبورگ کوچ کردیم.", "موږ هامبورګ ته کډه شوو.")]),

  ("de-einladen", "دعوت کردن", "بلنه ورکول",
   "einladen جدا می‌شود: Ich lade dich ein. برای جواب منفی مؤدبانه بگو: Leider kann ich nicht.", "einladen جلا کېږي: Ich lade dich ein. د منفي ځواب لپاره په ادب ووایه: Leider kann ich nicht.",
   [("💌", "einladen", "دعوت کردن", "بلنه ورکول"), ("🎉", "die Party", "مهمانی", "مېلمستیا"), ("📨", "die Einladung", "دعوت‌نامه", "بلنلیک"), ("😕", "leider", "متأسفانه", "بدبختانه")],
   [("Ich lade dich zum Essen ein.", "تو را به نان دعوت می‌کنم.", "تا ډوډۍ ته رابولم."),
    ("Kommst du zu meiner Party?", "به مهمانی من می‌آیی؟", "زما مېلمستیا ته راځې؟"),
    ("Leider kann ich nicht kommen.", "متأسفانه نمی‌توانم بیایم.", "بدبختانه نه شم راتلای.")]),

  ("de-termin", "وقت ملاقات", "د لیدو وخت",
   "Termin یعنی وقت قرارشده، مثلاً نزد داکتر. برای پرسیدن بگو: Passt dir Montag? ساعت با um می‌آید: um zehn Uhr.", "Termin یعنې ټاکل شوی وخت، لکه ډاکټر ته. د پوښتلو لپاره ووایه: Passt dir Montag? ساعت له um سره راځي: um zehn Uhr.",
   [("📅", "der Termin", "وقت ملاقات", "د لیدو وخت"), ("🕙", "um zehn Uhr", "ساعت ده", "په لسو بجو"), ("👌", "passen", "مناسب بودن", "برابرېدل"), ("⏩", "verschieben", "به تعویق انداختن", "ځنډول")],
   [("Passt dir Montag um zehn?", "دوشنبه ساعت ده برایت مناسب است؟", "دوشنبه په لسو بجو درته برابره ده؟"),
    ("Ich habe einen Termin beim Arzt.", "نزد داکتر وقت دارم.", "ډاکټر ته وخت لرم."),
    ("Können wir den Termin verschieben?", "می‌توانیم ملاقات را به تعویق بیندازیم؟", "کولای شو چې د لیدو وخت وځنډوو؟")]),

  # ------------------------------------------------------------------ de-a2-05 prices, quantities, restaurant
  ("de-preise", "قیمت چند است؟", "بیه یې څو ده؟",
   "قیمت را بپرس: Wie viel kostet ...? برای جمع kosten می‌گویند: Die Äpfel kosten zwei Euro.", "بیه وپوښته: Wie viel kostet ...? د جمع لپاره kosten وايي: Die Äpfel kosten zwei Euro.",
   [("💶", "Wie viel kostet ...?", "... چند است؟", "... په څو دی؟"), ("🏷️", "der Preis", "قیمت", "بیه"), ("💎", "teuer", "قیمت (گران)", "ګران"), ("🪙", "billig", "ارزان", "ارزان")],
   [("Wie viel kostet das Hemd?", "این پیراهن چند است؟", "دا کمیس په څو دی؟"),
    ("Das ist zu teuer.", "این خیلی قیمت است.", "دا ډېر ګران دی."),
    ("Die Äpfel kosten zwei Euro.", "سیب‌ها دو یورو است.", "مڼې دوه یورو دي.")]),

  ("de-amt", "فورمه و امضا", "فورمه او لاسلیک",
   "در اداره، مثلاً برای Anmeldung (ثبت آدرس)، فورمه پر می‌کنی: ein Formular ausfüllen. ausfüllen جدا می‌شود: Füllen Sie das Formular aus. در آخر امضا کن: unterschreiben.", "په اداره کې، لکه د Anmeldung (د پتې ثبت) لپاره، فورمه ډکوې: ein Formular ausfüllen. ausfüllen جلا کېږي: Füllen Sie das Formular aus. په پای کې لاسلیک وکړه: unterschreiben.",
   [("📄", "das Formular", "فورمه", "فورمه"), ("✍️", "ausfüllen", "خانه‌پری کردن", "ډکول"), ("🖊️", "unterschreiben", "امضا کردن", "لاسلیک کول"), ("🪪", "der Ausweis", "تذکره", "تذکره")],
   [("Füllen Sie bitte das Formular aus.", "لطفاً فورمه را خانه‌پری کنید.", "مهرباني وکړئ فورمه ډکه کړئ."),
    ("Unterschreiben Sie bitte hier.", "لطفاً این‌جا امضا کنید.", "مهرباني وکړئ دلته لاسلیک وکړئ."),
    ("Ich brauche einen Termin für die Anmeldung.", "برای ثبت آدرس یک وقت ملاقات لازم دارم.", "د پتې د ثبت لپاره د لیدو وخت ته اړتیا لرم.")]),

  ("de-im-restaurant", "در رستورانت", "په رستورانت کې",
   "در رستورانت با ich möchte مؤدبانه سفارش بده. برای پرداخت بگو: Die Rechnung, bitte.", "په رستورانت کې په ich möchte په ادب فرمایش ورکړه. د پیسو ورکولو لپاره ووایه: Die Rechnung, bitte.",
   [("📋", "die Speisekarte", "مینو", "مېنو"), ("🛎️", "bestellen", "سفارش دادن", "فرمایش ورکول"), ("🧾", "die Rechnung", "صورت‌حساب", "بل"), ("🤵", "der Kellner", "پیش‌خدمت", "ګارسون")],
   [("Die Speisekarte, bitte.", "مینو، لطفاً.", "مېنو، مهرباني."),
    ("Ich möchte Kabuli Palau bestellen.", "می‌خواهم قابلی پلو سفارش بدهم.", "غواړم قابلي پلو فرمایش کړم."),
    ("Die Rechnung, bitte.", "صورت‌حساب، لطفاً.", "بل، مهرباني.")]),

  # ------------------------------------------------------------------ de-a2-06 health, sollen/müssen, hotel
  ("de-gesundheit", "مریض هستم", "ناروغ یم",
   "بگو چه دردی داری: Ich habe Kopfschmerzen. داکتر می‌پرسد: Was fehlt Ihnen? (چه مشکلی دارید؟)", "ووایه چې څه درد لرې: Ich habe Kopfschmerzen. ډاکټر پوښتي: Was fehlt Ihnen? (څه ستونزه لرئ؟)",
   [("🤕", "die Kopfschmerzen", "سردرد", "سر درد"), ("🤒", "das Fieber", "تب", "تبه"), ("💊", "die Tablette", "تابلیت", "ګولۍ"), ("🏪", "die Apotheke", "دواخانه", "درملتون")],
   [("Ich habe Kopfschmerzen.", "سرم درد می‌کند.", "سر مې خوږېږي."),
    ("Mein Sohn hat seit gestern Fieber.", "پسرم از دیروز تب دارد.", "زوی مې له پرونه تبه لري."),
    ("Die Apotheke ist um die Ecke.", "دواخانه سر کوچه است.", "درملتون د کوڅې په سر کې دی.")]),

  ("de-sollen", "باید: müssen و sollen", "باید: müssen او sollen",
   "müssen یعنی ناگزیر بودن؛ sollen یعنی کسی دیگر (مثلاً داکتر) توصیه می‌کند. dürfen یعنی اجازه داشتن. nicht müssen = لازم نیست، nicht dürfen = اجازه نیست.", "müssen یعنې مجبورېدل؛ sollen یعنې بل څوک (لکه ډاکټر) مشوره ورکوي. dürfen یعنې اجازه لرل. nicht müssen = اړتیا نشته، nicht dürfen = اجازه نشته.",
   [("❗", "müssen", "باید (ناگزیر)", "باید (مجبور)"), ("🩺", "sollen", "باید (توصیه)", "باید (مشوره)"), ("🟢", "dürfen", "اجازه داشتن", "اجازه لرل"), ("😌", "nicht müssen", "لازم نیست", "اړتیا نشته")],
   [("Du sollst viel Wasser trinken.", "باید زیاد آب بنوشی.", "باید ډېرې اوبه وڅښې."),
    ("Ich muss heute zum Arzt.", "امروز باید نزد داکتر بروم.", "نن باید ډاکټر ته لاړ شم."),
    ("Hier darf man nicht rauchen.", "این‌جا سگرت کشیدن اجازه نیست.", "دلته سګرټ څکول منع دي.")]),

  ("de-hotel", "سفر و هوتل", "سفر او هوټل",
   "در هوتل اتاق رزرو کن و بپرس صبحانه شامل است یا نه. Nacht در جمع Nächte می‌شود.", "په هوټل کې کوټه ریزرو کړه او وپوښته چې سهارنی پکې شامل دی که نه. Nacht په جمع کې Nächte کېږي.",
   [("🏨", "das Hotel", "هوتل", "هوټل"), ("🛏️", "das Zimmer", "اتاق", "کوټه"), ("📝", "reservieren", "رزرو کردن", "ریزرو کول"), ("🥐", "das Frühstück", "صبحانه", "سهارنی")],
   [("Ich habe ein Zimmer reserviert.", "من یک اتاق رزرو کرده‌ام.", "ما یوه کوټه ریزرو کړې ده."),
    ("Gibt es auch Frühstück?", "صبحانه هم هست؟", "سهارنی هم شته؟"),
    ("Wir bleiben drei Nächte in Hamburg.", "ما سه شب در هامبورگ می‌مانیم.", "موږ درې شپې په هامبورګ کې پاتې کېږو.")]),
]


def _s(text, fa, ps, wrong):
    return {"text": text, "meaning": {"fa": fa, "ps": ps}, "wrong": wrong}


def _q(prompt, options, answer):
    return {"prompt": prompt, "options": options, "answer": answer}


MORE = {
  # A1 (optional)
  "de-a1-18": {
    "sentences": [
      _s("Das Buch liegt auf dem Tisch.", "کتاب روی میز است.", "کتاب پر مېز پروت دی.",
         ["Das Buch liegt auf der Tisch.", "Das Buch liegt auf den Tisch."]),
      _s("Die Bank ist neben der Post.", "بانک پهلوی پسته‌خانه است.", "بانک د پوسته‌خانې څنګ ته دی.",
         ["Die Bank ist neben dem Post.", "Die Bank sind neben der Post."]),
      _s("Farid ist im Supermarkt.", "فرید در سوپرمارکیت است.", "فرید په سوپرمارکېټ کې دی.",
         ["Farid ist in Supermarkt.", "Farid bist im Supermarkt."]),
    ],
    "reading": {
      "passage": [
        "Zahra wohnt in Kabul.",
        "Ihre Straße ist klein, aber schön.",
        "Die Schule ist neben der Moschee.",
        "Der Supermarkt ist gegenüber der Bank.",
        "Zahra geht jeden Tag zu Fuß zur Schule.",
      ],
      "questions": [
        _q("Wo ist die Schule?", ["Neben der Moschee", "Neben der Bank", "Im Park"], 0),
        _q("Wie geht Zahra zur Schule?", ["Mit dem Bus", "Zu Fuß", "Mit dem Taxi"], 1),
      ],
    },
  },
  "de-a1-23": {
    "sentences": [
      _s("Ich habe gestern Brot gekauft.", "دیروز نان خریدم.", "پرون مې ډوډۍ واخیسته.",
         ["Ich bin gestern Brot gekauft.", "Ich habe gestern Brot kaufen."]),
      _s("Zahra ist nach Herat gefahren.", "زهرا به هرات رفت.", "زهرا هرات ته لاړه.",
         ["Zahra hat nach Herat gefahren.", "Zahra ist nach Herat gefahrt."]),
      _s("Er ist vor zwei Jahren gekommen.", "او دو سال پیش آمد.", "هغه دوه کاله وړاندې راغی.",
         ["Er ist vor zwei Jahre gekommen.", "Er hat vor zwei Jahren gekommen."]),
    ],
    "reading": {
      "passage": [
        "Gestern war Freitag.",
        "Am Morgen hat Zaid Brot gekauft.",
        "Dann ist er zu seiner Oma gegangen.",
        "Sie haben zusammen gekocht.",
        "Am Abend hat Zaid Fußball gespielt.",
      ],
      "questions": [
        _q("Was hat Zaid am Morgen gekauft?", ["Brot", "Obst", "Tee"], 0),
        _q("Wohin ist Zaid gegangen?", ["Zur Schule", "Zu seiner Oma", "Ins Kino"], 1),
      ],
    },
  },
  # A2 (required)
  "de-a2-01": {
    "sentences": [
      _s("Ich stehe jeden Tag um sechs Uhr auf.", "من هر روز ساعت شش بیدار می‌شوم.", "زه هره ورځ په شپږو بجو پاڅېږم.",
         ["Ich stehen jeden Tag um sechs Uhr auf.", "Ich steht jeden Tag um sechs Uhr auf."]),
      _s("Zahra kommt nie zu spät.", "زهرا هرگز دیر نمی‌آید.", "زهرا هېڅکله ناوخته نه راځي.",
         ["Zahra komme nie zu spät.", "Zahra kommst nie zu spät."]),
      _s("Wir sehen am Abend manchmal fern.", "ما گاهی شب‌ها تلویزیون می‌بینیم.", "موږ کله کله ماښام تلویزیون ګورو.",
         ["Wir sehen am Abend manchmal fernsehen.", "Wir seht am Abend manchmal fern."]),
    ],
    "reading": {
      "passage": [
        "Farid ist Student in Berlin.",
        "Er steht jeden Morgen um sieben Uhr auf.",
        "Er frühstückt oft in einem kleinen Café.",
        "Der Unterricht fängt um neun Uhr an.",
        "Am Abend ruft er manchmal seine Familie in Kabul an.",
        "Er kommt nie zu spät.",
      ],
      "questions": [
        _q("Wann steht Farid auf?", ["Um sechs Uhr", "Um sieben Uhr", "Um neun Uhr"], 1),
        _q("Wen ruft Farid manchmal an?", ["Seine Familie in Kabul", "Seinen Lehrer", "Seinen Chef"], 0),
        _q("Wann fängt der Unterricht an?", ["Um acht Uhr", "Um sieben Uhr", "Um neun Uhr"], 2),
      ],
    },
  },
  "de-a2-02": {
    "sentences": [
      _s("Ich habe gestern einen Film gesehen.", "دیروز یک فلم دیدم.", "پرون مې یو فلم ولید.",
         ["Ich bin gestern einen Film gesehen.", "Ich habe gestern einen Film gesieht."]),
      _s("Wir sind mit dem Bus nach Herat gefahren.", "ما با بس به هرات رفتیم.", "موږ په بس کې هرات ته لاړو.",
         ["Wir haben mit dem Bus nach Herat gefahren.", "Wir sind mit dem Bus nach Herat gefahrt."]),
      _s("Hast du schon gegessen?", "نان خوردی؟", "ډوډۍ دې وخوړه؟",
         ["Bist du schon gegessen?", "Hast du schon geesst?"]),
    ],
    "reading": {
      "passage": [
        "Letztes Wochenende ist Aida nach Hamburg gefahren.",
        "Sie hat dort ihre Tante besucht.",
        "Am Samstag sind sie zusammen in die Stadt gegangen.",
        "Dann haben sie Fisch gegessen.",
        "Am Sonntag hat Aida viele Fotos gemacht.",
      ],
      "questions": [
        _q("Wen hat Aida besucht?", ["Ihre Tante", "Ihre Freundin", "Ihren Lehrer"], 0),
        _q("Was haben sie gegessen?", ["Fleisch", "Fisch", "Reis"], 1),
        _q("Wohin ist Aida gefahren?", ["Nach Berlin", "Nach Kabul", "Nach Hamburg"], 2),
      ],
    },
  },
  "de-a2-03": {
    "sentences": [
      _s("Kabul ist größer als Herat.", "کابل از هرات بزرگ‌تر است.", "کابل تر هرات لوی دی.",
         ["Kabul ist großer als Herat.", "Kabul ist größer wie Herat."]),
      _s("Meine Schwester ist älter als ich.", "خواهرم از من بزرگ‌تر است.", "زما خور تر ما مشره ده.",
         ["Meine Schwester ist alter als ich.", "Meine Schwester ist älter als mich."]),
      _s("Das ist das schönste Haus in der Straße.", "این زیباترین خانهٔ این سرک است.", "دا د دې سړک تر ټولو ښکلی کور دی.",
         ["Das ist das schöner Haus in der Straße.", "Das ist der schönste Haus in der Straße."]),
    ],
    "reading": {
      "passage": [
        "Saad und Omid sind Brüder.",
        "Saad ist älter als Omid, aber Omid ist größer.",
        "Saad hat kurze schwarze Haare.",
        "Omid hat lange Haare und ist sehr freundlich.",
        "Omid ist der beste Schüler in seiner Klasse.",
      ],
      "questions": [
        _q("Wer ist größer?", ["Saad", "Omid", "Beide sind gleich groß"], 1),
        _q("Welche Haare hat Omid?", ["Kurze schwarze Haare", "Lange Haare", "Blonde Haare"], 1),
        _q("Wer ist älter?", ["Omid", "Saad", "Beide sind gleich alt"], 1),
      ],
    },
  },
  "de-a2-04": {
    "sentences": [
      _s("Hast du am Freitag Zeit?", "روز جمعه وقت داری؟", "د جمعې په ورځ وخت لرې؟",
         ["Hat du am Freitag Zeit?", "Hast du im Freitag Zeit?"]),
      _s("Ich lade dich zu meinem Geburtstag ein.", "تو را به روز تولدم دعوت می‌کنم.", "تا خپلې کلیزې ته رابولم.",
         ["Ich lädt dich zu meinem Geburtstag ein.", "Ich lade dich zu meiner Geburtstag ein."]),
      _s("Können wir uns um drei Uhr treffen?", "می‌توانیم ساعت سه همدیگر را ببینیم؟", "کولای شو چې په درېیو بجو سره ووینو؟",
         ["Kann wir uns um drei Uhr treffen?", "Können wir uns um drei Uhr treffe?"]),
    ],
    "reading": {
      "passage": [
        "Gulnaz schreibt ihrer Freundin Aida eine Nachricht.",
        "Sie möchte am Samstag ins Kino gehen.",
        "Aida hat am Samstag leider einen Termin beim Arzt.",
        "Sie fragt: Passt dir Sonntag um vier Uhr?",
        "Gulnaz sagt ja und freut sich.",
      ],
      "questions": [
        _q("Was möchte Gulnaz machen?", ["Ins Kino gehen", "Einkaufen", "Fußball spielen"], 0),
        _q("Warum kann Aida am Samstag nicht?", ["Sie arbeitet.", "Sie hat einen Termin beim Arzt.", "Sie ist in Berlin."], 1),
        _q("Wann treffen sie sich?", ["Am Samstag um vier Uhr", "Am Sonntag um vier Uhr", "Am Freitag um drei Uhr"], 1),
      ],
    },
  },
  "de-a2-05": {
    "sentences": [
      _s("Wie viel kostet ein Kilo Äpfel?", "یک کیلو سیب چند است؟", "یو کیلو مڼې په څو دي؟",
         ["Wie viele kostet ein Kilo Äpfel?", "Wie viel kostet ein Kilos Äpfel?"]),
      _s("Ich möchte eine Flasche Wasser, bitte.", "یک بوتل آب می‌خواهم، لطفاً.", "یو بوتل اوبه غواړم، مهرباني.",
         ["Ich möchte einen Flasche Wasser, bitte.", "Ich möchtest eine Flasche Wasser, bitte."]),
      _s("Wir möchten jetzt bezahlen, bitte.", "ما حالا می‌خواهیم پول بدهیم، لطفاً.", "موږ اوس غواړو پیسې ورکړو، مهرباني.",
         ["Wir möchte jetzt bezahlen, bitte.", "Wir möchten jetzt bezahlt, bitte."]),
    ],
    "reading": {
      "passage": [
        "Zaid und Farid gehen in ein afghanisches Restaurant in Hamburg.",
        "Der Kellner bringt die Speisekarte.",
        "Zaid bestellt Kabuli Palau und Farid nimmt Mantu.",
        "Sie trinken grünen Tee.",
        "Das Essen kostet zusammen 32 Euro.",
        "Es ist nicht billig, aber es schmeckt sehr gut.",
      ],
      "questions": [
        _q("Was bestellt Farid?", ["Kabuli Palau", "Mantu", "Fisch"], 1),
        _q("Was trinken sie?", ["Wasser", "Kaffee", "Grünen Tee"], 2),
        _q("Wie viel kostet das Essen?", ["23 Euro", "32 Euro", "13 Euro"], 1),
      ],
    },
  },
  "de-a2-06": {
    "sentences": [
      _s("Du sollst viel Wasser trinken.", "باید زیاد آب بنوشی.", "باید ډېرې اوبه وڅښې.",
         ["Du sollst viel Wasser trinkst.", "Du soll viel Wasser trinken."]),
      _s("Ich habe seit gestern Fieber.", "از دیروز تب دارم.", "له پرونه تبه لرم.",
         ["Ich bin seit gestern Fieber.", "Ich habe seit gestern Fiebern."]),
      _s("Wir haben ein Zimmer für zwei Nächte reserviert.", "ما یک اتاق برای دو شب رزرو کرده‌ایم.", "موږ د دوو شپو لپاره یوه کوټه ریزرو کړې ده.",
         ["Wir haben ein Zimmer für zwei Nacht reserviert.", "Wir sind ein Zimmer für zwei Nächte reserviert."]),
    ],
    "reading": {
      "passage": [
        "Saad ist in Berlin in einem Hotel.",
        "Am Morgen hat er Kopfschmerzen und Fieber.",
        "Er geht zur Apotheke.",
        "Die Apothekerin sagt: Sie sollen im Bett bleiben und viel Tee trinken.",
        "Am nächsten Tag geht es Saad besser.",
      ],
      "questions": [
        _q("Wo ist Saad?", ["In Kabul", "In Berlin", "In Hamburg"], 1),
        _q("Was soll Saad trinken?", ["Kaffee", "Viel Tee", "Milch"], 1),
        _q("Wie geht es Saad am nächsten Tag?", ["Schlechter", "Besser"], 1),
      ],
    },
  },
}

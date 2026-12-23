# German course, A1 part 2 (daily life). Mirrors English section "a1-2". See scripts/de_SPEC.md.

SECTIONS = [
  ("de-a1-2", "A1", "A1 · زندگی روزمره", "A1 · ورځنی ژوند",
   "غذا و بازار، روز و ساعت، زمان حال، منفی و سؤال، بدن، لباس، هوا و طبیعت.",
   "خواړه او بازار، ورځ او وخت، اوسنی وخت، منفي او پوښتنه، بدن، جامې، هوا او طبیعت.",
   [
    ("de-a1-09", "غذا و نوشیدنی", "خواړه او څښاک", "غذا، نوشیدنی و میوه با der، die و das.", "خواړه، څښاک او مېوې له der، die او das سره.", ["de-food", "de-drinks", "de-fruits"]),
    ("de-a1-10", "سبزی، وعده و بازار", "سابه، خواړه او بازار", "سبزی‌ها، وعده‌های غذا و خرید با Ich möchte.", "سابه، د ورځې خواړه او پېرل له Ich möchte سره.", ["de-vegetables", "de-meals", "de-shopping"]),
    ("de-a1-11", "روز و وقت", "ورځ او وخت", "روزها، ماه‌ها و ساعت: Wie spät ist es?", "ورځې، میاشتې او وخت: Wie spät ist es?", ["de-days", "de-months", "de-time"]),
    ("de-a1-12", "هر روز", "هره ورځ", "فعل‌های روزانه، صرف فعل در زمان حال و فعل در جای دوم.", "ورځني فعلونه، په اوسني وخت کې د فعل ګردان او فعل په دویم ځای کې.", ["de-verbs", "de-present", "de-routine"]),
    ("de-a1-13", "منفی و سؤال", "منفي او پوښتنه", "kein و nicht، سؤال بلی/نخیر و کلمه‌های W.", "kein او nicht، هو/نه پوښتنې او W کلمې.", ["de-negation", "de-yesno-q", "de-wquestions"]),
    ("de-a1-14", "بدن و احساس", "بدن او احساس", "اعضای بدن، احساس‌ها و نزد داکتر.", "د بدن غړي، احساسات او ډاکټر ته تګ.", ["de-body", "de-feelings", "de-doctor"]),
    ("de-a1-15", "لباس و هوا", "جامې او هوا", "لباس‌ها، tragen و anziehen، و هوای امروز.", "جامې، tragen او anziehen، او د نن هوا.", ["de-clothes", "de-wearing", "de-weather"]),
    ("de-a1-16", "فصل‌ها و طبیعت", "موسمونه او طبیعت", "فصل‌ها، طبیعت و گرمی و سردی هوا.", "موسمونه، طبیعت او د هوا تودوخه او سړښت.", ["de-seasons", "de-nature", "de-klima"]),
    ("de-a1-17", "حیوانات و صفت‌ها", "څاروي او صفتونه", "حیوانات، صفت‌ها و متضادها.", "څاروي، صفتونه او ضدونه.", ["de-tiere", "de-adjectives", "de-opposites"]),
   ]),
]

LESSONS = [
  # --- de-a1-09 food & drinks & fruit ---
  ("de-food", "غذا", "خواړه",
   "در آلمانی هر اسم der، die یا das دارد. اسم را همیشه با حرف کلان و با آرتیکلش یاد بگیر.",
   "په الماني کې هر نوم der، die یا das لري. نوم تل په لوی توری او له خپل آرتیکل سره زده کړه.",
   [("🍞", "das Brot", "نان", "ډوډۍ"), ("🍚", "der Reis", "برنج", "وريجې"), ("🥩", "das Fleisch", "گوشت", "غوښه"), ("🥚", "das Ei", "تخم مرغ", "هګۍ")],
   [("Ich esse Brot und Reis.", "من نان و برنج می‌خورم.", "زه ډوډۍ او وريجې خورم."),
    ("Das Fleisch schmeckt gut.", "گوشت مزه‌دار است.", "غوښه خوندوره ده."),
    ("Zahra isst ein Ei.", "زهرا یک تخم مرغ می‌خورد.", "زهرا یوه هګۍ خوري.")]),

  ("de-drinks", "نوشیدنی‌ها", "څښاکونه",
   "با trinken (نوشیدن) بگو چه می‌نوشی. Möchtest du...? یعنی «می‌خواهی...؟».",
   "له trinken (څښل) سره ووایه چې څه څښې. Möchtest du...? یعنې «غواړې...؟».",
   [("💧", "das Wasser", "آب", "اوبه"), ("🍵", "der Tee", "چای", "چای"), ("🥛", "die Milch", "شیر", "شيدې"), ("🧃", "der Saft", "آب میوه", "د مېوې اوبه")],
   [("Ich trinke grünen Tee.", "من چای سبز می‌نوشم.", "زه شین چای څښم."),
    ("Möchtest du Wasser?", "آب می‌خواهی؟", "اوبه غواړې؟"),
    ("Die Milch ist kalt.", "شیر سرد است.", "شيدې سړې دي.")]),

  ("de-fruits", "میوه‌ها", "مېوې",
   "نام میوه‌ها را با آرتیکل یاد بگیر. جمع آلمانی شکل‌های مختلف دارد: Apfel ← Äpfel.",
   "د مېوو نومونه له آرتیکل سره زده کړه. الماني جمع بېلابېل شکلونه لري: Apfel ← Äpfel.",
   [("🍎", "der Apfel", "سیب", "مڼه"), ("🍌", "die Banane", "کیله", "کېله"), ("🧺", "das Obst", "میوه", "مېوه"), ("🍊", "die Orange", "مالته", "مالټه")],
   [("Herat hat gutes Obst.", "هرات میوهٔ خوب دارد.", "هرات ښه مېوه لري."),
    ("Der Apfel ist rot.", "سیب سرخ است.", "مڼه سره ده."),
    ("Ich esse gern Bananen.", "من کیله را با خوشی می‌خورم.", "زه کېلې په خوښه خورم.")]),

  # --- de-a1-10 vegetables, meals, shopping ---
  ("de-vegetables", "سبزی‌ها", "سابه",
   "سبزی‌های بازار را به آلمانی بگو. بیشتر وقت‌ها جمع می‌گوییم: Kartoffeln، Tomaten.",
   "د بازار سابه په الماني ووایه. ډېری وخت جمع وایو: Kartoffeln، Tomaten.",
   [("🥔", "die Kartoffel", "کچالو", "کچالو"), ("🍅", "die Tomate", "بادنجان رومی", "رومي بانجان"), ("🥦", "das Gemüse", "سبزی", "سابه"), ("🥗", "der Salat", "سلاته", "سلاته")],
   [("Wir kaufen Kartoffeln und Gemüse.", "ما کچالو و سبزی می‌خریم.", "موږ کچالو او سابه اخلو."),
    ("Die Tomaten sind frisch.", "بادنجان رومی‌ها تازه هستند.", "رومي بانجان تازه دي."),
    ("Mama macht einen Salat.", "مادر سلاته درست می‌کند.", "مور سلاته جوړوي.")]),

  ("de-meals", "وعده‌های غذا", "د ورځې خواړه",
   "صبحانه، نان چاشت و نان شب. «گرسنه هستم» در آلمانی می‌شود Ich habe Hunger (گرسنگی دارم).",
   "ناری، د غرمې ډوډۍ او د ماښام ډوډۍ. «وږی یم» په الماني کې Ich habe Hunger (لوږه لرم) دی.",
   [("🍳", "das Frühstück", "صبحانه", "ناری"), ("🍲", "das Mittagessen", "نان چاشت", "د غرمې ډوډۍ"), ("🌙", "das Abendessen", "نان شب", "د ماښام ډوډۍ"), ("😋", "der Hunger", "گرسنگی", "لوږه")],
   [("Das Frühstück ist um sieben Uhr.", "صبحانه ساعت هفت است.", "ناری په اوو بجو دی."),
    ("Ich habe Hunger.", "من گرسنه هستم.", "زه وږی یم."),
    ("Wir essen zusammen zu Abend.", "ما با هم نان شب می‌خوریم.", "موږ یوځای د ماښام ډوډۍ خورو.")]),

  ("de-shopping", "خرید", "پېرل",
   "در دکان مؤدبانه بگو Ich möchte... (می‌خواهم) و قیمت را با Was kostet...? بپرس.",
   "په دوکان کې په ادب ووایه Ich möchte... (غواړم) او بیه له Was kostet...? سره وپوښته.",
   [("🙏", "Ich möchte", "من می‌خواهم (مؤدبانه)", "زه غواړم (په ادب)"), ("💶", "Was kostet", "قیمتش چند است", "بیه یې څو ده"), ("🛒", "der Markt", "بازار", "بازار"), ("💰", "das Geld", "پول", "پیسې")],
   [("Ich möchte ein Kilo Äpfel.", "من یک کیلو سیب می‌خواهم.", "زه یو کیلو مڼې غواړم."),
    ("Was kostet das Brot?", "نان چند است؟", "ډوډۍ په څو ده؟"),
    ("Das kostet zwei Euro.", "این دو یورو است.", "دا دوه یورو کېږي.")]),

  # --- de-a1-11 days, months, time ---
  ("de-days", "روزهای هفته", "د اونۍ ورځې",
   "روزهای هفته همه der هستند. برای «در روز...» می‌گوییم am: am Montag.",
   "د اونۍ ټولې ورځې der دي. د «په ... ورځ» لپاره وایو am: am Montag.",
   [("1️⃣", "der Montag", "دوشنبه", "دوشنبه"), ("🕌", "der Freitag", "جمعه", "جمعه"), ("🎉", "das Wochenende", "آخر هفته", "د اونۍ پای"), ("📅", "heute", "امروز", "نن")],
   [("Heute ist Montag.", "امروز دوشنبه است.", "نن دوشنبه ده."),
    ("Am Freitag besuchen wir Oma.", "روز جمعه به دیدن مادرکلان می‌رویم.", "په جمعه انا ته ورځو."),
    ("Was machst du am Wochenende?", "آخر هفته چه کار می‌کنی؟", "د اونۍ په پای څه کوې؟")]),

  ("de-months", "ماه‌ها و سال", "میاشتې او کال",
   "ماه‌های میلادی را یاد بگیر. برای «در ماه...» می‌گوییم im: im Januar.",
   "زېږدیزې میاشتې زده کړه. د «په ... میاشت کې» لپاره وایو im: im Januar.",
   [("❄️", "der Januar", "جنوری", "جنوري"), ("☀️", "der Juli", "جولای", "جولای"), ("🗓️", "der Monat", "ماه", "میاشت"), ("📆", "das Jahr", "سال", "کال")],
   [("Im Januar ist es kalt.", "در جنوری هوا سرد است.", "په جنوري کې یخ وي."),
    ("Mein Geburtstag ist im Juli.", "تولدم در جولای است.", "زما د زېږون ورځ په جولای کې ده."),
    ("Ein Jahr hat zwölf Monate.", "یک سال دوازده ماه دارد.", "یو کال دولس میاشتې لري.")]),

  ("de-time", "ساعت چند است؟", "څو بجې دي؟",
   "بپرس Wie spät ist es? دقت کن: halb neun یعنی هشت و نیم (نیم ساعت مانده به نه).",
   "وپوښته Wie spät ist es? پام کوه: halb neun یعنې اته نیمې (نیم ساعت نهو ته پاتې).",
   [("❓", "Wie spät ist es", "ساعت چند است", "څو بجې دي"), ("🕰️", "die Uhr", "ساعت", "ساعت"), ("🌓", "halb", "نیم", "نیم"), ("🕒", "das Viertel", "ربع", "پاو")],
   [("Es ist acht Uhr.", "ساعت هشت است.", "اته بجې دي."),
    ("Es ist halb neun.", "ساعت هشت و نیم است.", "اته نیمې بجې دي."),
    ("Wie spät ist es, bitte?", "لطفاً ساعت چند است؟", "مهرباني وکړئ، څو بجې دي؟")]),

  # --- de-a1-12 verbs, present tense, routine ---
  ("de-verbs", "فعل‌های روزانه", "ورځني فعلونه",
   "شکل اصلی فعل آلمانی به -en ختم می‌شود: essen، gehen، lernen.",
   "د الماني فعل اصلي بڼه په -en پای ته رسېږي: essen، gehen، lernen.",
   [("🍽️", "essen", "خوردن", "خوړل"), ("😴", "schlafen", "خوابیدن", "ویده کېدل"), ("🚶", "gehen", "رفتن", "تلل"), ("📖", "lernen", "آموختن", "زده کول")],
   [("Ich lerne Deutsch.", "من آلمانی می‌آموزم.", "زه الماني زده کوم."),
    ("Wir gehen in die Schule.", "ما به مکتب می‌رویم.", "موږ ښوونځي ته ځو."),
    ("Das Baby schläft.", "کودک خواب است.", "ماشوم ویده دی.")]),

  ("de-present", "صرف فعل در زمان حال", "په اوسني وخت کې د فعل ګردان",
   "آخر فعل با فاعل عوض می‌شود: ich wohn-e، du wohn-st، er/sie wohn-t، wir wohn-en.",
   "د فعل پای له فاعل سره بدلېږي: ich wohn-e، du wohn-st، er/sie wohn-t، wir wohn-en.",
   [("🙋", "ich wohne", "من زندگی می‌کنم", "زه اوسېږم"), ("👉", "du wohnst", "تو زندگی می‌کنی", "ته اوسېږې"), ("👤", "er wohnt", "او زندگی می‌کند", "هغه اوسېږي"), ("👥", "wir wohnen", "ما زندگی می‌کنیم", "موږ اوسېږو")],
   [("Ich wohne in Kabul.", "من در کابل زندگی می‌کنم.", "زه په کابل کې اوسېږم."),
    ("Wo wohnst du?", "تو کجا زندگی می‌کنی؟", "ته چېرته اوسېږې؟"),
    ("Farid wohnt in Berlin.", "فرید در برلین زندگی می‌کند.", "فرید په برلین کې اوسېږي.")]),

  ("de-routine", "کارهای هر روز", "د هرې ورځې کارونه",
   "در جملهٔ آلمانی فعل همیشه در جای دوم است: Um sechs Uhr stehe ich auf. فعل جداشدنی aufstehen، auf را به آخر جمله می‌فرستد.",
   "په الماني جمله کې فعل تل په دویم ځای کې وي: Um sechs Uhr stehe ich auf. بېلېدونکی فعل aufstehen خپل auf د جملې پای ته لېږي.",
   [("⏰", "aufstehen", "برخاستن", "پاڅېدل"), ("🪥", "Zähne putzen", "دندان شستن", "غاښونه مینځل"), ("🚌", "fahren", "با موتر رفتن", "په موټر تلل"), ("🏠", "nach Hause", "به خانه", "کور ته")],
   [("Um sechs Uhr stehe ich auf.", "ساعت شش برمی‌خیزم.", "په شپږو بجو پاڅېږم."),
    ("Dann putze ich die Zähne.", "بعد دندان‌هایم را می‌شویم.", "بیا غاښونه مینځم."),
    ("Am Abend gehe ich nach Hause.", "شام به خانه می‌روم.", "ماښام کور ته ځم.")]),

  # --- de-a1-13 negation, yes/no questions, W-questions ---
  ("de-negation", "kein و nicht", "kein او nicht",
   "برای اسم بدون آرتیکل یا با ein از kein استفاده کن (Ich habe kein Auto). برای فعل و صفت nicht (Das ist nicht teuer).",
   "د هغه نوم لپاره چې آرتیکل نه لري یا ein لري kein وکاروه (Ich habe kein Auto). د فعل او صفت لپاره nicht (Das ist nicht teuer).",
   [("🚫", "kein", "هیچ (برای اسم)", "هېڅ (د نوم لپاره)"), ("❌", "nicht", "نَه (برای فعل و صفت)", "نه (د فعل او صفت لپاره)"), ("✅", "ja", "بلی", "هو"), ("🙅", "nein", "نخیر", "نه، نه")],
   [("Ich habe kein Auto.", "من موتر ندارم.", "زه موټر نه لرم."),
    ("Das ist nicht teuer.", "این گران نیست.", "دا ګران نه دی."),
    ("Nein, ich trinke keinen Kaffee.", "نخیر، من قهوه نمی‌نوشم.", "نه، زه قهوه نه څښم.")]),

  ("de-yesno-q", "سؤال بلی یا نخیر", "د هو یا نه پوښتنه",
   "در سؤال بلی/نخیر فعل اول می‌آید: Hast du Zeit? اگر به سؤال منفی جواب مثبت بدهی، بگو doch.",
   "د هو/نه په پوښتنه کې فعل لومړی راځي: Hast du Zeit? که منفي پوښتنې ته مثبت ځواب ورکوې، ووایه doch.",
   [("❔", "Hast du", "آیا تو داری", "ایا ته لرې"), ("🙋", "Bist du", "آیا تو هستی", "ایا ته یې"), ("👍", "doch", "چرا (جواب مثبت به سؤال منفی)", "ولې نه (منفي پوښتنې ته هو)"), ("🤷", "vielleicht", "شاید", "ښايي")],
   [("Hast du Zeit?", "وقت داری؟", "وخت لرې؟"),
    ("Bist du müde?", "خسته هستی؟", "ستړی یې؟"),
    ("Kommt Gulnaz heute?", "آیا گلناز امروز می‌آید؟", "ایا ګلناز نن راځي؟")]),

  ("de-wquestions", "کلمه‌های سؤالی W", "د W پوښتنیزې کلمې",
   "کلمهٔ سؤالی اول می‌آید و فعل دوم: Wo wohnst du? بیشتر کلمه‌های سؤالی با W شروع می‌شوند.",
   "پوښتنیزه کلمه لومړی راځي او فعل دویم: Wo wohnst du? ډېری پوښتنیزې کلمې په W پیلېږي.",
   [("👤", "wer", "کی", "څوک"), ("❓", "was", "چه", "څه"), ("📍", "wo", "کجا", "چېرته"), ("⏳", "wann", "چه وقت", "کله")],
   [("Wer ist das?", "این کیست؟", "دا څوک دی؟"),
    ("Wo ist der Bahnhof?", "ایستگاه قطار کجاست؟", "د اورګاډي تمځای چېرته دی؟"),
    ("Wann kommst du nach Hause?", "چه وقت به خانه می‌آیی؟", "کله کور ته راځې؟")]),

  # --- de-a1-14 body, feelings, doctor ---
  ("de-body", "اعضای بدن", "د بدن غړي",
   "اعضای بدن با آرتیکل. برای درد بگو: ... tut weh (درد می‌کند).",
   "د بدن غړي له آرتیکل سره. د درد لپاره ووایه: ... tut weh (خوږېږي).",
   [("🗣️", "der Kopf", "سر", "سر"), ("✋", "die Hand", "دست", "لاس"), ("👁️", "das Auge", "چشم", "سترګه"), ("🫃", "der Bauch", "شکم", "خېټه")],
   [("Ich habe zwei Hände.", "من دو دست دارم.", "زه دوه لاسونه لرم."),
    ("Mein Kopf tut weh.", "سرم درد می‌کند.", "سر مې خوږېږي."),
    ("Aida hat braune Augen.", "آیدا چشمان قهوه‌ای دارد.", "عایده نسواري سترګې لري.")]),

  ("de-feelings", "احساس‌ها", "احساسات",
   "احساس را با sein بگو: Ich bin glücklich. برای پرسیدن: Wie geht es dir?",
   "احساس له sein سره ووایه: Ich bin glücklich. د پوښتنې لپاره: Wie geht es dir?",
   [("😊", "glücklich", "خوشحال", "خوشاله"), ("😢", "traurig", "غمگین", "خفه"), ("🥱", "müde", "خسته", "ستړی"), ("😠", "böse", "قهر", "په غوسه")],
   [("Ich bin heute glücklich.", "من امروز خوشحال هستم.", "زه نن خوشاله یم."),
    ("Warum bist du traurig?", "چرا غمگین هستی؟", "ولې خفه یې؟"),
    ("Saad ist sehr müde.", "سعد خیلی خسته است.", "سعد ډېر ستړی دی.")]),

  ("de-doctor", "نزد داکتر", "ډاکټر ته تګ",
   "با داکتر رسمی حرف بزن و Sie بگو، نه du. مریضی را با Ich habe... بگو: Ich habe Fieber.",
   "له ډاکټر سره رسمي خبرې وکړه او Sie ووایه، نه du. ناروغي له Ich habe... سره ووایه: Ich habe Fieber.",
   [("🩺", "der Arzt", "داکتر", "ډاکټر"), ("🤒", "krank", "مریض", "ناروغ"), ("🌡️", "das Fieber", "تب", "تبه"), ("💊", "das Medikament", "دوا", "درمل")],
   [("Ich bin krank.", "من مریض هستم.", "زه ناروغ یم."),
    ("Ich habe Fieber und Husten.", "تب و سرفه دارم.", "تبه او ټوخی لرم."),
    ("Alles Gute!", "به امید صحت، همه چیز خوب باشد!", "ټول ښه دې وي!")]),

  # --- de-a1-15 clothes, wearing, weather ---
  ("de-clothes", "لباس‌ها", "جامې",
   "نام لباس‌ها را با آرتیکل یاد بگیر. die Schuhe جمع است.",
   "د جامو نومونه له آرتیکل سره زده کړه. die Schuhe جمع ده.",
   [("👔", "das Hemd", "پیراهن", "کمیس"), ("👖", "die Hose", "پتلون", "پتلون"), ("👟", "die Schuhe", "بوت‌ها", "بوټونه"), ("🧥", "die Jacke", "جاکت", "جاکټ")],
   [("Das Hemd ist weiß.", "پیراهن سفید است.", "کمیس سپین دی."),
    ("Ich brauche neue Schuhe.", "من بوت نو لازم دارم.", "ما ته نوي بوټونه پکار دي."),
    ("Die Jacke ist zu groß.", "جاکت بسیار کلان است.", "جاکټ ډېر لوی دی.")]),

  ("de-wearing", "پوشیدن", "اغوستل",
   "tragen یعنی به تن داشتن و صدایش عوض می‌شود: du trägst، er trägt. anziehen جداشدنی است: Ich ziehe die Jacke an.",
   "tragen یعنې په تن لرل او غږ یې بدلېږي: du trägst، er trägt. anziehen بېلېدونکی دی: Ich ziehe die Jacke an.",
   [("👕", "tragen", "به تن داشتن", "په تن لرل"), ("🧤", "anziehen", "لباس پوشیدن", "جامې اغوستل"), ("🧥", "der Mantel", "بالاپوش", "کوټ"), ("🧢", "die Mütze", "کلاه", "خولۍ")],
   [("Zahra trägt einen blauen Mantel.", "زهرا یک بالاپوش آبی پوشیده است.", "زهرا شین کوټ اغوستی دی."),
    ("Zieh deine Jacke an!", "جاکتت را بپوش!", "خپل جاکټ واغونده!"),
    ("Was trägst du heute?", "امروز چه پوشیده‌ای؟", "نن دې څه اغوستي دي؟")]),

  ("de-weather", "هوا", "هوا",
   "برای هوا فاعل es است: es regnet (باران می‌بارد)، es schneit (برف می‌بارد)، es ist kalt.",
   "د هوا لپاره فاعل es دی: es regnet (باران وریږي)، es schneit (واوره وریږي)، es ist kalt.",
   [("☀️", "die Sonne", "آفتاب", "لمر"), ("🌧️", "der Regen", "باران", "باران"), ("❄️", "der Schnee", "برف", "واوره"), ("🌤️", "das Wetter", "هوا (آب و هوا)", "هوا")],
   [("Wie ist das Wetter heute?", "امروز هوا چطور است؟", "نن هوا څنګه ده؟"),
    ("Es regnet in Hamburg.", "در هامبورگ باران می‌بارد.", "په هامبورګ کې باران وریږي."),
    ("In Kabul schneit es.", "در کابل برف می‌بارد.", "په کابل کې واوره وریږي.")]),

  # --- de-a1-16 seasons, nature, wild animals ---
  ("de-seasons", "فصل‌ها", "موسمونه",
   "چهار فصل همه der هستند. «در فصل...» می‌شود im: im Sommer.",
   "څلور واړه موسمونه der دي. «په ... موسم کې» کېږي im: im Sommer.",
   [("🌸", "der Frühling", "بهار", "پسرلی"), ("🌞", "der Sommer", "تابستان", "اوړی"), ("🍂", "der Herbst", "خزان", "منی"), ("⛄", "der Winter", "زمستان", "ژمی")],
   [("Im Sommer ist es heiß.", "در تابستان هوا گرم است.", "په اوړي کې ګرمي وي."),
    ("Der Winter in Kabul ist kalt.", "زمستان کابل سرد است.", "د کابل ژمی سوړ دی."),
    ("Im Herbst fallen die Blätter.", "در خزان برگ‌ها می‌ریزند.", "په مني کې پاڼې رژېږي.")]),

  ("de-nature", "طبیعت", "طبیعت",
   "کوه، دریا، درخت و گل. جمع: Berg ← Berge، Baum ← Bäume، Blume ← Blumen.",
   "غر، سیند، ونه او ګل. جمع: Berg ← Berge، Baum ← Bäume، Blume ← Blumen.",
   [("⛰️", "der Berg", "کوه", "غر"), ("🏞️", "der Fluss", "دریا", "سیند"), ("🌳", "der Baum", "درخت", "ونه"), ("🌷", "die Blume", "گل", "ګل")],
   [("Afghanistan hat hohe Berge.", "افغانستان کوه‌های بلند دارد.", "افغانستان لوړ غرونه لري."),
    ("Der Fluss ist lang.", "دریا دراز است.", "سیند اوږد دی."),
    ("Im Garten sind viele Blumen.", "در باغ گل‌های زیاد است.", "په باغ کې ډېر ګلونه دي.")]),

  ("de-klima", "گرم و سرد", "ګرم او سوړ",
   "برای هوا از es استفاده کن: Es ist warm. درجهٔ هوا را با Grad می‌گویند: Es sind 30 Grad. minus یعنی زیر صفر.",
   "د هوا لپاره es وکاروه: Es ist warm. د هوا درجه په Grad ویل کېږي: Es sind 30 Grad. minus یعنې له صفر لاندې.",
   [("🌡️", "der Grad", "درجه", "درجه"), ("💨", "der Wind", "باد", "باد"), ("🌤️", "warm", "گرم", "تود"), ("☁️", "die Wolke", "ابر", "ورېځ")],
   [("Heute sind es 30 Grad.", "امروز ۳۰ درجه است.", "نن ۳۰ درجې دي."),
    ("In Kabul sind es minus fünf Grad.", "در کابل منفی پنج درجه است.", "په کابل کې منفي پنځه درجې دي."),
    ("Der Wind ist heute stark.", "امروز باد تند است.", "نن باد تېز دی.")]),

  # --- de-a1-17 farm animals, adjectives, opposites ---
  ("de-tiere", "حیوانات", "څاروي",
   "das Tier یعنی حیوان؛ جمع: die Tiere. Haben Sie ein Tier? یعنی «حیوان دارید؟». جمع: Hund ← Hunde، Katze ← Katzen، Pferd ← Pferde.",
   "das Tier یعنې څاروی؛ جمع: die Tiere. Haben Sie ein Tier? یعنې «څاروی لرئ؟». جمع: Hund ← Hunde، Katze ← Katzen، Pferd ← Pferde.",
   [("🐾", "das Tier", "حیوان", "څاروی"), ("🐶", "der Hund", "سگ", "سپی"), ("🐱", "die Katze", "پشک", "پیشو"), ("🐎", "das Pferd", "اسپ", "آس")],
   [("Wir haben einen Hund.", "ما یک سگ داریم.", "موږ یو سپی لرو."),
    ("Mein Onkel hat zwei Pferde.", "کاکایم دو اسپ دارد.", "تره مې دوه آسونه لري."),
    ("Das Pferd läuft schnell.", "اسپ تیز می‌دود.", "آس ګړندی منډه وهي.")]),

  ("de-adjectives", "صفت‌ها", "صفتونه",
   "صفت بعد از sein آخر نمی‌گیرد: Das Haus ist groß. sehr یعنی «خیلی».",
   "صفت له sein وروسته پای نه اخلي: Das Haus ist groß. sehr یعنې «ډېر».",
   [("🐘", "groß", "کلان", "لوی"), ("🐭", "klein", "خورد", "کوچنی"), ("🌹", "schön", "زیبا", "ښکلی"), ("⚡", "schnell", "تیز", "ګړندی")],
   [("Das Haus ist groß.", "خانه کلان است.", "کور لوی دی."),
    ("Mein Bruder ist klein.", "برادرم خورد است.", "ورور مې کوچنی دی."),
    ("Herat ist sehr schön.", "هرات خیلی زیباست.", "هرات ډېر ښکلی دی.")]),

  ("de-opposites", "متضادها", "ضدونه",
   "صفت‌ها را جفت‌جفت یاد بگیر: heiß و kalt، alt و neu. alt برای آدم «پیر» و برای چیز «کهنه» است.",
   "صفتونه جوړه جوړه زده کړه: heiß او kalt، alt او neu. alt د انسان لپاره «زوړ» او د شي لپاره «زوړ، کهنه» دی.",
   [("🔥", "heiß", "داغ", "ګرم"), ("🧊", "kalt", "سرد", "سوړ"), ("📻", "alt", "کهنه", "زوړ"), ("✨", "neu", "نو", "نوی")],
   [("Der Tee ist heiß, das Wasser kalt.", "چای داغ است و آب سرد.", "چای ګرم دی او اوبه سړې."),
    ("Mein Handy ist alt.", "موبایلم کهنه است.", "زما موبایل زوړ دی."),
    ("Das Auto ist neu, nicht alt.", "موتر نو است، نه کهنه.", "موټر نوی دی، زوړ نه دی.")]),
]


def S(text, fa, ps, wrong):
    return {"text": text, "meaning": {"fa": fa, "ps": ps}, "wrong": wrong}


def Q(prompt, options, answer):
    return {"prompt": prompt, "options": options, "answer": answer}


MORE = {
  "de-a1-09": {
    "sentences": [
      S("Ich trinke jeden Morgen Tee.", "من هر صبح چای می‌نوشم.", "زه هر سهار چای څښم.",
        ["Ich trinkst jeden Morgen Tee.", "Ich trinkt jeden Morgen Tee."]),
      S("Wir essen Reis mit Fleisch.", "ما برنج با گوشت می‌خوریم.", "موږ وريجې له غوښې سره خورو.",
        ["Wir isst Reis mit Fleisch.", "Wir esse Reis mit Fleisch."]),
      S("Der Apfel ist süß.", "سیب شیرین است.", "مڼه خوږه ده.",
        ["Die Apfel ist süß.", "Das Apfel ist süß."]),
    ],
    "reading": {
      "passage": ["Farid wohnt in Herat.", "Am Morgen isst er Brot und ein Ei.", "Er trinkt schwarzen Tee.",
                  "Am Mittag isst er Reis mit Fleisch.", "Dann isst er Obst aus Herat."],
      "questions": [
        Q("Was trinkt Farid am Morgen?", ["Saft", "Schwarzen Tee", "Wasser"], 1),
        Q("Was isst Farid am Mittag?", ["Brot und ein Ei", "Reis mit Fleisch", "Bananen"], 1),
        Q("Woher ist das Obst?", ["Aus Kabul", "Aus Berlin", "Aus Herat"], 2),
      ],
    },
  },
  "de-a1-10": {
    "sentences": [
      S("Ich möchte ein Kilo Tomaten.", "من یک کیلو بادنجان رومی می‌خواهم.", "زه یو کیلو رومي بانجان غواړم.",
        ["Ich möchten ein Kilo Tomaten.", "Ich möchtest ein Kilo Tomaten."]),
      S("Was kostet der Salat?", "سلاته چند است؟", "سلاته په څو ده؟",
        ["Wer kostet der Salat?", "Wo kostet der Salat?"]),
      S("Zum Frühstück esse ich Brot.", "برای صبحانه نان می‌خورم.", "د ناري لپاره ډوډۍ خورم.",
        ["Zum Frühstück essen ich Brot.", "Zum Frühstück isst ich Brot."]),
    ],
    "reading": {
      "passage": ["Zahra geht auf den Markt.", "Sie möchte Kartoffeln und Tomaten.", "Ein Kilo Kartoffeln kostet zwei Euro.",
                  "Die Tomaten kosten einen Euro.", "Am Abend kocht Zahra Suppe für die Familie."],
      "questions": [
        Q("Was möchte Zahra?", ["Äpfel und Bananen", "Kartoffeln und Tomaten", "Reis und Fleisch"], 1),
        Q("Was kostet ein Kilo Kartoffeln?", ["Einen Euro", "Zwei Euro", "Fünf Euro"], 1),
        Q("Was kocht Zahra am Abend?", ["Suppe", "Reis", "Tee"], 0),
      ],
    },
  },
  "de-a1-11": {
    "sentences": [
      S("Heute ist Freitag.", "امروز جمعه است.", "نن جمعه ده.",
        ["Heute bist Freitag.", "Heute sind Freitag."]),
      S("Es ist halb acht.", "ساعت هفت و نیم است.", "اووه نیمې بجې دي.",
        ["Es bin halb acht.", "Es sind halb acht."]),
      S("Im Juli ist es heiß.", "در جولای هوا گرم است.", "په جولای کې ګرمي وي.",
        ["Am Juli ist es heiß.", "Um Juli ist es heiß."]),
    ],
    "reading": {
      "passage": ["Heute ist Samstag.", "Saad steht um acht Uhr auf.", "Um halb zehn spielt er Fußball.",
                  "Am Montag geht er wieder in die Schule.", "Sein Geburtstag ist im März."],
      "questions": [
        Q("Welcher Tag ist heute?", ["Montag", "Samstag", "Freitag"], 1),
        Q("Wann steht Saad auf?", ["Um acht Uhr", "Um halb zehn", "Um sechs Uhr"], 0),
        Q("Wann hat Saad Geburtstag?", ["Im Juli", "Im Januar", "Im März"], 2),
      ],
    },
  },
  "de-a1-12": {
    "sentences": [
      S("Ich lerne jeden Tag Deutsch.", "من هر روز آلمانی می‌آموزم.", "زه هره ورځ الماني زده کوم.",
        ["Ich lernst jeden Tag Deutsch.", "Ich lernen jeden Tag Deutsch."]),
      S("Um sieben Uhr frühstücke ich.", "ساعت هفت صبحانه می‌خورم.", "په اوو بجو ناری کوم.",
        ["Um sieben Uhr frühstückst ich.", "Um sieben Uhr frühstückt ich."]),
      S("Gulnaz wohnt in Hamburg.", "گلناز در هامبورگ زندگی می‌کند.", "ګلناز په هامبورګ کې اوسېږي.",
        ["Gulnaz wohne in Hamburg.", "Gulnaz wohnen in Hamburg."]),
    ],
    "reading": {
      "passage": ["Zaid wohnt in Berlin.", "Er steht jeden Tag um sechs Uhr auf.", "Dann putzt er die Zähne und frühstückt.",
                  "Um acht Uhr fährt er mit dem Bus zur Schule.", "Am Abend lernt er Deutsch und schläft um zehn Uhr."],
      "questions": [
        Q("Wo wohnt Zaid?", ["In Kabul", "In Berlin", "In Hamburg"], 1),
        Q("Wie fährt Zaid zur Schule?", ["Mit dem Bus", "Mit dem Auto", "Mit dem Fahrrad"], 0),
        Q("Wann schläft Zaid?", ["Um sechs Uhr", "Um acht Uhr", "Um zehn Uhr"], 2),
      ],
    },
  },
  "de-a1-13": {
    "sentences": [
      S("Ich habe keine Zeit.", "من وقت ندارم.", "زه وخت نه لرم.",
        ["Ich habe nicht Zeit.", "Ich habe kein Zeit."]),
      S("Wo wohnst du?", "تو کجا زندگی می‌کنی؟", "ته چېرته اوسېږې؟",
        ["Wer wohnst du?", "Was wohnst du?"]),
      S("Hast du einen Bruder?", "آیا برادر داری؟", "ایا ورور لرې؟",
        ["Hat du einen Bruder?", "Habt du einen Bruder?"]),
    ],
    "reading": {
      "passage": ["Aida ist neu in der Klasse.", "Sie kommt aus Kabul und wohnt jetzt in Hamburg.",
                  "Sie hat keine Geschwister.", "Sie spricht nicht viel Deutsch, aber sie lernt schnell."],
      "questions": [
        Q("Woher kommt Aida?", ["Aus Hamburg", "Aus Kabul", "Aus Herat"], 1),
        Q("Hat Aida Geschwister?", ["Ja, einen Bruder", "Nein, sie hat keine Geschwister", "Ja, zwei Schwestern"], 1),
        Q("Spricht Aida viel Deutsch?", ["Ja, sehr viel", "Nein, nicht viel"], 1),
      ],
    },
  },
  "de-a1-14": {
    "sentences": [
      S("Mein Kopf tut weh.", "سرم درد می‌کند.", "سر مې خوږېږي.",
        ["Mein Kopf tun weh.", "Mein Kopf tust weh."]),
      S("Ich bin heute sehr müde.", "من امروز خیلی خسته هستم.", "زه نن ډېر ستړی یم.",
        ["Ich ist heute sehr müde.", "Ich bist heute sehr müde."]),
      S("Der Arzt gibt mir ein Medikament.", "داکتر به من دوا می‌دهد.", "ډاکټر ما ته درمل راکوي.",
        ["Der Arzt gebe mir ein Medikament.", "Der Arzt geben mir ein Medikament."]),
    ],
    "reading": {
      "passage": ["Barfi ist heute krank.", "Er hat Fieber und sein Bauch tut weh.", "Er geht mit seiner Mutter zum Arzt.",
                  "Der Arzt sagt: Trink viel Wasser und schlaf gut.", "Morgen ist Barfi wieder glücklich."],
      "questions": [
        Q("Was hat Barfi?", ["Fieber", "Hunger", "Zeit"], 0),
        Q("Mit wem geht Barfi zum Arzt?", ["Mit seinem Vater", "Mit seiner Mutter", "Mit Farid"], 1),
        Q("Was sagt der Arzt?", ["Iss viel Fleisch", "Trink viel Wasser", "Spiel Fußball"], 1),
      ],
    },
  },
  "de-a1-15": {
    "sentences": [
      S("Im Winter trage ich eine Jacke.", "در زمستان جاکت می‌پوشم.", "په ژمي کې جاکټ اغوندم.",
        ["Im Winter trägt ich eine Jacke.", "Im Winter trägst ich eine Jacke."]),
      S("Es regnet heute in Hamburg.", "امروز در هامبورگ باران می‌بارد.", "نن په هامبورګ کې باران وریږي.",
        ["Es regnen heute in Hamburg.", "Es regnest heute in Hamburg."]),
      S("Die Schuhe sind neu.", "بوت‌ها نو هستند.", "بوټونه نوي دي.",
        ["Die Schuhe ist neu.", "Die Schuhe bist neu."]),
    ],
    "reading": {
      "passage": ["Heute ist es kalt in Kabul.", "Es schneit seit dem Morgen.", "Gulnaz trägt eine warme Jacke und eine Mütze.",
                  "Ihr Bruder zieht neue Schuhe an.", "Sie gehen zusammen in den Park."],
      "questions": [
        Q("Wie ist das Wetter in Kabul?", ["Heiß und sonnig", "Kalt, es schneit", "Es regnet"], 1),
        Q("Was trägt Gulnaz?", ["Eine Jacke und eine Mütze", "Ein Hemd", "Eine Hose und einen Mantel"], 0),
        Q("Wohin gehen sie?", ["In die Schule", "In den Park", "Zum Markt"], 1),
      ],
    },
  },
  "de-a1-16": {
    "sentences": [
      S("Im Frühling ist es warm.", "در بهار هوا گرم است.", "په پسرلي کې هوا توده وي.",
        ["Im Frühling bist es warm.", "Am Frühling ist es warm."]),
      S("Der Berg ist sehr hoch.", "کوه خیلی بلند است.", "غر ډېر لوړ دی.",
        ["Der Berg sind sehr hoch.", "Die Berg ist sehr hoch."]),
      S("Der Wind ist sehr kalt.", "باد خیلی سرد است.", "باد ډېر سوړ دی.",
        ["Der Wind sind sehr kalt.", "Das Wind ist sehr kalt."]),
    ],
    "reading": {
      "passage": ["Im Sommer fährt Farids Familie in die Berge.", "Dort gibt es einen Fluss und viele Bäume.",
                  "Am Morgen singen die Vögel.", "In der Nacht ist es kalt, nur fünf Grad.", "Farid liebt die Natur."],
      "questions": [
        Q("Wann fährt die Familie in die Berge?", ["Im Winter", "Im Sommer", "Im Herbst"], 1),
        Q("Wie ist es in der Nacht?", ["Heiß", "Kalt, nur fünf Grad", "Warm, dreißig Grad"], 1),
        Q("Was gibt es dort?", ["Einen Fluss und viele Bäume", "Einen Markt", "Viele Autos"], 0),
      ],
    },
  },
  "de-a1-17": {
    "sentences": [
      S("Der Hund ist groß.", "سگ کلان است.", "سپی لوی دی.",
        ["Der Hund sind groß.", "Die Hund ist groß."]),
      S("Das Pferd ist schnell, nicht langsam.", "اسپ تیز است، نه آهسته.", "آس ګړندی دی، ورو نه دی.",
        ["Das Pferd ist schnell, kein langsam.", "Das Pferd bist schnell, nicht langsam."]),
      S("Mein Onkel hat zwei Pferde.", "کاکایم دو اسپ دارد.", "تره مې دوه آسونه لري.",
        ["Mein Onkel habe zwei Pferde.", "Mein Onkel hast zwei Pferde."]),
    ],
    "reading": {
      "passage": ["Mein Onkel wohnt in einem Dorf bei Herat.", "Er hat zwei Pferde, einen Hund und eine Katze.",
                  "Sein Pferd ist alt, aber sehr stark.", "Die Katze ist klein und schnell.", "Ich besuche meinen Onkel im Sommer."],
      "questions": [
        Q("Wo wohnt der Onkel?", ["Bei Kabul", "Bei Herat", "In Berlin"], 1),
        Q("Wie viele Pferde hat der Onkel?", ["Zwei", "Zehn", "Viele"], 0),
        Q("Wie ist das Pferd?", ["Jung und schnell", "Alt, aber stark", "Klein und schwach"], 1),
      ],
    },
  },
}

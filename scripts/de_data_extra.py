# German extra chapters (Dari and Pashto), same shape as scripts/de_SPEC.md.
# - A2 (section de-a2-2, new chapters only): de-a2-07 childcare, studies/exams, insurance;
#   de-a2-08 consulate/visa, accident/emergency 112, bank account. These are the A2 sub-themes the Goethe A1–A2 theme
#   inventory lists and docs/de-GOETHE.md flagged as still thin (Kinderbetreuung, Studium/Prüfungen, Versicherungen,
#   konsularische Vertretung, Unfall); words checked against the Goethe-Zertifikat A2 Wortliste, with Versicherung,
#   Visum, Konsulat, Krankenwagen taken from the Goethe-Zertifikat B1 Wortliste because the A2 theme needs them.
# - B1 (new section de-b1-2): life in Germany — offices, housing, Integrationskurs and everyday life. Concept words
#   checked against the Goethe-Zertifikat B1 Wortliste (goethe.de/pro/relaunch/prf/de/Goethe-Zertifikat_B1_Wortliste.pdf);
#   institution names that the list does not print (Ausländerbehörde, Bürgeramt, Jobcenter, Integrationskurs,
#   Grundgesetz, Kita) are kept because the topic is about them.
# All wording is our own.

SECTIONS = [
  ("de-a2-2", "A2", "A2 · بیرون از خانه", "A2 · له کوره بهر",
   "خانه و دعوت، خرید و اداره، و سلامتی و سفر.", "کور او بلنه، پېرل او اداره، او روغتیا او سفر.",
   [
    ("de-a2-07", "کودکستان، درس و بیمه", "وړکتون، زده کړه او بیمه",
     "کودکستان و پرستار کودک، امتحان و پوهنتون، و بیمه.", "وړکتون او د ماشوم ساتونکی، ازموینه او پوهنتون، او بیمه.",
     ["de-kindergarten", "de-pruefung", "de-versicherung"]),
    ("de-a2-08", "قونسلگری، حادثه و بانک", "قونسلګري، پېښه او بانک",
     "ویزه و پاسپورت، حادثه و شمارهٔ ۱۱۲، و حساب بانکی.", "ویزه او پاسپورت، پېښه او ۱۱۲ شمېره، او بانکي حساب.",
     ["de-konsulat", "de-notfall", "de-konto"]),
   ]),
  ("de-b1-2", "B1", "B1 · زندگی در آلمان", "B1 · په آلمان کې ژوند",
   "ادارات، جستجوی خانه و همسایه، کورس ادغام، داکتر و بیمه، و کودکستان و مکتب.",
   "ادارې، د کور لټون او ګاونډیان، د ادغام کورس، ډاکټر او بیمه، او وړکتون او ښوونځی.",
   [
    ("de-b1-05", "در ادارات", "په ادارو کې",
     "ادارهٔ امور خارجیان، ثبت آدرس و جاب‌سنتر.", "د بهرنیانو اداره، د پتې ثبت او جاب سنټر.",
     ["de-b1-auslaenderbehoerde", "de-b1-anmeldung", "de-b1-jobcenter"]),
    ("de-b1-06", "خانه و همسایه", "کور او ګاونډیان",
     "جستجوی خانه با جملهٔ موصولی، قرارداد کرایه و مقررات ساختمان.", "د کور لټون له موصولي جملې سره، د کرایې تړون او د ودانۍ مقررات.",
     ["de-b1-wohnungssuche", "de-b1-mietvertrag", "de-b1-hausordnung"]),
    ("de-b1-07", "ادغام و زندگی روزمره", "ادغام او ورځنی ژوند",
     "کورس ادغام و تست «زندگی در آلمان»، داکتر و بیمهٔ صحی، و کودکستان و مکتب.", "د ادغام کورس او د «په آلمان کې ژوند» ازموینه، ډاکټر او روغتیايي بیمه، او وړکتون او ښوونځی.",
     ["de-b1-integrationskurs", "de-b1-arzt-kasse", "de-b1-kita-schule"]),
   ]),
]

LESSONS = [
  # ================================================================== A2 · de-a2-07 childcare, exams, insurance
  ("de-kindergarten", "کودکستان و نگهداری کودک", "وړکتون او د ماشوم ساتنه",
   "der Kindergarten یعنی کودکستان. abholen (آوردن کسی) و aufpassen (مواظبت کردن) جدا می‌شوند: Ich hole meine Tochter ab. با Dativ می‌گویی: im Kindergarten (= in dem)، و برای جهت با Akkusativ: in den Kindergarten.",
   "der Kindergarten یعنې وړکتون. abholen (څوک راوړل) او aufpassen (پاملرنه کول) جلا کېږي: Ich hole meine Tochter ab. له Dativ سره وایې: im Kindergarten (= in dem)، او د لوري لپاره له Akkusativ سره: in den Kindergarten.",
   [("🧸", "der Kindergarten", "کودکستان", "وړکتون"), ("🍼", "der Babysitter", "پرستار کودک", "د ماشوم ساتونکی"),
    ("🚸", "abholen", "آوردن (کسی از جایی)", "راوستل (څوک له یو ځای)"), ("👀", "aufpassen", "مواظبت کردن", "پاملرنه کول")],
   [("Meine Tochter geht in den Kindergarten.", "دخترم به کودکستان می‌رود.", "لور مې وړکتون ته ځي."),
    ("Ich hole sie um vier Uhr ab.", "ساعت چهار او را می‌آورم.", "په څلورو بجو یې راولم."),
    ("Der Babysitter passt heute Abend auf die Kinder auf.", "امشب پرستار کودک از بچه‌ها مواظبت می‌کند.", "نن شپه د ماشوم ساتونکی د ماشومانو پاملرنه کوي.")]),

  ("de-pruefung", "امتحان و پوهنتون", "ازموینه او پوهنتون",
   "die Prüfung یعنی امتحان. «کامیاب شدن» با bestehen گفته می‌شود و Perfekt آن بی‌قاعده است: Ich habe die Prüfung bestanden. studieren یعنی در پوهنتون درس خواندن؛ در مکتب و کورس lernen می‌گویند.",
   "die Prüfung یعنې ازموینه. «بریالی کېدل» په bestehen ویل کېږي او Perfekt یې نامنظم دی: Ich habe die Prüfung bestanden. studieren یعنې په پوهنتون کې زده کړه کول؛ په ښوونځي او کورس کې lernen وايي.",
   [("📝", "die Prüfung", "امتحان", "ازموینه"), ("✅", "bestehen", "کامیاب شدن", "بریالی کېدل"),
    ("🎓", "studieren", "در پوهنتون درس خواندن", "په پوهنتون کې لوستل"), ("💯", "die Note", "نمره", "نومره")],
   [("Ich habe die Prüfung bestanden!", "در امتحان کامیاب شدم!", "په ازموینه کې بریالی شوم!"),
    ("Zahra studiert Medizin an der Universität Berlin.", "زهرا در پوهنتون برلین طب می‌خواند.", "زهرا د برلین په پوهنتون کې طب لولي."),
    ("Bei Prüfungen bin ich immer nervös.", "در امتحان‌ها همیشه پریشان هستم.", "په ازموینو کې تل اندېښمن یم.")]),

  ("de-versicherung", "بیمه", "بیمه",
   "die Versicherung یعنی بیمه. در آلمان بیمهٔ صحی (die Krankenversicherung) برای همه لازم است. بگو: Ich bin versichert. کلمهٔ مرکب جنس کلمهٔ آخر را می‌گیرد: das Auto + die Versicherung = die Autoversicherung.",
   "die Versicherung یعنې بیمه. په آلمان کې روغتیايي بیمه (die Krankenversicherung) د ټولو لپاره اړینه ده. ووایه: Ich bin versichert. مرکبه کلمه د وروستۍ کلمې جنس اخلي: das Auto + die Versicherung = die Autoversicherung.",
   [("🛡️", "die Versicherung", "بیمه", "بیمه"), ("🏥", "die Krankenversicherung", "بیمهٔ صحی", "روغتیايي بیمه"),
    ("📇", "versichert", "بیمه‌شده", "بیمه شوی"), ("🚗", "die Autoversicherung", "بیمهٔ موتر", "د موټر بیمه")],
   [("Sind Sie versichert?", "بیمه هستید؟", "بیمه یاست؟"),
    ("Die Versicherung kostet 20 Euro im Monat.", "بیمه ماهانه ۲۰ یورو است.", "بیمه په میاشت کې ۲۰ یورو کېږي."),
    ("In Deutschland braucht jeder eine Krankenversicherung.", "در آلمان هر کس به بیمهٔ صحی ضرورت دارد.", "په آلمان کې هر څوک روغتیايي بیمې ته اړتیا لري.")]),

  # ================================================================== A2 · de-a2-08 consulate, emergency, bank
  ("de-konsulat", "قونسلگری و ویزه", "قونسلګري او ویزه",
   "das Visum یعنی ویزه و جمع آن die Visa است. beantragen (درخواست دادن) پیشوند be- دارد، پس در Perfekt ge- نمی‌گیرد: Ich habe ein Visum beantragt. das Konsulat و die Botschaft (سفارت) ویزه می‌دهند.",
   "das Visum یعنې ویزه او جمع یې die Visa ده. beantragen (غوښتنه کول) be- مختاړی لري، نو په Perfekt کې ge- نه اخلي: Ich habe ein Visum beantragt. das Konsulat او die Botschaft (سفارت) ویزه ورکوي.",
   [("🏢", "das Konsulat", "قونسلگری", "قونسلګري"), ("🛂", "das Visum", "ویزه", "ویزه"),
    ("📘", "der Reisepass", "پاسپورت", "پاسپورت"), ("🗃️", "beantragen", "درخواست دادن", "غوښتنه کول")],
   [("Ich möchte ein Visum beantragen.", "می‌خواهم برای ویزه درخواست بدهم.", "غواړم د ویزې غوښتنه وکړم."),
    ("Mein Reisepass ist noch ein Jahr gültig.", "پاسپورتم یک سال دیگر اعتبار دارد.", "زما پاسپورت لا یو کال اعتبار لري."),
    ("Haben Sie alle Dokumente dabei?", "همهٔ اسناد را با خود دارید؟", "ټول اسناد درسره دي؟")]),

  ("de-notfall", "حادثه و ۱۱۲", "پېښه او ۱۱۲",
   "در آلمان شمارهٔ عاجل ۱۱۲ است (امبولانس و اطفائیه) و پولیس ۱۱۰. passieren در Perfekt با sein می‌آید: Was ist passiert? اول بگو کجا هستی و چه شده است.",
   "په آلمان کې د بیړني حالت شمېره ۱۱۲ ده (امبولانس او اور وژونکي) او پولیس ۱۱۰. passieren په Perfekt کې له sein سره راځي: Was ist passiert? لومړی ووایه چې چېرې یې او څه شوي دي.",
   [("💥", "der Unfall", "حادثه", "پېښه"), ("🚑", "der Krankenwagen", "امبولانس", "امبولانس"),
    ("🆘", "Hilfe!", "کمک!", "مرسته!"), ("🩹", "verletzt", "زخمی", "ټپي")],
   [("Rufen Sie bitte einen Krankenwagen!", "لطفاً امبولانس را خبر کنید!", "مهرباني وکړئ امبولانس راوغواړئ!"),
    ("Ein Mann ist verletzt.", "یک مرد زخمی است.", "یو سړی ټپي دی."),
    ("Was ist passiert?", "چه شده است؟", "څه شوي دي؟")]),

  ("de-konto", "در بانک: باز کردن حساب", "په بانک کې: حساب پرانیستل",
   "das Konto یعنی حساب بانکی. ein Konto eröffnen = حساب باز کردن (Akkusativ: ein Konto، einen Termin). abheben جدا می‌شود: Ich hebe Geld ab. برای فرستادن پول به حساب کسی: überweisen.",
   "das Konto یعنې بانکي حساب. ein Konto eröffnen = حساب پرانیستل (Akkusativ: ein Konto، einen Termin). abheben جلا کېږي: Ich hebe Geld ab. د چا حساب ته د پیسو لېږلو لپاره: überweisen.",
   [("🏦", "das Konto", "حساب بانکی", "بانکي حساب"), ("🆕", "eröffnen", "باز کردن (حساب)", "پرانیستل (حساب)"),
    ("🏧", "der Geldautomat", "ماشین پول (ATM)", "د پیسو ماشین (ATM)"), ("💸", "überweisen", "انتقال دادن پول", "پیسې لېږدول")],
   [("Ich möchte ein Konto eröffnen.", "می‌خواهم یک حساب باز کنم.", "غواړم یو حساب پرانیزم."),
    ("Wo ist der nächste Geldautomat?", "نزدیک‌ترین ماشین پول کجاست؟", "تر ټولو نږدې د پیسو ماشین چېرې دی؟"),
    ("Ich überweise die Miete jeden Monat.", "کرایه را هر ماه انتقال می‌دهم.", "کرایه هره میاشت لېږدوم.")]),

  # ================================================================== B1 · de-b1-05 offices
  ("de-b1-auslaenderbehoerde", "ادارهٔ امور خارجیان", "د بهرنیانو اداره",
   "در die Ausländerbehörde اجازهٔ اقامت (der Aufenthaltstitel) را تمدید می‌کنی. با lassen می‌گویی که کار را کسی دیگر برایت انجام می‌دهد؛ lassen دوم است و مصدر به آخر می‌رود: Ich lasse meinen Aufenthaltstitel verlängern.",
   "په die Ausländerbehörde کې د اوسېدو اجازه (der Aufenthaltstitel) غځوې. له lassen سره وایې چې کار بل څوک درته کوي؛ lassen دویم ځای کې دی او مصدر پای ته ځي: Ich lasse meinen Aufenthaltstitel verlängern.",
   [("🏛️", "die Ausländerbehörde", "ادارهٔ امور خارجیان", "د بهرنیانو اداره"), ("🪪", "der Aufenthaltstitel", "اجازهٔ اقامت", "د اوسېدو اجازه"),
    ("⏳", "verlängern", "تمدید کردن", "غځول"), ("📑", "die Unterlagen", "اسناد و مدارک", "اسناد او مدارک")],
   [("Mein Aufenthaltstitel läuft im Mai ab.", "اجازهٔ اقامتم در ماه می تمام می‌شود.", "زما د اوسېدو اجازه د می په میاشت کې پای ته رسي."),
    ("Ich möchte meinen Aufenthaltstitel verlängern lassen.", "می‌خواهم اجازهٔ اقامتم را تمدید کنم.", "غواړم د اوسېدو اجازه مې وغځول شي."),
    ("Welche Unterlagen muss ich mitbringen?", "کدام اسناد را باید با خود بیاورم؟", "کوم اسناد باید له ځان سره راوړم؟")]),

  ("de-b1-anmeldung", "ثبت آدرس در Bürgeramt", "په Bürgeramt کې د پتې ثبت",
   "بعد از کوچ کردن باید در ظرف دو هفته آدرست را در das Bürgeramt ثبت کنی. sich anmelden هم انعکاسی است و هم جدا می‌شود: Ich melde mich an. بعد از ثبت، die Meldebescheinigung می‌گیری.",
   "له کډې وروسته باید د دوو اونیو په ترڅ کې خپله پته په das Bürgeramt کې ثبت کړې. sich anmelden انعکاسي هم دی او جلا کېږي هم: Ich melde mich an. له ثبت وروسته die Meldebescheinigung اخلې.",
   [("🏢", "das Bürgeramt", "ادارهٔ خدمات شهری", "د ښار د خدمتونو اداره"), ("📍", "sich anmelden", "ثبت آدرس کردن", "پته ثبتول"),
    ("🧾", "die Meldebescheinigung", "تصدیق‌نامهٔ ثبت آدرس", "د پتې د ثبت تصدیق"), ("🗓️", "innerhalb von zwei Wochen", "در ظرف دو هفته", "د دوو اونیو په ترڅ کې")],
   [("Ich muss mich beim Bürgeramt anmelden.", "باید آدرسم را در ادارهٔ خدمات شهری ثبت کنم.", "باید خپله پته د ښار د خدمتونو په اداره کې ثبت کړم."),
    ("Ich habe online einen Termin gebucht.", "آنلاین وقت گرفته‌ام.", "ما آنلاین وخت نیولی دی."),
    ("Nach der Anmeldung bekommen Sie eine Meldebescheinigung.", "بعد از ثبت، یک تصدیق‌نامه می‌گیرید.", "له ثبت وروسته یو تصدیق ترلاسه کوئ.")]),

  ("de-b1-jobcenter", "جاب‌سنتر و کاریابی", "جاب سنټر او د کار لټون",
   "das Jobcenter به بیکاران پول و مشوره می‌دهد. درخواست دادن: einen Antrag stellen (Perfekt: gestellt). جواب کتبی اداره der Bescheid است. در نامه‌های رسمی Sie و Ihr با حرف بزرگ نوشته می‌شوند.",
   "das Jobcenter بې کارو خلکو ته پیسې او مشوره ورکوي. غوښتنلیک ورکول: einen Antrag stellen (Perfekt: gestellt). د ادارې لیکلی ځواب der Bescheid دی. په رسمي لیکونو کې Sie او Ihr په لوی توري لیکل کېږي.",
   [("💼", "das Jobcenter", "جاب‌سنتر (ادارهٔ کمک کاری)", "جاب سنټر (د کار مرستې اداره)"), ("🙁", "arbeitslos", "بیکار", "بې کاره"),
    ("📝", "einen Antrag stellen", "درخواست دادن", "غوښتنلیک ورکول"), ("📬", "der Bescheid", "جواب کتبی اداره", "د ادارې لیکلی ځواب")],
   [("Ich bin seit drei Monaten arbeitslos.", "سه ماه است که بیکار هستم.", "درې میاشتې کېږي چې بې کاره یم."),
    ("Ich habe beim Jobcenter einen Antrag gestellt.", "در جاب‌سنتر درخواست داده‌ام.", "ما جاب سنټر ته غوښتنلیک ورکړی دی."),
    ("Mein Berater hilft mir bei der Stellensuche.", "مشاورم در پیدا کردن کار کمکم می‌کند.", "زما سلاکار د کار په لټون کې راسره مرسته کوي.")]),

  # ================================================================== B1 · de-b1-06 housing
  ("de-b1-wohnungssuche", "جستجوی خانه", "د کور لټون",
   "خانه را با جملهٔ موصولی (Relativsatz) توصیف کن: Ich suche eine Wohnung, die einen Balkon hat. ضمیر der/die/das با جنس اسم یکی است و فعل به آخر می‌رود. Kaltmiete = کرایه بدون مصارف، Warmmiete = کرایه با گرمی و آب.",
   "کور له موصولي جملې (Relativsatz) سره بیان کړه: Ich suche eine Wohnung, die einen Balkon hat. der/die/das ضمیر د نوم له جنس سره یو دی او فعل پای ته ځي. Kaltmiete = بې لګښتونو کرایه، Warmmiete = له تودوخې او اوبو سره کرایه.",
   [("🔎", "die Wohnungssuche", "جستجوی خانه", "د کور لټون"), ("📰", "die Anzeige", "اعلان", "اعلان"),
    ("👀", "die Besichtigung", "دیدن خانه", "د کور لیدنه"), ("🔥", "die Nebenkosten", "مصارف اضافی (آب، برق، گرمی)", "اضافي لګښتونه (اوبه، برېښنا، تودوخه)")],
   [("Ich suche eine Wohnung, die nicht so teuer ist.", "دنبال آپارتمانی هستم که خیلی قیمت نباشد.", "داسې اپارتمان لټوم چې ډېر ګران نه وي."),
    ("Wann kann ich die Wohnung besichtigen?", "کی می‌توانم آپارتمان را ببینم؟", "کله کولای شم اپارتمان وګورم؟"),
    ("Sind die Nebenkosten in der Miete enthalten?", "آیا مصارف اضافی در کرایه شامل است؟", "ایا اضافي لګښتونه په کرایه کې شامل دي؟")]),

  ("de-b1-mietvertrag", "قرارداد کرایه", "د کرایې تړون",
   "قبل از امضا der Mietvertrag را دقیق بخوان. die Kaution (پول ضمانت) معمولاً تا سه ماه کرایه است. برای ختم قرارداد: kündigen + Akkusativ: Ich kündige die Wohnung. die Kündigungsfrist برای کرایه‌نشین معمولاً سه ماه است.",
   "له لاسلیک مخکې der Mietvertrag په دقت ولوله. die Kaution (د تضمین پیسې) معمولاً تر درېیو میاشتو کرایې پورې وي. د تړون د پای لپاره: kündigen + Akkusativ: Ich kündige die Wohnung. die Kündigungsfrist د کرایه ناست لپاره معمولاً درې میاشتې ده.",
   [("📜", "der Mietvertrag", "قرارداد کرایه", "د کرایې تړون"), ("💰", "die Kaution", "پول ضمانت", "د تضمین پیسې"),
    ("✂️", "kündigen", "فسخ کردن (قرارداد)", "فسخ کول (تړون)"), ("📆", "die Kündigungsfrist", "مهلت فسخ", "د فسخ موده")],
   [("Die Kaution beträgt zwei Monatsmieten.", "پول ضمانت به اندازهٔ دو ماه کرایه است.", "د تضمین پیسې د دوو میاشتو کرایه ده."),
    ("Bitte lesen Sie den Mietvertrag genau.", "لطفاً قرارداد کرایه را دقیق بخوانید.", "مهرباني وکړئ د کرایې تړون په دقت ولولئ."),
    ("Ich habe die Wohnung zum Ende März gekündigt.", "قرارداد آپارتمان را برای آخر ماه مارچ فسخ کرده‌ام.", "ما د اپارتمان تړون د مارچ تر پایه فسخ کړی دی.")]),

  ("de-b1-hausordnung", "همسایه و مقررات ساختمان", "ګاونډیان او د ودانۍ مقررات",
   "die Hausordnung مقررات ساختمان است، مثلاً وقت آرامی (die Ruhezeit) از ساعت ۲۲ تا ۶. قانون را با man و dürfen یا müssen بگو: Man darf nach 22 Uhr keine laute Musik hören. Man muss den Müll trennen.",
   "die Hausordnung د ودانۍ مقررات دي، لکه د آرامۍ وخت (die Ruhezeit) له ۲۲ بجو تر ۶ بجو. قانون له man او dürfen یا müssen سره ووایه: Man darf nach 22 Uhr keine laute Musik hören. Man muss den Müll trennen.",
   [("📋", "die Hausordnung", "مقررات ساختمان", "د ودانۍ مقررات"), ("🤫", "die Ruhezeit", "وقت آرامی", "د آرامۍ وخت"),
    ("♻️", "den Müll trennen", "جدا کردن خاکروبه", "کثافات جلا کول"), ("🏘️", "der Nachbar", "همسایه", "ګاونډی")],
   [("Nach 22 Uhr ist Ruhezeit.", "بعد از ساعت ۲۲ وقت آرامی است.", "له ۲۲ بجو وروسته د آرامۍ وخت دی."),
    ("Man muss den Müll trennen.", "باید خاکروبه را جدا کرد.", "باید کثافات جلا شي."),
    ("Entschuldigung, Ihre Musik ist leider zu laut.", "ببخشید، متأسفانه موسیقی شما خیلی بلند است.", "بښنه غواړم، بدبختانه ستاسو موسیقي ډېره لوړه ده.")]),

  # ================================================================== B1 · de-b1-07 integration & everyday life
  ("de-b1-integrationskurs", "کورس ادغام و تست «زندگی در آلمان»", "د ادغام کورس او د «په آلمان کې ژوند» ازموینه",
   "der Integrationskurs یک بخش زبان و یک der Orientierungskurs دارد که با تست «Leben in Deutschland» تمام می‌شود. کلمه‌های مهم تست: die Demokratie، das Grundgesetz، die Wahl، die Gleichberechtigung. اسم‌هایی که با -ung تمام می‌شوند همیشه die هستند.",
   "der Integrationskurs د ژبې برخه او یو der Orientierungskurs لري چې د «Leben in Deutschland» په ازموینه پای ته رسي. د ازموینې مهمې کلمې: die Demokratie، das Grundgesetz، die Wahl، die Gleichberechtigung. هغه نومونه چې په -ung پای ته رسي تل die دي.",
   [("🗳️", "die Wahl", "انتخابات", "ټاکنې"), ("📕", "das Grundgesetz", "قانون اساسی آلمان", "د آلمان اساسي قانون"),
    ("⚖️", "die Gleichberechtigung", "برابری حقوق", "د حقونو برابري"), ("🏛️", "die Demokratie", "دموکراسی", "ولسواکي")],
   [("Ich besuche einen Integrationskurs in Hamburg.", "در هامبورگ در کورس ادغام شرکت می‌کنم.", "په هامبورګ کې د ادغام کورس ته ځم."),
    ("Männer und Frauen sind gleichberechtigt.", "مردان و زنان حقوق برابر دارند.", "نارینه او ښځینه برابر حقونه لري."),
    ("In Deutschland gilt das Grundgesetz für alle.", "در آلمان قانون اساسی برای همه اعتبار دارد.", "په آلمان کې اساسي قانون پر ټولو تطبیقېږي.")]),

  ("de-b1-arzt-kasse", "داکتر و بیمهٔ صحی", "ډاکټر او روغتیايي بیمه",
   "اول نزد der Hausarzt برو و die Versichertenkarte را نشان بده. برای داکتر متخصص die Überweisung می‌گیری (این کلمه در بانک یعنی انتقال پول) و برای دوا das Rezept. وقتی مریض هستی، داکتر تو را krankschreiben می‌کند: Der Arzt hat mich krankgeschrieben.",
   "لومړی der Hausarzt ته ورشه او die Versichertenkarte وښایه. د متخصص ډاکټر لپاره die Überweisung اخلې (دا کلمه په بانک کې د پیسو لېږد ته وایي) او د درملو لپاره das Rezept. کله چې ناروغ یې، ډاکټر درته krankschreiben کوي: Der Arzt hat mich krankgeschrieben.",
   [("👨‍⚕️", "der Hausarzt", "داکتر خانوادگی", "د کورنۍ ډاکټر"), ("💳", "die Versichertenkarte", "کارت بیمهٔ صحی", "د روغتیايي بیمې کارت"),
    ("📨", "die Überweisung", "معرفی‌نامه به داکتر متخصص", "متخصص ډاکټر ته معرفي لیک"), ("💊", "das Rezept", "نسخه", "نسخه")],
   [("Ich hätte gern einen Termin beim Hausarzt.", "یک وقت نزد داکتر خانوادگی می‌خواستم.", "د کورنۍ ډاکټر سره یو وخت غواړم."),
    ("Haben Sie Ihre Versichertenkarte dabei?", "کارت بیمهٔ تان را با خود دارید؟", "د بیمې کارت مو درسره دی؟"),
    ("Der Arzt hat mich drei Tage krankgeschrieben.", "داکتر برایم سه روز رخصتی مریضی داد.", "ډاکټر راته درې ورځې د ناروغۍ رخصتي راکړه.")]),

  ("de-b1-kita-schule", "کودکستان و مکتب برای کودکان", "د ماشومانو لپاره وړکتون او ښوونځی",
   "die Kita برای کودکان زیر شش سال است؛ برای der Kita-Platz زود درخواست بده. در آلمان مکتب رفتن اجباری است (die Schulpflicht). هدف را با damit بگو و فعل را به آخر ببر: Ich gehe zum Elternabend, damit ich die Lehrerin kennenlerne.",
   "die Kita د شپږو کلونو څخه د کم عمر ماشومانو لپاره ده؛ د der Kita-Platz لپاره ژر غوښتنه وکړه. په آلمان کې ښوونځي ته تګ اجباري دی (die Schulpflicht). موخه له damit سره ووایه او فعل پای ته یوسه: Ich gehe zum Elternabend, damit ich die Lehrerin kennenlerne.",
   [("🧒", "die Kita", "کودکستان (کیتا)", "وړکتون (کیتا)"), ("🪑", "der Kita-Platz", "جای در کودکستان", "په وړکتون کې ځای"),
    ("🏫", "die Schulpflicht", "اجباری بودن مکتب", "د ښوونځي اجباري توب"), ("👨‍👩‍👧", "der Elternabend", "جلسهٔ والدین", "د والدینو غونډه")],
   [("Wir suchen einen Kita-Platz für unseren Sohn.", "برای پسر ما دنبال جای در کودکستان هستیم.", "زموږ د زوی لپاره په وړکتون کې ځای لټوو."),
    ("In Deutschland gibt es eine Schulpflicht.", "در آلمان مکتب رفتن اجباری است.", "په آلمان کې ښوونځی اجباري دی."),
    ("Ich gehe zum Elternabend, damit ich die Lehrerin kennenlerne.", "به جلسهٔ والدین می‌روم تا با معلم آشنا شوم.", "د والدینو غونډې ته ځم چې له ښوونکې سره اشنا شم.")]),
]


def _s(text, fa, ps, wrong):
    return {"text": text, "meaning": {"fa": fa, "ps": ps}, "wrong": wrong}


def _q(prompt, options, answer):
    return {"prompt": prompt, "options": options, "answer": answer}


MORE = {
  "de-a2-07": {
    "sentences": [
      _s("Mein Sohn geht in den Kindergarten.", "پسرم به کودکستان می‌رود.", "زوی مې وړکتون ته ځي.",
         ["Mein Sohn geht in dem Kindergarten.", "Mein Sohn gehen in den Kindergarten."]),
      _s("Hast du die Prüfung bestanden?", "در امتحان کامیاب شدی؟", "په ازموینه کې بریالی شوې؟",
         ["Hast du die Prüfung bestehen?", "Bist du die Prüfung bestanden?"]),
      _s("Wir brauchen eine Krankenversicherung.", "ما به بیمهٔ صحی ضرورت داریم.", "موږ روغتیايي بیمې ته اړتیا لرو.",
         ["Wir brauchen einen Krankenversicherung.", "Wir braucht eine Krankenversicherung."]),
    ],
    "reading": {
      "passage": [
        "Aida studiert in Berlin Informatik.",
        "Am Morgen bringt sie ihren Sohn in den Kindergarten.",
        "Am Nachmittag holt ihr Mann ihn ab.",
        "Nächste Woche hat Aida eine wichtige Prüfung.",
        "Am Abend passt eine Babysitterin auf den Jungen auf, und Aida lernt.",
        "Als Studentin ist Aida auch krankenversichert.",
      ],
      "questions": [
        _q("Was studiert Aida?", ["Medizin", "Informatik", "Deutsch"], 1),
        _q("Wer holt den Sohn ab?", ["Aida", "Die Babysitterin", "Ihr Mann"], 2),
        _q("Wann hat Aida eine Prüfung?", ["Morgen", "Nächste Woche", "Im Mai"], 1),
      ],
    },
  },
  "de-a2-08": {
    "sentences": [
      _s("Ich möchte ein Visum für Deutschland beantragen.", "می‌خواهم برای ویزهٔ آلمان درخواست بدهم.", "غواړم د آلمان د ویزې غوښتنه وکړم.",
         ["Ich möchte ein Visum für Deutschland beantragt.", "Ich möchte einen Visum für Deutschland beantragen."]),
      _s("Rufen Sie bitte sofort einen Krankenwagen!", "لطفاً فوراً امبولانس را خبر کنید!", "مهرباني وکړئ سمدستي امبولانس راوغواړئ!",
         ["Ruft Sie bitte sofort einen Krankenwagen!", "Rufen Sie bitte sofort ein Krankenwagen!"]),
      _s("Ich habe bei der Bank ein Konto eröffnet.", "در بانک یک حساب باز کرده‌ام.", "ما په بانک کې یو حساب پرانیستی دی.",
         ["Ich bin bei der Bank ein Konto eröffnet.", "Ich habe bei die Bank ein Konto eröffnet."]),
    ],
    "reading": {
      "passage": [
        "Farid wohnt seit zwei Monaten in Hamburg.",
        "Heute geht er zur Bank und eröffnet ein Konto.",
        "Auf dem Rückweg sieht er einen Unfall mit einem Fahrrad.",
        "Eine Frau ist verletzt.",
        "Farid ruft sofort die 112 an.",
        "Nach fünf Minuten kommt der Krankenwagen.",
      ],
      "questions": [
        _q("Warum geht Farid zur Bank?", ["Er möchte ein Konto eröffnen.", "Er möchte ein Visum beantragen.", "Er arbeitet dort."], 0),
        _q("Welche Nummer ruft Farid an?", ["110", "112", "911"], 1),
        _q("Wann kommt der Krankenwagen?", ["Nach fünf Minuten", "Nach einer Stunde", "Am nächsten Tag"], 0),
      ],
    },
  },
  "de-b1-05": {
    "sentences": [
      _s("Ich muss meinen Aufenthaltstitel verlängern lassen.", "باید اجازهٔ اقامتم را تمدید کنم.", "باید د اوسېدو اجازه مې وغځول شي.",
         ["Ich muss meinen Aufenthaltstitel verlängert lassen.", "Ich muss mein Aufenthaltstitel verlängern lassen."]),
      _s("Nach dem Umzug muss man sich innerhalb von zwei Wochen anmelden.", "بعد از کوچ کردن باید در ظرف دو هفته آدرس را ثبت کرد.", "له کډې وروسته باید د دوو اونیو په ترڅ کې پته ثبت شي.",
         ["Nach dem Umzug muss man sich innerhalb von zwei Wochen anmeldet.", "Nach dem Umzug muss man mich innerhalb von zwei Wochen anmelden."]),
      _s("Ich habe beim Jobcenter einen Antrag gestellt.", "در جاب‌سنتر درخواست داده‌ام.", "ما جاب سنټر ته غوښتنلیک ورکړی دی.",
         ["Ich bin beim Jobcenter einen Antrag gestellt.", "Ich habe beim Jobcenter einen Antrag gestellen."]),
    ],
    "reading": {
      "passage": [
        "Zahra ist mit ihrer Familie von Berlin nach Hamburg umgezogen.",
        "Zuerst hat sie online einen Termin beim Bürgeramt gebucht.",
        "Dort hat sie sich angemeldet und eine Meldebescheinigung bekommen.",
        "Danach musste sie zur Ausländerbehörde, weil ihr Aufenthaltstitel bald abläuft.",
        "Die Sachbearbeiterin wollte ihren Pass, die Meldebescheinigung und den Mietvertrag sehen.",
        "Jetzt wartet Zahra auf einen Bescheid.",
      ],
      "questions": [
        _q("Wo hat sich Zahra angemeldet?", ["Beim Jobcenter", "Beim Bürgeramt", "Bei der Bank"], 1),
        _q("Warum musste sie zur Ausländerbehörde?", ["Ihr Aufenthaltstitel läuft bald ab.", "Sie sucht Arbeit.", "Sie hat ihren Pass verloren."], 0),
        _q("Worauf wartet Zahra jetzt?", ["Auf eine Wohnung", "Auf einen Bescheid", "Auf einen Termin beim Arzt"], 1),
      ],
    },
  },
  "de-b1-06": {
    "sentences": [
      _s("Ich suche eine Wohnung, die einen Balkon hat.", "دنبال آپارتمانی هستم که بالکن داشته باشد.", "داسې اپارتمان لټوم چې بالکون ولري.",
         ["Ich suche eine Wohnung, der einen Balkon hat.", "Ich suche eine Wohnung, die einen Balkon haben."]),
      _s("Die Kaution bekommen Sie beim Auszug zurück.", "پول ضمانت را وقت ترک خانه پس می‌گیرید.", "د تضمین پیسې د کور پرېښودو پر مهال بېرته اخلئ.",
         ["Die Kaution bekommt Sie beim Auszug zurück.", "Die Kaution bekommen Sie bei Auszug zurück."]),
      _s("Nach 22 Uhr darf man keine laute Musik hören.", "بعد از ساعت ۲۲ نباید موسیقی بلند شنید.", "له ۲۲ بجو وروسته لوړه موسیقي اورېدل منع دي.",
         ["Nach 22 Uhr darf man keinen laute Musik hören.", "Nach 22 Uhr darf man keine laute Musik hört."]),
    ],
    "reading": {
      "passage": [
        "Saad sucht seit Wochen eine Wohnung in Berlin.",
        "In einer Anzeige findet er eine Zwei-Zimmer-Wohnung für 750 Euro warm.",
        "Bei der Besichtigung gefällt ihm die helle Küche.",
        "Er unterschreibt den Mietvertrag und zahlt eine Kaution von 1.200 Euro.",
        "Am ersten Abend klingelt eine Nachbarin und bringt Kuchen.",
        "Sie erklärt ihm die Hausordnung: Der Müll wird getrennt, und ab 22 Uhr ist Ruhezeit.",
      ],
      "questions": [
        _q("Wie hoch ist die Warmmiete?", ["750 Euro", "1.200 Euro", "600 Euro"], 0),
        _q("Was gefällt Saad bei der Besichtigung?", ["Der Balkon", "Die helle Küche", "Der Garten"], 1),
        _q("Was bringt die Nachbarin?", ["Blumen", "Kuchen", "Tee"], 1),
      ],
    },
  },
  "de-b1-07": {
    "sentences": [
      _s("Ich besuche einen Integrationskurs, damit ich besser Deutsch spreche.", "در کورس ادغام شرکت می‌کنم تا بهتر آلمانی حرف بزنم.", "د ادغام کورس ته ځم چې ښه الماني خبرې وکړم.",
         ["Ich besuche einen Integrationskurs, damit ich besser Deutsch sprechen.", "Ich besuche ein Integrationskurs, damit ich besser Deutsch spreche."]),
      _s("Der Hausarzt hat mir eine Überweisung zum Facharzt gegeben.", "داکتر خانوادگی به من یک معرفی‌نامه به داکتر متخصص داد.", "د کورنۍ ډاکټر ماته متخصص ډاکټر ته معرفي لیک راکړ.",
         ["Der Hausarzt hat mich eine Überweisung zum Facharzt gegeben.", "Der Hausarzt hat mir eine Überweisung zum Facharzt gegebt."]),
      _s("Unsere Tochter hat endlich einen Kita-Platz bekommen.", "دختر ما بالاخره در کودکستان جای گرفت.", "زموږ لور په پای کې په وړکتون کې ځای ترلاسه کړ.",
         ["Unsere Tochter hat endlich einen Kita-Platz gekommen.", "Unsere Tochter ist endlich einen Kita-Platz bekommen."]),
    ],
    "reading": {
      "passage": [
        "Gulnaz lebt seit einem Jahr in Hamburg.",
        "Vormittags besucht sie einen Integrationskurs, während ihr Sohn in der Kita ist.",
        "Im Orientierungskurs lernt sie viel über Demokratie, Wahlen und das Grundgesetz.",
        "Letzte Woche hat sie den Test „Leben in Deutschland“ bestanden.",
        "Ihre Tochter geht in die zweite Klasse, und heute Abend ist Elternabend.",
        "Vorher hat Gulnaz noch einen Termin beim Hausarzt, denn sie braucht ein Rezept.",
      ],
      "questions": [
        _q("Wo ist ihr Sohn am Vormittag?", ["In der Schule", "In der Kita", "Beim Arzt"], 1),
        _q("Welchen Test hat Gulnaz bestanden?", ["Die Führerscheinprüfung", "Leben in Deutschland", "Eine Mathematikprüfung"], 1),
        _q("Warum geht sie zum Hausarzt?", ["Sie braucht ein Rezept.", "Sie hatte einen Unfall.", "Ihre Tochter ist krank."], 0),
      ],
    },
  },
}

# German B1, B2 and C1 (Dari and Pashto), same shape as the English course (see scripts/de_SPEC.md).
# Curriculum alignment (all wording is our own; no exam texts are copied):
# - B1: Goethe-Zertifikat B1 Wortliste (goethe.de/pro/relaunch/prf/de/Goethe-Zertifikat_B1_Wortliste.pdf) and the
#   B1 theme list (Personalien, Wohnen, Umwelt, Reisen, Arbeit/Beruf, Ausbildung, Freizeit, Persönliche Beziehungen).
#   Exam goals: report experiences and events, describe dreams, hopes and goals, give reasons, plan something together
#   and make suggestions (Sprechen), write personal and formal e-mails and a forum opinion (Schreiben).
#   Concept words in B1 lessons were checked against the B1 Wortliste.
# - B2: Goethe-Zertifikat B2 Prüfungsziele/Testbeschreibung, 4.3 Prüfungsthemen (Wohnen/Umwelt, Sprache und
#   Kommunikation incl. modern technologies, Massenmedien, Klima) and the B2 modules (forum opinion on a social topic,
#   formal message at work, discussing pros and cons).
# - C1: Goethe-Zertifikat C1 Handbuch Prüfungsziele/Testbeschreibung (2024): forum contribution in neutral register,
#   (semi-)formal e-mail, short talk (Vortrag) with questions, discussion of a controversial topic, implicit meaning,
#   academic and professional contexts; themes as in the GER/Profile deutsch catalogue (society, research, media).

SECTIONS = [
  ("de-b1-1", "B1", "B1 · روی پای خودت", "B1 · پر خپلو پښو",
   "تجربه‌ها با Perfekt، نظر و دلیل، کار و ایمیل رسمی، wenn و als، قصه و مجهول.",
   "تجربې په Perfekt، نظر او لامل، کار او رسمي برېښنالیک، wenn او als، کیسه او مجهول.",
   [
    ("de-b1-01", "تجربه‌های زندگی", "د ژوند تجربې", "Perfekt، war و hatte، و seit و vor.", "Perfekt، war او hatte، او seit او vor.", ["de-b1-perfekt", "de-b1-praet-modal", "de-b1-seit-vor"]),
    ("de-b1-02", "نظر، دلیل و پیشنهاد", "نظر، لامل او وړاندیز", "نظر دادن، weil و obwohl و dass، و برنامه‌ریزی مشترک.", "نظر ورکول، weil او obwohl او dass، او ګډ پلان.", ["de-b1-meinung", "de-b1-weil-obwohl", "de-b1-vorschlag"]),
    ("de-b1-03", "کار و هدف", "کار او موخه", "مصاحبهٔ کاری، ایمیل رسمی و هدف‌ها.", "د دندې مرکه، رسمي برېښنالیک او موخې.", ["de-b1-interview", "de-b1-formal-mail", "de-b1-ziele"]),
    ("de-b1-04", "وقتی، قصه و مجهول", "کله چې، کیسه او مجهول", "wenn و als، قصه با Präteritum، و مجهول با werden.", "wenn او als، کیسه په Präteritum، او مجهول په werden.", ["de-b1-wenn-als", "de-b1-erzaehlen", "de-b1-passiv"]),
   ]),
  ("de-b2-1", "B2", "B2 · با اطمینان", "B2 · په ډاډه توګه",
   "حالت خیالی با Konjunktiv II، آرزو و پشیمانی، محیط زیست و فناوری و خبر، پیوندها و نقل قول.",
   "خیالي حالت په Konjunktiv II، هیله او پښېماني، چاپېریال، ټکنالوژي او خبر، نښلوونکي او نقل قول.",
   [
    ("de-b2-01", "اگرهای خیالی", "خیالي که‌ګانې", "wäre و hätte و würde، آرزوها و گذشتهٔ خیالی.", "wäre، hätte او würde، هیلې او خیالي تېر وخت.", ["de-b2-konj2", "de-b2-wuensche", "de-b2-konj2-past"]),
    ("de-b2-02", "جامعه و جهان", "ټولنه او نړۍ", "محیط زیست و اقلیم، فناوری و ارتباطات، و خبر.", "چاپېریال او اقلیم، ټکنالوژي او اړیکې، او خبر.", ["de-b2-umwelt", "de-b2-technik", "de-b2-nachrichten"]),
    ("de-b2-03", "پیوند و نقل", "نښلول او نقل", "trotzdem و deshalb و je ... desto، Konjunktiv I و فعل با حرف اضافه.", "trotzdem، deshalb او je ... desto، Konjunktiv I او فعل له مختاړي سره.", ["de-b2-konnektoren", "de-b2-konj1", "de-b2-verb-praep"]),
   ]),
  ("de-c1-1", "C1", "C1 · روان و انعطاف‌پذیر", "C1 · روانه او طبیعي ژبه",
   "با احتیاط و تأکید و دیپلوماتیک حرف بزن، ساختارهای علمی را به کار ببر و مثل اهل زبان کلمه‌ها را جفت کن.",
   "په احتیاط، ټینګار او ډیپلوماتیک ډول خبرې وکړه، علمي جوړښتونه وکاروه او د مورنۍ ژبې ویونکو په څېر کلمې یو ځای کړه.",
   [
    ("de-c1-01", "نرم، دقیق و مؤدب", "نرم، دقیق او مؤدب", "احتیاط در نظر، تأکید و زبان دیپلوماتیک.", "په نظر کې احتیاط، ټینګار او ډیپلوماتیکه ژبه.", ["de-c1-hedging", "de-c1-emphase", "de-c1-diplomatisch"]),
    ("de-c1-02", "دستور زبان پیشرفته", "پرمختللی ګرامر", "صفت فعلی، سبک اسمی و نقل قول در متن علمی.", "فعلي صفت، نومي سبک او په علمي متن کې نقل قول.", ["de-c1-partizip", "de-c1-nominalstil", "de-c1-redewiedergabe"]),
    ("de-c1-03", "مثل اهل زبان", "د مورنۍ ژبې ویونکو په څېر", "اصطلاح‌ها، اسم+فعل ثابت و هم‌آیی‌ها.", "اصطلاحات، نوم+فعل ثابتې جوړې او همځایي.", ["de-c1-redewendungen", "de-c1-nvv", "de-c1-kollokationen"]),
   ]),
  ("de-c1-2", "C1", "C1 · علمی و حرفه‌ای", "C1 · علمي او مسلکي",
   "متن نظر منظم بنویس، در جلسه و مذاکره شرکت کن، ارائه بده و دربارهٔ جامعه، پژوهش و رسانه بحث کن.",
   "منظم نظریز متن ولیکه، په غونډه او خبرو اترو کې برخه واخله، وړاندې کول وکړه او د ټولنې، څېړنې او رسنیو په اړه بحث وکړه.",
   [
    ("de-c1-04", "نوشتن متن نظر", "د نظر متن لیکل", "ساختار متن فورم، استدلال و نتیجه‌گیری.", "د فورم د متن جوړښت، دلیل راوړل او پایله.", ["de-c1-forum", "de-c1-argumente", "de-c1-fazit"]),
    ("de-c1-05", "آلمانی در کار", "په کار کې الماني", "جلسه، مذاکره و ارائه.", "غونډه، خبرې اترې او وړاندې کول.", ["de-c1-besprechung", "de-c1-verhandeln", "de-c1-praesentieren"]),
    ("de-c1-06", "بحث دربارهٔ جهان", "د نړۍ په اړه بحث", "جامعه و اخلاق، پژوهش و رسانه.", "ټولنه او اخلاق، څېړنه او رسنۍ.", ["de-c1-gesellschaft", "de-c1-forschung", "de-c1-medien"]),
   ]),
]

LESSONS = [
  # ---------------- B1 · de-b1-01: life experiences ----------------
  ("de-b1-perfekt", "Perfekt: با haben یا sein", "Perfekt: له haben یا sein سره",
   "Perfekt = haben یا sein + Partizip II در آخر جمله. فعل‌های حرکت و تغییر حالت (fahren، kommen، umziehen) با sein می‌آیند، بقیه با haben.",
   "Perfekt = haben یا sein + Partizip II د جملې په پای کې. د حرکت او حالت بدلون فعلونه (fahren، kommen، umziehen) له sein سره راځي، نور له haben سره.",
   [("✈️", "Ich bin gereist", "سفر کرده‌ام", "سفر مې کړی دی"), ("📚", "Ich habe gelernt", "یاد گرفته‌ام", "ما زده کړي دي"), ("📦", "umziehen", "کوچ کردن، خانه عوض کردن", "کډه کول"), ("🎓", "die Erfahrung", "تجربه", "تجربه")],
   [("Ich bin nach Berlin gefahren.", "من به برلین رفتم.", "زه برلین ته تللی یم."),
    ("Farid hat in Herat studiert.", "فرید در هرات تحصیل کرده است.", "فرید په هرات کې زده کړې کړې دي."),
    ("Wir sind letztes Jahr umgezogen.", "ما سال گذشته کوچ کردیم.", "موږ تېر کال کډه وکړه.")]),

  ("de-b1-praet-modal", "war، hatte و فعل‌های وجهی در گذشته", "war، hatte او وجهي فعلونه په تېر وخت کې",
   "برای sein، haben و Modalverben در گفتار هم معمولاً Präteritum می‌گویند، نه Perfekt: war، hatte، konnte، musste، wollte.",
   "د sein، haben او Modalverben لپاره په خبرو کې هم معمولاً Präteritum وايي، نه Perfekt: war، hatte، konnte، musste، wollte.",
   [("🕰️", "war", "بود", "و"), ("🎒", "hatte", "داشت", "درلود"), ("💪", "konnte", "توانست", "وکړای شو"), ("⚠️", "musste", "مجبور بود", "مجبور و")],
   [("Als Kind war ich oft krank.", "در کودکی اغلب مریض بودم.", "په ماشومتوب کې زه ډېر ځله ناروغ وم."),
    ("Zahra konnte gestern nicht kommen.", "زهرا دیروز نتوانست بیاید.", "زهرا پرون رانه شوای تلای."),
    ("Wir mussten lange auf den Arzt warten.", "مجبور شدیم مدت زیادی منتظر داکتر بمانیم.", "موږ مجبور وو چې د ډاکټر ډېر انتظار وباسو.")]),

  ("de-b1-seit-vor", "seit و vor", "seit او vor",
   "seit = از ... تا حالا، و فعل در زمان حال می‌آید. vor = ... پیش، با زمان گذشته. هر دو با Dativ: seit einem Jahr، vor zwei Wochen.",
   "seit = له ... راهیسې، او فعل په اوسني وخت کې راځي. vor = ... مخکې، له تېر وخت سره. دواړه له Dativ سره: seit einem Jahr، vor zwei Wochen.",
   [("⏳", "seit", "از ... به این سو", "له ... راهیسې"), ("⏮️", "vor", "... پیش", "... مخکې"), ("📅", "seit einem Jahr", "از یک سال به این طرف", "له یو کال راهیسې"), ("🔙", "vor zwei Wochen", "دو هفته پیش", "دوه اونۍ مخکې")],
   [("Ich lerne seit drei Monaten Deutsch.", "سه ماه است که آلمانی یاد می‌گیرم.", "درې میاشتې کېږي چې الماني زده کوم."),
    ("Saad ist vor einer Woche angekommen.", "سعد یک هفته پیش رسید.", "سعد یوه اونۍ مخکې راورسېد."),
    ("Seit 2020 wohnt Gulnaz in Hamburg.", "گلناز از ۲۰۲۰ در هامبورگ زندگی می‌کند.", "ګلناز له ۲۰۲۰ راهیسې په هامبورګ کې اوسېږي.")]),

  # ---------------- B1 · de-b1-02: opinion, reasons, suggestions ----------------
  ("de-b1-meinung", "نظر دادن", "نظر ورکول",
   "برای نظر: Ich finde ... / Ich glaube ... / Meiner Meinung nach ... . بعد از Meiner Meinung nach فعل فوراً می‌آید، چون فعل همیشه جای دوم است.",
   "د نظر لپاره: Ich finde ... / Ich glaube ... / Meiner Meinung nach ... . له Meiner Meinung nach وروسته فعل سمدستي راځي، ځکه فعل تل دویم ځای کې وي.",
   [("💭", "Meiner Meinung nach", "به نظر من", "زما په نظر"), ("👍", "Ich bin dafür", "من موافقش هستم", "زه یې پلوی یم"), ("👎", "Ich bin dagegen", "من مخالفش هستم", "زه ورسره مخالف یم"), ("🤔", "Ich glaube", "فکر می‌کنم", "زه فکر کوم")],
   [("Meiner Meinung nach ist das zu teuer.", "به نظر من این خیلی گران است.", "زما په نظر دا ډېر ګران دی."),
    ("Ich bin dagegen, dass Kinder ein Handy haben.", "من مخالفم که کودکان موبایل داشته باشند.", "زه مخالف یم چې ماشومان ګرځنده ټیلیفون ولري."),
    ("Ich glaube, du hast recht.", "فکر می‌کنم حق با توست.", "زه فکر کوم چې ته سم وایې.")]),

  ("de-b1-weil-obwohl", "weil، obwohl و dass: فعل در آخر", "weil، obwohl او dass: فعل په پای کې",
   "در جملهٔ فرعی (Nebensatz) بعد از weil، obwohl و dass فعل صرف‌شده به آخر جمله می‌رود: ..., weil ich müde bin. اما بعد از denn فعل جای دوم می‌ماند.",
   "په فرعي جمله (Nebensatz) کې له weil، obwohl او dass وروسته صرف شوی فعل د جملې پای ته ځي: ..., weil ich müde bin. خو له denn وروسته فعل په دویم ځای کې پاتې کېږي.",
   [("❓", "weil", "چون، زیرا", "ځکه چې"), ("🔀", "obwohl", "با وجودی که", "سره له دې چې"), ("🔗", "dass", "که (حرف ربط)", "چې"), ("🧩", "denn", "زیرا (فعل جای دوم)", "ځکه (فعل په دویم ځای)")],
   [("Ich bleibe zu Hause, weil ich krank bin.", "در خانه می‌مانم، چون مریض هستم.", "په کور کې پاتې کېږم، ځکه چې ناروغ یم."),
    ("Obwohl es regnet, gehen wir spazieren.", "با وجودی که باران می‌بارد، قدم می‌زنیم.", "سره له دې چې باران وري، موږ ګرځو."),
    ("Ich weiß, dass er morgen kommt.", "می‌دانم که او فردا می‌آید.", "زه پوهېږم چې هغه سبا راځي.")]),

  ("de-b1-vorschlag", "پیشنهاد و برنامه‌ریزی با هم", "وړاندیز او ګډ پلان",
   "برای پیشنهاد: Wollen wir ...? / Wie wäre es mit ...? / Lass uns ... ؛ برای جواب: Gute Idee! یا Das passt mir leider nicht.",
   "د وړاندیز لپاره: Wollen wir ...? / Wie wäre es mit ...? / Lass uns ... ؛ د ځواب لپاره: Gute Idee! یا Das passt mir leider nicht.",
   [("💡", "der Vorschlag", "پیشنهاد", "وړاندیز"), ("🤝", "Wie wäre es mit ...?", "نظرت دربارهٔ ... چیست؟", "د ... په اړه څه وایې؟"), ("👌", "Gute Idee!", "فکر خوبی است!", "ښه مفکوره ده!"), ("📆", "Das passt mir nicht.", "برایم مناسب نیست.", "ماته مناسب نه ده.")],
   [("Wollen wir am Samstag zusammen kochen?", "شنبه با هم آشپزی کنیم؟", "په شنبه یو ځای پخلی وکړو؟"),
    ("Wie wäre es mit einem Picknick in Paghman?", "نظرت دربارهٔ یک میله در پغمان چیست؟", "په پغمان کې د یوې مېلې په اړه څه وایې؟"),
    ("Lass uns lieber am Sonntag gehen.", "بیا بهتر است یکشنبه برویم.", "راځه چې غوره ده په یکشنبه ولاړ شو.")]),

  # ---------------- B1 · de-b1-03: work ----------------
  ("de-b1-interview", "مصاحبهٔ کاری", "د دندې مرکه",
   "در مصاحبه همیشه Sie می‌گویی و فعل Sie مثل جمع صرف می‌شود. اسم‌ها با حرف بزرگ و جنس‌شان: die Bewerbung، der Lebenslauf، das Vorstellungsgespräch.",
   "په مرکه کې تل Sie وایې او د Sie فعل د جمعې په څېر صرفېږي. نومونه په لوی توري او له جنس سره: die Bewerbung، der Lebenslauf، das Vorstellungsgespräch.",
   [("📄", "die Bewerbung", "درخواست کار", "د دندې غوښتنلیک"), ("🗂️", "der Lebenslauf", "سوانح، رزومه", "ژوندلیک"), ("🗣️", "das Vorstellungsgespräch", "مصاحبهٔ کاری", "د دندې مرکه"), ("💶", "das Gehalt", "معاش", "معاش")],
   [("Warum möchten Sie bei uns arbeiten?", "چرا می‌خواهید نزد ما کار کنید؟", "ولې غواړئ له موږ سره کار وکړئ؟"),
    ("Ich habe drei Jahre als Lehrerin gearbeitet.", "سه سال به حیث معلم کار کرده‌ام.", "ما درې کاله د ښوونکې په توګه کار کړی."),
    ("Meine Stärke ist die Arbeit im Team.", "نقطهٔ قوت من کار گروهی است.", "زما پیاوړې خوا په ټیم کې کار دی.")]),

  ("de-b1-formal-mail", "ایمیل رسمی", "رسمي برېښنالیک",
   "شروع: Sehr geehrte Frau ... / Sehr geehrter Herr ... ؛ بعد از ویرگول، جملهٔ بعد با حرف کوچک شروع می‌شود. پایان: Mit freundlichen Grüßen. در ایمیل رسمی Sie و Ihr با حرف بزرگ نوشته می‌شوند.",
   "پیل: Sehr geehrte Frau ... / Sehr geehrter Herr ... ؛ له کامې وروسته بله جمله په کوچني توري پیلېږي. پای: Mit freundlichen Grüßen. په رسمي برېښنالیک کې Sie او Ihr په لوی توري لیکل کېږي.",
   [("✉️", "Sehr geehrte Damen und Herren", "خانم‌ها و آقایان محترم", "درنو مېرمنو او ښاغلو"), ("📎", "im Anhang", "در پیوست", "په ضمیمه کې"), ("🙏", "Ich bitte um", "خواهش دارم ... (درخواست)", "د ... غوښتنه کوم"), ("🖊️", "Mit freundlichen Grüßen", "با احترام", "په درنښت")],
   [("Im Anhang finden Sie meinen Lebenslauf.", "سوانحم را در پیوست می‌یابید.", "زما ژوندلیک په ضمیمه کې پیدا کوئ."),
    ("Ich bitte um eine kurze Antwort.", "خواهش دارم کوتاه جواب بدهید.", "د یو لنډ ځواب غوښتنه کوم."),
    ("Vielen Dank für Ihre Hilfe.", "از کمک شما خیلی تشکر.", "ستاسو له مرستې ډېره مننه.")]),

  ("de-b1-ziele", "هدف‌ها و آرزوها", "موخې او ارمانونه",
   "برای آینده: Ich möchte ... / Ich habe vor, ... zu + فعل / Mein Ziel ist es, ... zu + فعل. با zu فعل مصدر به آخر جمله می‌رود.",
   "د راتلونکي لپاره: Ich möchte ... / Ich habe vor, ... zu + فعل / Mein Ziel ist es, ... zu + فعل. له zu سره مصدر د جملې پای ته ځي.",
   [("🎯", "das Ziel", "هدف", "موخه"), ("🌠", "der Traum", "رویا، آرزو", "ارمان"), ("🗓️", "vorhaben", "قصد داشتن", "اراده لرل"), ("📈", "die Weiterbildung", "آموزش تکمیلی، دورهٔ مهارت‌افزایی", "نوره زده کړه")],
   [("Mein Ziel ist es, Ärztin zu werden.", "هدفم این است که داکتر شوم.", "زما موخه دا ده چې ډاکټره شم."),
    ("Ich habe vor, in Deutschland zu studieren.", "قصد دارم در آلمان درس بخوانم.", "اراده لرم چې په جرمني کې زده کړه وکړم."),
    ("Zaid möchte eine Weiterbildung machen.", "زید می‌خواهد یک دورهٔ مهارت‌افزایی بگذراند.", "زید غواړي نوره زده کړه وکړي.")]),

  # ---------------- B1 · de-b1-04: wenn/als, narration, passive ----------------
  ("de-b1-wenn-als", "wenn یا als؟", "wenn که als؟",
   "als = وقتی، برای یک بار در گذشته (Als ich klein war ...). wenn = وقتی/اگر، برای هر بار، حال یا آینده (Wenn ich Zeit habe ...). هر دو فعل را به آخر می‌برند.",
   "als = کله چې، په تېر وخت کې د یو ځل لپاره (Als ich klein war ...). wenn = کله چې/که، د هر ځل، اوس یا راتلونکي لپاره (Wenn ich Zeit habe ...). دواړه فعل پای ته وړي.",
   [("1️⃣", "als", "وقتی (یک بار در گذشته)", "کله چې (یو ځل په تېر کې)"), ("🔁", "wenn", "وقتی، اگر (هر بار یا آینده)", "کله چې، که (هر ځل یا راتلونکی)"), ("🔄", "immer wenn", "هر وقت که", "هر کله چې"), ("👶", "als Kind", "در کودکی", "په ماشومتوب کې")],
   [("Als ich in Kabul ankam, regnete es.", "وقتی به کابل رسیدم، باران می‌بارید.", "کله چې کابل ته ورسېدم، باران اورېده."),
    ("Wenn ich Zeit habe, lese ich.", "وقتی وقت داشته باشم، کتاب می‌خوانم.", "کله چې وخت ولرم، لوست کوم."),
    ("Immer wenn er kommt, bringt er Blumen mit.", "هر وقت که می‌آید، گل با خود می‌آورد.", "هر کله چې راځي، ګلان له ځان سره راوړي.")]),

  ("de-b1-erzaehlen", "قصه‌گویی با Präteritum", "کیسه کول په Präteritum",
   "در قصه، کتاب و روزنامه گذشته را با Präteritum می‌نویسند: فعل باقاعده با -te (sagte، wohnte) و بی‌قاعده با تغییر حرف صدادار (ging، kam، sah).",
   "په کیسه، کتاب او ورځپاڼه کې تېر وخت په Präteritum لیکي: باقاعده فعل په -te (sagte، wohnte) او بې‌قاعده د غږیز توري په بدلون (ging، kam، sah).",
   [("🚶", "ging", "رفت", "ولاړ"), ("🚪", "kam", "آمد", "راغی"), ("👁️", "sah", "دید", "ولید"), ("💬", "sagte", "گفت", "وویل")],
   [("Es war einmal ein alter Bauer.", "یکی بود یکی نبود، دهقان پیری بود.", "یو وخت یو زوړ بزګر و."),
    ("Er ging in den Garten und sah einen Fuchs.", "او به باغ رفت و یک روباه دید.", "هغه باغ ته ولاړ او یوه ګیدړه یې ولیده."),
    ("Dann kam seine Tochter nach Hause.", "بعد دخترش به خانه آمد.", "بیا یې لور کور ته راغله.")]),

  ("de-b1-passiv", "مجهول با werden", "مجهول له werden سره",
   "مجهول = werden + Partizip II در آخر: Das Haus wird gebaut. در گذشته: wurde gebaut. کنندهٔ کار با von + Dativ می‌آید.",
   "مجهول = werden + Partizip II په پای کې: Das Haus wird gebaut. په تېر وخت کې: wurde gebaut. کار کوونکی له von + Dativ سره راځي.",
   [("🏗️", "wird gebaut", "ساخته می‌شود", "جوړېږي"), ("📦", "wurde geliefert", "تحویل داده شد", "وسپارل شو"), ("👤", "von", "توسط", "له خوا"), ("🗣️", "wird gesprochen", "صحبت می‌شود", "ویل کېږي")],
   [("In Afghanistan werden Dari und Paschto gesprochen.", "در افغانستان دری و پشتو صحبت می‌شود.", "په افغانستان کې دري او پښتو ویل کېږي."),
    ("Die neue Schule wird gerade gebaut.", "مکتب جدید حالا ساخته می‌شود.", "نوی ښوونځی اوس جوړېږي."),
    ("Das Paket wurde gestern geliefert.", "بسته دیروز تحویل داده شد.", "پاکټ پرون وسپارل شو.")]),

  # ---------------- B2 · de-b2-01: unreal conditions ----------------
  ("de-b2-konj2", "Konjunktiv II: اگر ... بودم", "Konjunktiv II: که ... وای",
   "برای حالت خیالی در حال: wäre، hätte، könnte، یا würde + مصدر در آخر جمله: Wenn ich reich wäre, würde ich reisen. همین شکل‌ها درخواست را مؤدب می‌کنند.",
   "د اوسني خیالي حالت لپاره: wäre، hätte، könnte، یا würde + مصدر د جملې په پای کې: Wenn ich reich wäre, würde ich reisen. همدا بڼې غوښتنه مؤدبه کوي.",
   [("🌈", "wäre", "می‌بود (خیالی)", "وای (خیالي)"), ("💰", "hätte", "می‌داشت (خیالی)", "درلودای"), ("🔮", "würde", "می‌... (فعل کمکی خیالی)", "به ... وای"), ("🙋", "könnte", "می‌توانست", "کولای شوای")],
   [("Wenn ich Zeit hätte, würde ich dir helfen.", "اگر وقت داشتم، کمکت می‌کردم.", "که وخت مې درلودای، مرسته به مې درسره کړې وای."),
    ("An deiner Stelle wäre ich vorsichtig.", "اگر جای تو بودم، محتاط می‌بودم.", "ستا پر ځای وای، محتاط به وم."),
    ("Könnten Sie mir bitte helfen?", "ممکن است لطفاً کمکم کنید؟", "مهرباني وکړئ، مرسته راسره کولای شئ؟")]),

  ("de-b2-wuensche", "آرزو و توصیه", "هیله او مشوره",
   "آرزو: Ich wünschte, ... / Wenn ... doch nur ...! با فعل Konjunktiv II. توصیه: Du solltest ... (Konjunktiv II از sollen).",
   "هیله: Ich wünschte, ... / Wenn ... doch nur ...! له Konjunktiv II فعل سره. مشوره: Du solltest ... (د sollen Konjunktiv II).",
   [("🙏", "Ich wünschte", "کاش (آرزو داشتم که)", "کاشکې"), ("✨", "wenn doch nur", "ای کاش فقط", "که یوازې ... وای"), ("👉", "Du solltest", "بهتر است تو ...", "ته باید ... (مشوره)"), ("🫶", "Ich würde gern", "دلم می‌خواست ...", "زړه مې غوښتل چې ...")],
   [("Ich wünschte, ich könnte besser schlafen.", "کاش می‌توانستم بهتر بخوابم.", "کاشکې ښه ویده کېدای شوای."),
    ("Wenn ich doch nur mehr Geld hätte!", "ای کاش فقط پول بیشتری داشتم!", "که یوازې ډېرې پیسې مې درلودای!"),
    ("Du solltest mehr Wasser trinken.", "بهتر است بیشتر آب بنوشی.", "ته باید ډېرې اوبه وڅښې.")]),

  ("de-b2-konj2-past", "گذشتهٔ خیالی", "خیالي تېر وخت",
   "برای گذشته‌ای که اتفاق نیفتاد: hätte یا wäre + Partizip II: Wenn ich gelernt hätte, hätte ich bestanden. با فعل وجهی دو مصدر در آخر می‌آید: hätte ... machen sollen.",
   "د هغه تېر وخت لپاره چې نه دی پېښ شوی: hätte یا wäre + Partizip II: Wenn ich gelernt hätte, hätte ich bestanden. له وجهي فعل سره دوه مصدرونه پای ته راځي: hätte ... machen sollen.",
   [("⏪", "hätte gemacht", "انجام داده بودم (اما نکردم)", "کړی مې وای"), ("🚌", "wäre gekommen", "آمده بودم (اما نیامدم)", "راغلی وای"), ("😔", "Hätte ich das gewusst!", "کاش این را می‌دانستم!", "کاشکې پرې پوهېدلی وای!"), ("📝", "hätte lernen sollen", "باید درس می‌خواندم", "باید مې زده کړه کړې وای")],
   [("Wenn du angerufen hättest, wäre ich gekommen.", "اگر زنگ زده بودی، می‌آمدم.", "که دې زنګ وهلی وای، زه به راغلی وای."),
    ("Hätte ich das gewusst, wäre ich geblieben.", "اگر این را می‌دانستم، می‌ماندم.", "که پرې پوهېدلی وای، پاتې به شوی وای."),
    ("Ich hätte früher anfangen sollen.", "باید زودتر شروع می‌کردم.", "باید مې وختي پیل کړی وای.")]),

  # ---------------- B2 · de-b2-02: society and the world ----------------
  ("de-b2-umwelt", "محیط زیست و اقلیم", "چاپېریال او اقلیم",
   "آلمانی اسم‌های ترکیبی زیاد دارد: der Klimawandel = das Klima + der Wandel. جنس ترکیب را همیشه کلمهٔ آخر تعیین می‌کند.",
   "الماني ډېر ترکیبي نومونه لري: der Klimawandel = das Klima + der Wandel. د ترکیب جنس تل وروستۍ کلمه ټاکي.",
   [("🌡️", "der Klimawandel", "تغییر اقلیم", "د اقلیم بدلون"), ("♻️", "die Nachhaltigkeit", "پایداری", "پایښت"), ("🏭", "die Luftverschmutzung", "آلودگی هوا", "د هوا ککړتیا"), ("💧", "die Dürre", "خشکسالی", "وچکالي")],
   [("Im Winter ist die Luftverschmutzung in Kabul schlimm.", "در زمستان آلودگی هوا در کابل بد است.", "په ژمي کې په کابل کې د هوا ککړتیا خرابه ده."),
    ("Der Klimawandel betrifft uns alle.", "تغییر اقلیم همهٔ ما را متأثر می‌کند.", "د اقلیم بدلون پر موږ ټولو اغېز کوي."),
    ("Wegen der Dürre fehlt den Bauern Wasser.", "به خاطر خشکسالی دهقانان آب ندارند.", "د وچکالۍ له امله بزګرانو ته اوبه نه رسېږي.")]),

  ("de-b2-technik", "فناوری و ارتباطات", "ټکنالوژي او اړیکې",
   "برای سنجیدن فناوری: Einerseits ..., andererseits ... و die Vor- und Nachteile (مزایا و معایب). بعد از einerseits فعل فوراً می‌آید.",
   "د ټکنالوژۍ د سنجولو لپاره: Einerseits ..., andererseits ... او die Vor- und Nachteile (ګټې او زیانونه). له einerseits وروسته فعل سمدستي راځي.",
   [("🤖", "die künstliche Intelligenz", "هوش مصنوعی", "مصنوعي ځیرکتیا"), ("🔒", "der Datenschutz", "حفاظت از معلومات شخصی", "د معلوماتو ساتنه"), ("📱", "die sozialen Medien", "رسانه‌های اجتماعی", "ټولنیزې رسنۍ"), ("⚖️", "der Nachteil", "عیب، ضرر", "زیان")],
   [("Einerseits ist das Handy praktisch, andererseits lenkt es ab.", "از یک طرف موبایل کاربردی است، از طرف دیگر حواس را پرت می‌کند.", "له یوې خوا ګرځنده ټیلیفون ګټور دی، له بلې خوا پام اړوي."),
    ("Datenschutz ist mir sehr wichtig.", "حفاظت معلومات برایم خیلی مهم است.", "د معلوماتو ساتنه راته ډېره مهمه ده."),
    ("Künstliche Intelligenz verändert die Arbeitswelt.", "هوش مصنوعی دنیای کار را تغییر می‌دهد.", "مصنوعي ځیرکتیا د کار نړۍ بدلوي.")]),

  ("de-b2-nachrichten", "خبر و رسانه", "خبر او رسنۍ",
   "برای گفتن منبع: laut + Dativ یا Genitiv (laut einer Studie)، und nach Angaben ... . خبرها اغلب مجهول‌اند: Es wurde berichtet, dass ...",
   "د سرچینې د ویلو لپاره: laut + Dativ یا Genitiv (laut einer Studie)، او nach Angaben ... . خبرونه ډېر ځله مجهول وي: Es wurde berichtet, dass ...",
   [("📰", "die Nachricht", "خبر", "خبر"), ("📊", "laut einer Studie", "طبق یک تحقیق", "د یوې څېړنې له مخې"), ("🏛️", "die Regierung", "حکومت", "حکومت"), ("🧐", "die Quelle", "منبع", "سرچینه")],
   [("Laut einer Studie lesen junge Leute weniger Zeitung.", "طبق یک تحقیق، جوان‌ها کمتر روزنامه می‌خوانند.", "د یوې څېړنې له مخې، ځوانان لږ ورځپاڼې لولي."),
    ("Ich habe die Nachricht im Radio gehört.", "خبر را از رادیو شنیدم.", "خبر مې په راډیو کې واورېد."),
    ("Man sollte immer die Quelle prüfen.", "همیشه باید منبع را بررسی کرد.", "تل باید سرچینه وڅېړل شي.")]),

  # ---------------- B2 · de-b2-03: connectors, reported speech, verbs with prepositions ----------------
  ("de-b2-konnektoren", "trotzdem، deshalb، je ... desto", "trotzdem، deshalb، je ... desto",
   "trotzdem و deshalb جای اول را می‌گیرند و فعل فوراً بعدشان می‌آید. je + صفت تفضیلی (فعل در آخر)، desto + صفت تفضیلی (فعل بعدش).",
   "trotzdem او deshalb لومړی ځای نیسي او فعل سمدستي وروسته راځي. je + تفضیلي صفت (فعل په پای کې)، desto + تفضیلي صفت (فعل وروسته).",
   [("💪", "trotzdem", "با این حال", "سره له دې هم"), ("➡️", "deshalb", "به همین دلیل", "له دې امله"), ("📏", "je ... desto", "هر چه ... بیشتر، ... بیشتر", "هر څومره ... هومره"), ("⚖️", "zwar ... aber", "درست است که ... اما", "که څه هم ... خو")],
   [("Es war kalt, trotzdem gingen wir schwimmen.", "هوا سرد بود، با این حال شنا رفتیم.", "سړه وه، سره له دې هم لامبو ته ولاړو."),
    ("Je mehr du übst, desto besser sprichst du.", "هر چه بیشتر تمرین کنی، بهتر حرف می‌زنی.", "هر څومره چې ډېر تمرین وکړې، هومره ښې خبرې کوې."),
    ("Ich war müde, deshalb bin ich früh gegangen.", "خسته بودم، به همین دلیل زود رفتم.", "ستړی وم، له دې امله وختي ولاړم.")]),

  ("de-b2-konj1", "نقل قول غیرمستقیم: Konjunktiv I", "غیرمستقیم نقل قول: Konjunktiv I",
   "در خبر، حرف دیگران را با Konjunktiv I نقل می‌کنند: Er sagt, er sei krank / er habe keine Zeit. اگر Konjunktiv I مثل زمان حال باشد، Konjunktiv II به کار می‌رود.",
   "په خبر کې د نورو خبرې په Konjunktiv I نقلوي: Er sagt, er sei krank / er habe keine Zeit. که Konjunktiv I د اوسني وخت په څېر وي، Konjunktiv II کارول کېږي.",
   [("🗣️", "er sei", "او ... است (نقل قول)", "هغه ... دی (نقل قول)"), ("📢", "sie habe", "او دارد (نقل قول)", "هغه لري (نقل قول)"), ("🎙️", "er werde", "او خواهد ... (نقل قول)", "هغه به ... (نقل قول)"), ("❔", "ob", "آیا (در سؤال غیرمستقیم)", "چې آیا")],
   [("Der Minister sagte, er sei zufrieden.", "وزیر گفت که راضی است.", "وزیر وویل چې خوښ دی."),
    ("Sie erklärte, sie habe keine Zeit.", "او توضیح داد که وقت ندارد.", "هغې وویل چې وخت نه لري."),
    ("Er fragte, ob ich mitkomme.", "او پرسید که آیا من هم می‌آیم.", "هغه وپوښتل چې آیا زه هم ورسره ځم.")]),

  ("de-b2-verb-praep", "فعل‌ها با حرف اضافهٔ ثابت", "فعلونه له ثابت مختاړي سره",
   "بسیاری فعل‌ها حرف اضافهٔ ثابت دارند: warten auf + Akkusativ، teilnehmen an + Dativ. سؤال با wo(r)- (Worauf?) و جواب کوتاه با da(r)- (darauf).",
   "ډېر فعلونه ثابت مختاړی لري: warten auf + Akkusativ، teilnehmen an + Dativ. پوښتنه په wo(r)- (Worauf?) او لنډ ځواب په da(r)- (darauf).",
   [("⏰", "warten auf", "منتظر ... بودن", "د ... انتظار ایستل"), ("🎨", "sich interessieren für", "علاقه داشتن به", "له ... سره مینه لرل"), ("🏅", "teilnehmen an", "شرکت کردن در", "په ... کې برخه اخیستل"), ("🤔", "nachdenken über", "فکر کردن دربارهٔ", "د ... په اړه فکر کول")],
   [("Ich warte schon lange auf den Bus.", "مدتی است منتظر بس هستم.", "ډېر وخت دی چې د بس انتظار باسم."),
    ("Aida interessiert sich für Politik.", "آیدا به سیاست علاقه دارد.", "عایده له سیاست سره مینه لري."),
    ("Worüber denkst du nach?", "دربارهٔ چه فکر می‌کنی؟", "د څه په اړه فکر کوې؟")]),

  # ---------------- C1 · de-c1-01: hedging, emphasis, diplomacy ----------------
  ("de-c1-hedging", "با احتیاط گفتن", "په سنجول شوې ژبه خبرې کول",
   "در زبان پیشرفته ادعا را نرم می‌کنند: vermutlich، gewissermaßen، es scheint, dass ... ، یا با Konjunktiv II: Man könnte sagen ... .",
   "په پرمختللې ژبه کې ادعا نرمه کوي: vermutlich، gewissermaßen، es scheint, dass ... ، یا په Konjunktiv II: Man könnte sagen ... .",
   [("🌫️", "vermutlich", "احتمالاً", "ښايي"), ("🤏", "gewissermaßen", "تا اندازه‌ای", "تر یوه حده"), ("🧐", "Es scheint, dass", "به نظر می‌رسد که", "داسې ښکاري چې"), ("🪶", "Man könnte sagen", "می‌شود گفت", "ویلای شو")],
   [("Das ist vermutlich nur ein Missverständnis.", "این احتمالاً فقط یک سوءتفاهم است.", "دا ښايي یوازې یوه ناپوهي وي."),
    ("Man könnte sagen, dass der Plan gescheitert ist.", "می‌شود گفت که طرح شکست خورده است.", "ویلای شو چې پلان ناکام شوی دی."),
    ("Gewissermaßen haben beide Seiten recht.", "تا اندازه‌ای هر دو طرف حق دارند.", "تر یوه حده دواړه خواوې سمې دي.")]),

  ("de-c1-emphase", "تأکید", "ټینګار",
   "برای تأکید: ausgerechnet، gerade، in der Tat؛ یا ساختار Es war ..., die/der ... ؛ و بخش مهم را پیش از فعل جای اول می‌گذارند.",
   "د ټینګار لپاره: ausgerechnet، gerade، in der Tat؛ یا جوړښت Es war ..., die/der ... ؛ او مهمه برخه له فعل مخکې لومړي ځای کې ږدي.",
   [("🎯", "ausgerechnet", "درست همین (برخلاف انتظار)", "هم دا (د تمې پر خلاف)"), ("❗", "gerade", "دقیقاً، مخصوصاً", "په ځانګړي ډول"), ("💯", "in der Tat", "در واقع", "په رښتیا"), ("👉", "Es war ..., die", "... بود که", "... وه چې")],
   [("Ausgerechnet heute ist mein Auto kaputt.", "درست امروز موترم خراب است.", "هم نن زما موټر خراب دی."),
    ("Es war Zahra, die das Problem gelöst hat.", "زهرا بود که مشکل را حل کرد.", "زهرا وه چې ستونزه یې حل کړه."),
    ("Gerade deshalb müssen wir jetzt handeln.", "درست به همین دلیل باید حالا اقدام کنیم.", "په همدې دلیل باید اوس اقدام وکړو.")]),

  ("de-c1-diplomatisch", "زبان دیپلوماتیک", "ډیپلوماتیکه ژبه",
   "مخالفت و خبر بد را با Konjunktiv II و کلمه‌های نرم بگو: Ich würde vorschlagen ... ، Wären Sie so freundlich ...? تا رابطه خراب نشود.",
   "مخالفت او بد خبر په Konjunktiv II او نرمو کلمو ووایه: Ich würde vorschlagen ... ، Wären Sie so freundlich ...? چې اړیکه خرابه نه شي.",
   [("😔", "leider", "متأسفانه", "له بده مرغه"), ("🙏", "Wären Sie so freundlich ...?", "آیا لطف می‌کنید که ...؟", "آیا دومره مهرباني کوئ چې ...؟"), ("🤝", "Bei allem Respekt", "با کمال احترام", "په ټول درناوي"), ("💡", "Ich würde vorschlagen", "پیشنهاد می‌کنم (مؤدبانه)", "وړاندیز به وکړم")],
   [("Wären Sie so freundlich, das Fenster zu schließen?", "آیا لطف می‌کنید کلکین را ببندید؟", "آیا دومره مهرباني کوئ چې کړکۍ وتړئ؟"),
    ("Bei allem Respekt, ich sehe das anders.", "با کمال احترام، من طور دیگری می‌بینم.", "په ټول درناوي، زه دا بل ډول وینم."),
    ("Leider können wir Ihr Angebot nicht annehmen.", "متأسفانه نمی‌توانیم پیشنهاد شما را بپذیریم.", "له بده مرغه ستاسو وړاندیز نشو منلای.")]),

  # ---------------- C1 · de-c1-02: advanced grammar ----------------
  ("de-c1-partizip", "صفت فعلی (Partizipialattribut)", "فعلي صفت (Partizipialattribut)",
   "در متن علمی جملهٔ موصولی را کوتاه می‌کنند و پیش از اسم می‌آورند: das Buch, das 2020 erschienen ist → das 2020 erschienene Buch. Partizip I (-end) فعال است، Partizip II مجهول یا تمام‌شده.",
   "په علمي متن کې موصولي جمله لنډوي او له نوم مخکې یې راوړي: das Buch, das 2020 erschienen ist → das 2020 erschienene Buch. Partizip I (-end) فاعلي دی، Partizip II مجهول یا بشپړ شوی.",
   [("📖", "das erschienene Buch", "کتاب منتشرشده", "چاپ شوی کتاب"), ("📈", "die steigenden Preise", "قیمت‌های رو به افزایش", "لوړېدونکې بیې"), ("🏛️", "die geplante Reform", "اصلاحات برنامه‌ریزی‌شده", "پلان شوی اصلاح"), ("👥", "die wachsende Zahl", "تعداد رو به رشد", "زیاتېدونکی شمېر")],
   [("Die steigenden Preise belasten viele Familien.", "قیمت‌های رو به افزایش بر بسیاری از خانواده‌ها فشار می‌آورد.", "لوړېدونکې بیې پر ډېرو کورنیو بار اچوي."),
    ("Das 2020 erschienene Buch wurde viel gelesen.", "کتابی که در ۲۰۲۰ منتشر شد، زیاد خوانده شد.", "هغه کتاب چې په ۲۰۲۰ کې چاپ شو، ډېر ولوستل شو."),
    ("Die von der Regierung geplante Reform ist umstritten.", "اصلاحاتی که حکومت برنامه‌ریزی کرده، مورد بحث است.", "هغه اصلاح چې حکومت پلان کړی، د شخړې وړ دی.")]),

  ("de-c1-nominalstil", "سبک اسمی (Nominalstil)", "نومي سبک (Nominalstil)",
   "در نوشتار رسمی آلمانی به جای جملهٔ فعلی از اسم استفاده می‌کنند: weil die Preise steigen → aufgrund des Anstiegs der Preise. aufgrund و wegen با Genitiv می‌آیند.",
   "په رسمي لیکنه کې د فعلي جملې پر ځای نوم کاروي: weil die Preise steigen → aufgrund des Anstiegs der Preise. aufgrund او wegen له Genitiv سره راځي.",
   [("📉", "der Anstieg", "افزایش", "زیاتوالی"), ("🧾", "die Durchführung", "اجرا", "پلي کول"), ("⚙️", "aufgrund", "به سبب", "د ... له امله"), ("🔬", "die Untersuchung", "بررسی", "څېړنه")],
   [("Aufgrund des Regens fiel das Spiel aus.", "به سبب باران بازی لغو شد.", "د باران له امله لوبه ونه شوه."),
    ("Nach Abschluss der Untersuchung folgt der Bericht.", "بعد از پایان بررسی، گزارش می‌آید.", "د څېړنې له پای ته رسېدو وروسته راپور راځي."),
    ("Die Durchführung des Projekts dauerte zwei Jahre.", "اجرای پروژه دو سال طول کشید.", "د پروژې پلي کول دوه کاله ونیول.")]),

  ("de-c1-redewiedergabe", "نقل قول در متن علمی", "په علمي متن کې نقل قول",
   "در گزارش و مقاله، نظر دیگران را با Konjunktiv I و فعل‌های نقل مثل behaupten، betonen و einräumen می‌آورند. گذشته: er habe ... gemacht / sie sei ... gegangen.",
   "په راپور او مقاله کې د نورو نظر په Konjunktiv I او د نقل فعلونو لکه behaupten، betonen او einräumen راوړي. تېر وخت: er habe ... gemacht / sie sei ... gegangen.",
   [("📣", "behaupten", "ادعا کردن", "ادعا کول"), ("🔊", "betonen", "تأکید کردن", "ټینګار کول"), ("🤲", "einräumen", "اعتراف کردن (با اکراه)", "منل (په نازړه)"), ("🧾", "er habe gesagt", "(نقل) او گفته است", "(نقل) هغه ویلي دي")],
   [("Die Autorin betont, die Daten seien unvollständig.", "نویسنده تأکید می‌کند که داده‌ها ناقص هستند.", "لیکواله ټینګار کوي چې معلومات نیمګړي دي."),
    ("Er räumte ein, er habe sich geirrt.", "او اعتراف کرد که اشتباه کرده است.", "هغه ومنله چې تېروتنه یې کړې ده."),
    ("Kritiker behaupten, das Gesetz sei unfair.", "منتقدان ادعا می‌کنند که قانون ناعادلانه است.", "نیوکه کوونکي ادعا کوي چې قانون ناعادلانه دی.")]),

  # ---------------- C1 · de-c1-03: idioms, Nomen-Verb-Verbindungen, collocations ----------------
  ("de-c1-redewendungen", "اصطلاح‌ها", "اصطلاحات",
   "اصطلاح معنایی دارد که از تک‌تک کلمه‌ها پیدا نیست: Schwein haben یعنی خوش‌شانس بودن، نه «خوک داشتن».",
   "اصطلاح داسې مانا لري چې له یوې یوې کلمې نه نه څرګندېږي: Schwein haben یعنې بختور کېدل.",
   [("🍀", "Schwein haben", "خوش‌شانس بودن", "بختور کېدل"), ("🍅", "Tomaten auf den Augen haben", "چیزی آشکار را ندیدن", "ښکاره شی نه لیدل"), ("🤞", "jemandem die Daumen drücken", "برای کسی آرزوی موفقیت کردن", "چاته د بریا هیله کول"), ("🌳", "den Wald vor lauter Bäumen nicht sehen", "از زیادی جزئیات، اصل را ندیدن", "له ډېرو جزییاتو اصل نه لیدل")],
   [("Mit dem Wetter hatten wir Schwein.", "با هوا خیلی شانس آوردیم.", "له هوا سره بختور وو."),
    ("Hast du Tomaten auf den Augen?", "مگر نمی‌بینی؟", "ایا نه وینې؟"),
    ("Ich drücke dir für die Prüfung die Daumen!", "برای امتحانت آرزوی موفقیت می‌کنم!", "د ازموینې لپاره دې د بریا هیله کوم!")]),

  ("de-c1-nvv", "اسم + فعل ثابت (Nomen-Verb-Verbindungen)", "نوم + ثابت فعل (Nomen-Verb-Verbindungen)",
   "در زبان رسمی به جای یک فعل ساده، اسم + فعل ثابت می‌آید: entscheiden → eine Entscheidung treffen؛ berücksichtigen → in Betracht ziehen. فعل را نمی‌شود عوض کرد.",
   "په رسمي ژبه کې د ساده فعل پر ځای نوم + ثابت فعل راځي: entscheiden → eine Entscheidung treffen؛ berücksichtigen → in Betracht ziehen. فعل نشي بدلېدای.",
   [("🗳️", "eine Entscheidung treffen", "تصمیم گرفتن", "پرېکړه کول"), ("⚖️", "in Betracht ziehen", "در نظر گرفتن", "په پام کې نیول"), ("🎁", "zur Verfügung stellen", "در اختیار گذاشتن", "په واک کې ورکول"), ("🗯️", "Kritik üben", "انتقاد کردن", "نیوکه کول")],
   [("Wir müssen bald eine Entscheidung treffen.", "باید به زودی تصمیم بگیریم.", "باید ژر پرېکړه وکړو."),
    ("Die Firma stellt uns einen Raum zur Verfügung.", "شرکت یک اتاق در اختیار ما می‌گذارد.", "شرکت موږ ته یوه کوټه په واک کې راکوي."),
    ("Man sollte alle Möglichkeiten in Betracht ziehen.", "باید همهٔ امکان‌ها را در نظر گرفت.", "باید ټولې شونتیاوې په پام کې ونیول شي.")]),

  ("de-c1-kollokationen", "هم‌آیی‌ها: کلمه‌هایی که با هم می‌آیند", "همځایي: هغه کلمې چې یو ځای راځي",
   "در آلمانی می‌گویند eine Frage stellen، نه eine Frage machen. این جفت‌ها را با هم یاد بگیر: Rücksicht nehmen، einen Beitrag leisten.",
   "په الماني کې وايي eine Frage stellen، نه eine Frage machen. دا جوړې یو ځای زده کړه: Rücksicht nehmen، einen Beitrag leisten.",
   [("❓", "eine Frage stellen", "سؤال کردن", "پوښتنه کول"), ("🫶", "Rücksicht nehmen auf", "ملاحظهٔ ... را کردن", "د ... پام ساتل"), ("🧱", "einen Beitrag leisten", "سهم گذاشتن", "ونډه اخیستل"), ("🎯", "ein Ziel verfolgen", "هدفی را دنبال کردن", "یوه موخه تعقیبول")],
   [("Darf ich Ihnen eine Frage stellen?", "اجازه است از شما سؤالی بپرسم؟", "اجازه ده چې یوه پوښتنه درنه وکړم؟"),
    ("Jeder kann einen Beitrag leisten.", "هر کس می‌تواند سهمی بگذارد.", "هر څوک کولای شي ونډه واخلي."),
    ("Bitte nehmen Sie Rücksicht auf die Nachbarn.", "لطفاً ملاحظهٔ همسایه‌ها را بکنید.", "مهرباني وکړئ د ګاونډیانو پام وساتئ.")]),

  # ---------------- C1 · de-c1-04: writing an opinion text ----------------
  ("de-c1-forum", "ساختار متن نظر در فورم", "په فورم کې د نظر متن جوړښت",
   "در سطح C1 متن نظر برای یک فورم با لحن خنثی نوشته می‌شود: مقدمه (موضوع)، استدلال با مثال، جمع‌بندی. کلمهٔ پیوندی جای اول را می‌گیرد و فعل بعدش می‌آید.",
   "په C1 کچه کې د فورم لپاره نظریز متن په بې‌پرې لهجه لیکل کېږي: سریزه (موضوع)، دلیلونه له بېلګې سره، لنډیز. نښلوونکې کلمه لومړی ځای نیسي او فعل وروسته راځي.",
   [("🚪", "Zunächst möchte ich", "نخست می‌خواهم", "لومړی غواړم"), ("➕", "Darüber hinaus", "علاوه بر این", "سربېره پر دې"), ("↔️", "Im Gegensatz dazu", "برخلاف آن", "د دې پر خلاف"), ("🏁", "Zusammenfassend lässt sich sagen", "به طور خلاصه می‌توان گفت", "په لنډه توګه ویلای شو")],
   [("Zunächst möchte ich das Problem kurz beschreiben.", "نخست می‌خواهم مشکل را کوتاه شرح دهم.", "لومړی غواړم ستونزه لنډه تشریح کړم."),
    ("Darüber hinaus spielt die Familie eine wichtige Rolle.", "علاوه بر این، خانواده نقش مهمی دارد.", "سربېره پر دې، کورنۍ مهم رول لوبوي."),
    ("Zusammenfassend lässt sich sagen, dass beide Modelle Vorteile haben.", "به طور خلاصه می‌توان گفت که هر دو مدل مزیت دارند.", "په لنډه توګه ویلای شو چې دواړه ماډلونه ګټې لري.")]),

  ("de-c1-argumente", "استدلال و مثال", "دلیل او بېلګه",
   "هر بند: یک ادعا، یک دلیل، یک مثال. برای دیدگاه مخالف: Kritiker meinen ..., dem lässt sich jedoch entgegenhalten, dass ... .",
   "هره برخه: یوه ادعا، یو دلیل، یوه بېلګه. د مخالف لیدلوري لپاره: Kritiker meinen ..., dem lässt sich jedoch entgegenhalten, dass ... .",
   [("📌", "Ein wichtiges Argument ist", "یک دلیل مهم این است", "یو مهم دلیل دا دی"), ("🧪", "zum Beispiel", "مثلاً", "د بېلګې په توګه"), ("🔄", "Dem lässt sich entgegenhalten", "در جواب آن می‌توان گفت", "د دې په ځواب کې ویلای شو"), ("🙌", "die Befürworter", "طرفداران", "پلویان")],
   [("Die Befürworter betonen die niedrigen Kosten.", "طرفداران بر هزینهٔ کم تأکید می‌کنند.", "پلویان پر ټیټ لګښت ټینګار کوي."),
    ("Ein wichtiges Argument ist die Zeitersparnis.", "یک دلیل مهم صرفه‌جویی در وقت است.", "یو مهم دلیل د وخت سپما ده."),
    ("Kritiker meinen hingegen, die Qualität leide darunter.", "اما منتقدان می‌گویند کیفیت از آن آسیب می‌بیند.", "خو نیوکه کوونکي وايي چې کیفیت ترې زیانمنېږي.")]),

  ("de-c1-fazit", "نتیجه‌گیری و موضع", "پایله او دریځ",
   "در پایان دلیل‌ها را می‌سنجی و موضع روشن می‌گیری: Meines Erachtens ... ، Alles in allem ... . بعد از Meines Erachtens هم فعل جای دوم است.",
   "په پای کې دلیلونه سنجوې او روښانه دریځ نیسې: Meines Erachtens ... ، Alles in allem ... . له Meines Erachtens وروسته هم فعل دویم ځای کې وي.",
   [("⚖️", "abwägen", "سنجیدن", "تلل"), ("🧭", "Meines Erachtens", "به عقیدهٔ من", "زما په اند"), ("🏁", "das Fazit", "نتیجه‌گیری", "پایله"), ("🔭", "künftig", "در آینده", "په راتلونکي کې")],
   [("Meines Erachtens überwiegen die Vorteile.", "به عقیدهٔ من مزایا بیشتر است.", "زما په اند ګټې ډېرې دي."),
    ("Alles in allem ist mein Fazit positiv.", "روی هم رفته نتیجه‌گیری من مثبت است.", "په ټوله کې زما پایله مثبته ده."),
    ("Künftig sollten Schulen mehr in Technik investieren.", "در آینده مکتب‌ها باید بیشتر در فناوری سرمایه‌گذاری کنند.", "په راتلونکي کې باید ښوونځي په ټکنالوژۍ کې ډېره پانګونه وکړي.")]),

  # ---------------- C1 · de-c1-05: German at work ----------------
  ("de-c1-besprechung", "جلسه", "غونډه",
   "در جلسه‌های آلمانی وقت‌شناسی و نظم مهم است: دستور جلسه، صورت‌جلسه و نوبت حرف زدن. با همکاران تازه Sie می‌گویند تا خودشان du پیشنهاد کنند.",
   "په الماني غونډو کې پر وخت راتګ او نظم مهم دی: اجنډا، د غونډې یادښت او د خبرو وار. له نویو همکارانو سره Sie وايي، تر هغه چې پخپله du وړاندیز کړي.",
   [("📋", "die Tagesordnung", "دستور جلسه", "اجنډا"), ("✋", "Darf ich kurz einhaken?", "اجازه است کوتاه چیزی اضافه کنم؟", "اجازه ده لنډ څه ووایم؟"), ("📝", "das Protokoll", "صورت‌جلسه", "د غونډې یادښت"), ("🔜", "Zum nächsten Punkt", "برویم سر موضوع بعدی", "بلې موضوع ته")],
   [("Was steht heute auf der Tagesordnung?", "امروز چه چیزی در دستور جلسه است؟", "نن په اجنډا کې څه دي؟"),
    ("Darf ich kurz einhaken?", "اجازه است کوتاه چیزی اضافه کنم؟", "اجازه ده لنډ څه ووایم؟"),
    ("Wer schreibt heute das Protokoll?", "امروز چه کسی صورت‌جلسه می‌نویسد؟", "نن د غونډې یادښت څوک لیکي؟")]),

  ("de-c1-verhandeln", "مذاکره", "خبرې اترې",
   "در مذاکره پیشنهاد و شرط را مؤدبانه با Konjunktiv II بگو: Wir könnten Ihnen entgegenkommen, wenn ... . صفت و فعل را دقیق انتخاب کن.",
   "په خبرو اترو کې وړاندیز او شرط په مؤدب ډول په Konjunktiv II ووایه: Wir könnten Ihnen entgegenkommen, wenn ... . صفت او فعل دقیق وټاکه.",
   [("🤝", "der Kompromiss", "سازش، توافق میانه", "جوړجاړی"), ("💶", "das Angebot", "پیشنهاد (قیمت)", "وړاندیز (بیه)"), ("🙌", "entgegenkommen", "کوتاه آمدن، راه آمدن", "ورته ورنږدې کېدل"), ("📜", "die Bedingung", "شرط", "شرط")],
   [("Wir könnten Ihnen beim Preis entgegenkommen.", "می‌توانیم در قیمت با شما کوتاه بیاییم.", "موږ کولای شو په بیه کې درته ورنږدې شو."),
    ("Unter einer Bedingung sind wir einverstanden.", "به یک شرط موافقیم.", "په یوه شرط موافق یو."),
    ("Lassen Sie uns einen Kompromiss finden.", "بیایید یک توافق میانه پیدا کنیم.", "راځئ چې یو جوړجاړی پیدا کړو.")]),

  ("de-c1-praesentieren", "ارائه", "وړاندې کول",
   "در سطح C1 یک ارائهٔ کوتاه دربارهٔ موضوعی پیچیده می‌دهی: موضوع را معرفی کن، ساختار را بگو، نمودار را توضیح بده و آخر به سؤال‌ها جواب بده.",
   "په C1 کچه کې د یوې پېچلې موضوع په اړه لنډه وینا کوې: موضوع ور وپېژنه، جوړښت ووایه، ګراف تشریح کړه او په پای کې پوښتنو ته ځواب ورکړه.",
   [("🎤", "der Vortrag", "سخنرانی، ارائه", "وینا"), ("📊", "die Grafik zeigt", "نمودار نشان می‌دهد", "ګراف ښيي"), ("🗂️", "gliedern", "بخش‌بندی کردن", "برخو ته وېشل"), ("🙋", "Gibt es Fragen?", "سؤالی هست؟", "پوښتنې شته؟")],
   [("Mein Vortrag gliedert sich in drei Teile.", "ارائهٔ من سه بخش دارد.", "زما وینا په درې برخو وېشل شوې ده."),
    ("Die Grafik zeigt einen deutlichen Anstieg.", "نمودار افزایش آشکاری نشان می‌دهد.", "ګراف یو ښکاره زیاتوالی ښيي."),
    ("Damit komme ich zum Schluss.", "با این به پایان می‌رسم.", "په دې سره پای ته رسېږم.")]),

  # ---------------- C1 · de-c1-06: discussing the world ----------------
  ("de-c1-gesellschaft", "جامعه و اخلاق", "ټولنه او اخلاق",
   "برای بحث اجتماعی اسم‌های انتزاعی لازم است که اغلب با -ung، -heit و -keit ساخته می‌شوند و همیشه die هستند: die Verantwortung، die Gerechtigkeit.",
   "د ټولنیز بحث لپاره انتزاعي نومونه اړین دي چې ډېر ځله په -ung، -heit او -keit جوړېږي او تل die وي: die Verantwortung، die Gerechtigkeit.",
   [("⚖️", "die Gerechtigkeit", "عدالت", "عدالت"), ("👵", "der demografische Wandel", "تغییر ترکیب جمعیت", "د نفوس د جوړښت بدلون"), ("🧭", "ethisch vertretbar", "از نظر اخلاقی قابل دفاع", "له اخلاقي پلوه د دفاع وړ"), ("🌍", "die Verantwortung", "مسئولیت", "مسؤلیت")],
   [("Bildung ist eine Frage der Gerechtigkeit.", "آموزش مسئلهٔ عدالت است.", "زده کړه د عدالت پوښتنه ده."),
    ("Ist das ethisch vertretbar?", "آیا این از نظر اخلاقی قابل دفاع است؟", "ایا دا له اخلاقي پلوه د دفاع وړ دی؟"),
    ("Wir tragen Verantwortung für die nächste Generation.", "ما در برابر نسل بعدی مسئولیت داریم.", "موږ د راتلونکي نسل په وړاندې مسؤلیت لرو.")]),

  ("de-c1-forschung", "پژوهش", "څېړنه",
   "در متن علمی اغلب مجهول و فعل‌های دقیق می‌آید: belegen، bestätigen، untersuchen. «Die Hypothese wurde bestätigt» یعنی فرضیه تأیید شد.",
   "په علمي متن کې ډېر ځله مجهول او دقیق فعلونه راځي: belegen، bestätigen، untersuchen. «Die Hypothese wurde bestätigt» یعنې فرضیه تایید شوه.",
   [("🔬", "die Studie", "تحقیق، مطالعه", "مطالعه"), ("📏", "die Ergebnisse", "نتیجه‌ها", "پایلې"), ("❓", "die Hypothese", "فرضیه", "فرضیه"), ("🧑‍🔬", "belegen", "ثابت کردن (با شواهد)", "په شواهدو ثابتول")],
   [("Die Ergebnisse belegen einen klaren Zusammenhang.", "نتیجه‌ها یک رابطهٔ روشن را ثابت می‌کنند.", "پایلې یوه روښانه اړیکه ثابتوي."),
    ("Die Hypothese konnte nicht bestätigt werden.", "فرضیه تأیید نشد.", "فرضیه تایید نه شوه."),
    ("Laut der Studie schlafen Studierende zu wenig.", "طبق این تحقیق، محصلان خیلی کم می‌خوابند.", "د دې مطالعې له مخې محصلین ډېر لږ ویده کېږي.")]),

  ("de-c1-medien", "رسانه و افکار عمومی", "رسنۍ او عامه افکار",
   "برای بحث دربارهٔ رسانه کلمه‌های دقیق لازم است: die Berichterstattung (گزارش‌دهی)، die Falschmeldung (خبر جعلی). معنای ضمنی متن را هم بخوان: نویسنده چه نمی‌گوید؟",
   "د رسنیو په اړه د بحث لپاره دقیقې کلمې اړینې دي: die Berichterstattung، die Falschmeldung. د متن پټه مانا هم ولوله: لیکوال څه نه وايي؟",
   [("📺", "die Berichterstattung", "گزارش‌دهی رسانه‌ای", "خبري پوښښ"), ("🕵️", "die Falschmeldung", "خبر جعلی", "دروغجن خبر"), ("🧠", "die Medienkompetenz", "سواد رسانه‌ای", "رسنیز سواد"), ("📢", "die Meinungsfreiheit", "آزادی بیان", "د بیان آزادي")],
   [("Falschmeldungen verbreiten sich schnell im Netz.", "خبرهای جعلی در انترنت زود پخش می‌شوند.", "دروغجن خبرونه په انټرنېټ کې ژر خپرېږي."),
    ("Medienkompetenz sollte in der Schule gelehrt werden.", "سواد رسانه‌ای باید در مکتب درس داده شود.", "رسنیز سواد باید په ښوونځي کې وښودل شي."),
    ("Die Berichterstattung war sehr einseitig.", "گزارش‌دهی خیلی یک‌طرفه بود.", "خبري پوښښ ډېر یو اړخیز و.")]),
]


def _s(text, fa, ps, *wrong):
    return {"text": text, "meaning": {"fa": fa, "ps": ps}, "wrong": list(wrong)}


def _q(prompt, options, answer):
    return {"prompt": prompt, "options": options, "answer": answer}


MORE = {
  "de-b1-01": {
    "sentences": [
      _s("Ich bin noch nie in Herat gewesen.", "من هرگز در هرات نبوده‌ام.", "زه هېڅکله په هرات کې نه یم تللی.",
         "Ich habe noch nie in Herat gewesen.", "Ich bin noch nie in Herat gewest."),
      _s("Sie wohnt seit 2018 in Kabul.", "او از ۲۰۱۸ در کابل زندگی می‌کند.", "هغه له ۲۰۱۸ راهیسې په کابل کې اوسېږي.",
         "Sie wohnt vor 2018 in Kabul.", "Sie wohnte seit 2018 in Kabul."),
      _s("Gestern konnte ich nicht kommen.", "دیروز نتوانستم بیایم.", "پرون رانه شوای تلای.",
         "Gestern kann ich nicht kommen.", "Gestern konnte ich nicht gekommen."),
    ],
    "reading": {
      "passage": [
        "Karim ist 1995 in Kandahar geboren.",
        "Mit achtzehn ist er nach Kabul gezogen und hat dort Ingenieurwesen studiert.",
        "Seit 2019 arbeitet er bei einer Baufirma.",
        "Er hat schon viele Provinzen besucht, aber in Badachschan war er noch nie.",
        "Nächsten Sommer möchte er dorthin reisen.",
      ],
      "questions": [
        _q("Wo ist Karim geboren?", ["In Kabul", "In Kandahar", "In Badachschan"], 1),
        _q("Seit wann arbeitet er bei der Baufirma?", ["Seit 2019", "Seit 1995", "Seit achtzehn Jahren"], 0),
        _q("Welche Provinz hat Karim noch nie besucht?", ["Kandahar", "Kabul", "Badachschan"], 2),
      ],
    },
  },
  "de-b1-02": {
    "sentences": [
      _s("Ich komme nicht, weil ich arbeiten muss.", "نمی‌آیم، چون باید کار کنم.", "نه راځم، ځکه چې باید کار وکړم.",
         "Ich komme nicht, weil ich arbeiten musst.", "Ich komme nicht, obwohl ich arbeiten muss."),
      _s("Meiner Meinung nach ist das eine gute Idee.", "به نظر من این فکر خوبی است.", "زما په نظر دا ښه مفکوره ده.",
         "Meine Meinung nach ist das eine gute Idee.", "Meiner Meinung nach ist das eine gutes Idee."),
      _s("Wie wäre es mit einem Ausflug?", "نظرت دربارهٔ یک گردش چیست؟", "د یوې سیل په اړه څه وایې؟",
         "Wie wäre es für einem Ausflug?", "Wie wäre es mit einen Ausflug?"),
    ],
    "reading": {
      "passage": [
        "Gulnaz und Aida wollen am Wochenende etwas zusammen machen.",
        "Gulnaz schlägt einen Ausflug nach Paghman vor, weil das Wetter schön sein soll.",
        "Aida findet die Idee gut, obwohl sie am Samstag arbeiten muss.",
        "Deshalb fahren sie erst am Sonntag.",
        "Aida bringt das Essen mit, und Gulnaz kümmert sich um das Auto.",
      ],
      "questions": [
        _q("Wohin wollen die beiden fahren?", ["Nach Herat", "Nach Paghman", "Nach Berlin"], 1),
        _q("Warum fahren sie erst am Sonntag?", ["Weil Aida am Samstag arbeitet", "Weil es am Samstag regnet", "Weil Gulnaz kein Auto hat"], 0),
        _q("Wer bringt das Essen mit?", ["Gulnaz", "Aida", "Niemand"], 1),
      ],
    },
  },
  "de-b1-03": {
    "sentences": [
      _s("Ich habe Ihre Anzeige im Internet gelesen.", "آگهی شما را در انترنت خواندم.", "ستاسو اعلان مې په انټرنېټ کې ولوست.",
         "Ich bin Ihre Anzeige im Internet gelesen.", "Ich habe Ihre Anzeige im Internet gelest."),
      _s("Mein Ziel ist es, Ingenieur zu werden.", "هدفم این است که انجنیر شوم.", "زما موخه دا ده چې انجینر شم.",
         "Mein Ziel ist es, Ingenieur zu geworden.", "Mein Ziel ist es, Ingenieur zu wird."),
      _s("Mit freundlichen Grüßen, Farid Ahmadi", "با احترام، فرید احمدی", "په درنښت، فرید احمدي",
         "Mit freundliche Grüßen, Farid Ahmadi", "Mit freundlichen Grüße, Farid Ahmadi"),
    ],
    "reading": {
      "passage": [
        "Sehr geehrte Frau Weber,",
        "ich habe Ihre Anzeige gelesen und interessiere mich für die Stelle als Buchhalterin.",
        "Ich habe vier Jahre bei einer Bank in Kabul gearbeitet.",
        "Seit einem Jahr lebe ich in Hamburg und lerne Deutsch.",
        "Im Anhang finden Sie meinen Lebenslauf. Über eine Einladung zum Vorstellungsgespräch würde ich mich freuen.",
      ],
      "questions": [
        _q("Für welche Stelle interessiert sich die Schreiberin?", ["Lehrerin", "Buchhalterin", "Ärztin"], 1),
        _q("Wo hat sie vorher gearbeitet?", ["Bei einer Bank in Kabul", "Bei einer Schule in Hamburg", "Bei Frau Weber"], 0),
        _q("Was schickt sie mit der E-Mail?", ["Ein Foto", "Ihren Lebenslauf", "Ein Zeugnis aus Berlin"], 1),
      ],
    },
  },
  "de-b1-04": {
    "sentences": [
      _s("Als ich klein war, wohnten wir in Mazar.", "وقتی کوچک بودم، در مزار زندگی می‌کردیم.", "کله چې کوچنی وم، په مزار کې اوسېدو.",
         "Wenn ich klein war, wohnten wir in Mazar.", "Als ich klein war, wohnten wir im Mazar."),
      _s("Das Haus wurde 1990 gebaut.", "این خانه در ۱۹۹۰ ساخته شد.", "دا کور په ۱۹۹۰ کې جوړ شو.",
         "Das Haus wurde 1990 bauen.", "Das Haus wird 1990 gebaut."),
      _s("Dann ging er nach Hause.", "بعد او به خانه رفت.", "بیا هغه کور ته ولاړ.",
         "Dann gehte er nach Hause.", "Dann ging er zu Hause."),
    ],
    "reading": {
      "passage": [
        "Als Saad zum ersten Mal nach Berlin kam, war es sehr kalt.",
        "Er kannte niemanden und sprach nur wenig Deutsch.",
        "Jeden Tag ging er in einen Sprachkurs, der von einer Schule organisiert wurde.",
        "Nach einem Jahr fand er Arbeit in einer Bäckerei.",
        "Heute sagt er: Wenn ich an den ersten Winter denke, muss ich lachen.",
      ],
      "questions": [
        _q("Wie war das Wetter, als Saad ankam?", ["Sehr warm", "Sehr kalt", "Regnerisch"], 1),
        _q("Wer organisierte den Sprachkurs?", ["Eine Schule", "Eine Bäckerei", "Saad selbst"], 0),
        _q("Wo fand Saad Arbeit?", ["In einer Bank", "In einer Schule", "In einer Bäckerei"], 2),
      ],
    },
  },
  "de-b2-01": {
    "sentences": [
      _s("Wenn ich mehr Zeit hätte, würde ich Gitarre lernen.", "اگر وقت بیشتری داشتم، گیتار یاد می‌گرفتم.", "که ډېر وخت مې درلودای، ګیتار به مې زده کړی وای.",
         "Wenn ich mehr Zeit habe, würde ich Gitarre lernen.", "Wenn ich mehr Zeit hätte, werde ich Gitarre lernen."),
      _s("Ich wünschte, du wärst hier.", "کاش اینجا بودی.", "کاشکې ته دلته وای.",
         "Ich wünschte, du bist hier.", "Ich wünschte, du wäre hier."),
      _s("Wenn wir früher losgefahren wären, hätten wir den Zug erreicht.", "اگر زودتر راه افتاده بودیم، به قطار می‌رسیدیم.", "که وختي روان شوي وای، اورګاډي ته به رسېدلي وو.",
         "Wenn wir früher losgefahren hätten, hätten wir den Zug erreicht.", "Wenn wir früher losgefahren wären, würden wir den Zug erreicht."),
    ],
    "reading": {
      "passage": [
        "Zaid hat die Fahrprüfung leider nicht bestanden.",
        "Er sagt: Wenn ich mehr geübt hätte, hätte ich es geschafft.",
        "Seine Schwester meint, er sollte sich nicht ärgern.",
        "Wenn er jeden Tag eine Stunde fahren würde, wäre er bald sicher.",
        "Zaid wünscht sich, dass die nächste Prüfung schon morgen wäre.",
      ],
      "questions": [
        _q("Was ist Zaid passiert?", ["Er hat die Prüfung bestanden", "Er hat die Prüfung nicht bestanden", "Er hat ein Auto gekauft"], 1),
        _q("Was rät ihm seine Schwester?", ["Jeden Tag eine Stunde zu fahren", "Mit dem Fahren aufzuhören", "Ein neues Auto zu kaufen"], 0),
        _q("Was wünscht sich Zaid?", ["Dass er nie wieder fahren muss", "Dass die nächste Prüfung bald ist", "Dass seine Schwester fährt"], 1),
      ],
    },
  },
  "de-b2-02": {
    "sentences": [
      _s("Der Klimawandel ist ein großes Problem.", "تغییر اقلیم مشکل بزرگی است.", "د اقلیم بدلون یوه لویه ستونزه ده.",
         "Die Klimawandel ist ein großes Problem.", "Der Klimawandel ist ein große Problem."),
      _s("Laut einer Studie nutzen viele Kinder soziale Medien.", "طبق یک تحقیق، بسیاری از کودکان از رسانه‌های اجتماعی استفاده می‌کنند.", "د یوې څېړنې له مخې ډېر ماشومان ټولنیزې رسنۍ کاروي.",
         "Laut eine Studie nutzen viele Kinder soziale Medien.", "Laut einer Studie nutzt viele Kinder soziale Medien."),
      _s("Einerseits ist das praktisch, andererseits ist es teuer.", "از یک طرف کاربردی است، از طرف دیگر گران است.", "له یوې خوا ګټور دی، له بلې خوا ګران دی.",
         "Einerseits ist das praktisch, andererseits sind es teuer.", "Einerseits ist das praktisch, anderseits ist es teuer."),
    ],
    "reading": {
      "passage": [
        "In vielen Städten wird die Luft im Winter immer schlechter.",
        "Auch in Kabul heizen viele Familien mit Kohle und Holz.",
        "Experten fordern deshalb sauberere Öfen und mehr öffentliche Verkehrsmittel.",
        "Laut einer Umfrage wären viele Menschen bereit, weniger Auto zu fahren.",
        "Allerdings fehlen oft gute Busverbindungen.",
      ],
      "questions": [
        _q("Wann ist die Luft besonders schlecht?", ["Im Sommer", "Im Winter", "Im Frühling"], 1),
        _q("Was fordern die Experten?", ["Mehr Autos", "Sauberere Öfen und mehr öffentliche Verkehrsmittel", "Mehr Kohle"], 1),
        _q("Was ist ein Problem?", ["Es gibt oft keine guten Busverbindungen", "Niemand will weniger fahren", "Es gibt zu viele Busse"], 0),
      ],
    },
  },
  "de-b2-03": {
    "sentences": [
      _s("Es regnete, trotzdem spielten die Kinder draußen.", "باران می‌بارید، با این حال کودکان بیرون بازی کردند.", "باران اورېده، سره له دې هم ماشومانو بهر لوبې وکړې.",
         "Es regnete, trotzdem spielte die Kinder draußen.", "Es regnete, obwohl spielten die Kinder draußen."),
      _s("Er sagte, er habe keine Zeit.", "او گفت که وقت ندارد.", "هغه وویل چې وخت نه لري.",
         "Er sagte, er haben keine Zeit.", "Er sagte, er habe keinen Zeit."),
      _s("Ich freue mich auf die Ferien.", "منتظر رخصتی‌ها هستم و خوشحالم.", "د رخصتیو په تمه خوشاله یم.",
         "Ich freue mich an die Ferien.", "Ich freue mir auf die Ferien."),
    ],
    "reading": {
      "passage": [
        "Die Zeitung berichtet über ein neues Programm für junge Unternehmer.",
        "Der Bürgermeister sagte, die Stadt werde jedes Jahr zehn Firmen unterstützen.",
        "Je mehr junge Leute teilnehmen, desto stärker werde die Wirtschaft.",
        "Kritiker meinen zwar, das Geld sei zu knapp, aber viele Bewerber haben sich schon gemeldet.",
      ],
      "questions": [
        _q("Wen unterstützt das Programm?", ["Junge Unternehmer", "Alte Menschen", "Schüler"], 0),
        _q("Wie viele Firmen sollen pro Jahr Hilfe bekommen?", ["Fünf", "Zehn", "Zwanzig"], 1),
        _q("Was sagen die Kritiker?", ["Das Programm ist zu groß", "Das Geld ist zu knapp", "Niemand will teilnehmen"], 1),
      ],
    },
  },
  "de-c1-01": {
    "sentences": [
      _s("Das ist vermutlich nicht die ganze Wahrheit.", "این احتمالاً همهٔ حقیقت نیست.", "دا ښايي ټول حقیقت نه وي.",
         "Das ist vermutlich nicht die ganzen Wahrheit.", "Das ist vermutlich kein die ganze Wahrheit."),
      _s("Ausgerechnet am Montag ist der Drucker kaputt.", "درست روز دوشنبه پرنتر خراب است.", "هم د دوشنبې په ورځ پرنټر خراب دی.",
         "Ausgerechnet am Montag sind der Drucker kaputt.", "Ausgerechnet im Montag ist der Drucker kaputt."),
      _s("Ich würde vorschlagen, dass wir morgen weitermachen.", "پیشنهاد می‌کنم که فردا ادامه دهیم.", "وړاندیز به وکړم چې سبا دوام ورکړو.",
         "Ich würde vorschlagen, dass wir morgen weitermacht.", "Ich wurde vorschlagen, dass wir morgen weitermachen."),
    ],
    "reading": {
      "passage": [
        "In der Sitzung stellte Herr Braun einen neuen Zeitplan vor.",
        "Aida hielt den Plan für unrealistisch, wollte das aber nicht direkt sagen.",
        "Sie sagte: Der Plan ist gewissermaßen ehrgeizig, und ich würde vorschlagen, einige Termine zu verschieben.",
        "Herr Braun reagierte überraschend positiv.",
        "Ausgerechnet der strengste Kollege unterstützte ihren Vorschlag.",
      ],
      "questions": [
        _q("Was dachte Aida wirklich über den Plan?", ["Dass er unrealistisch ist", "Dass er perfekt ist", "Dass er zu langsam ist"], 0),
        _q("Wie äußerte Aida ihre Kritik?", ["Sehr direkt und laut", "Vorsichtig und höflich", "Gar nicht"], 1),
        _q("Wer unterstützte Aidas Vorschlag?", ["Niemand", "Der strengste Kollege", "Nur ihre Freundin"], 1),
      ],
    },
  },
  "de-c1-02": {
    "sentences": [
      _s("Die steigenden Mieten sind ein großes Problem.", "کرایه‌های رو به افزایش مشکل بزرگی است.", "لوړېدونکي کرایې یوه لویه ستونزه ده.",
         "Die gestiegen Mieten sind ein großes Problem.", "Die steigende Mieten sind ein großes Problem."),
      _s("Aufgrund des Streiks fielen viele Züge aus.", "به سبب اعتصاب بسیاری از قطارها لغو شدند.", "د اعتصاب له امله ډېر اورګاډي ونه چلېدل.",
         "Aufgrund dem Streiks fielen viele Züge aus.", "Aufgrund des Streiks fiel viele Züge aus."),
      _s("Der Forscher betonte, die Ergebnisse seien vorläufig.", "پژوهشگر تأکید کرد که نتیجه‌ها موقتی هستند.", "څېړونکي ټینګار وکړ چې پایلې لنډمهاله دي.",
         "Der Forscher betonte, die Ergebnisse sei vorläufig.", "Der Forscher betonte, die Ergebnisse seid vorläufig."),
    ],
    "reading": {
      "passage": [
        "Die vor zwei Jahren eingeführte Regel sorgt weiterhin für Diskussionen.",
        "Nach Angaben des Ministeriums ist die Zahl der Unfälle seit der Einführung gesunken.",
        "Ein Verkehrsexperte räumte ein, der Rückgang sei deutlich.",
        "Er betonte jedoch, die Ursachen seien noch nicht ausreichend untersucht.",
        "Eine umfassende Untersuchung soll im nächsten Jahr folgen.",
      ],
      "questions": [
        _q("Wann wurde die Regel eingeführt?", ["Vor zwei Jahren", "Letzten Monat", "Vor zehn Jahren"], 0),
        _q("Was ist seit der Einführung passiert?", ["Es gab mehr Unfälle", "Die Zahl der Unfälle ist gesunken", "Nichts hat sich geändert"], 1),
        _q("Was kritisiert der Experte?", ["Dass die Ursachen nicht genug untersucht sind", "Dass die Regel zu streng ist", "Dass das Ministerium lügt"], 0),
      ],
    },
  },
  "de-c1-03": {
    "sentences": [
      _s("Wir müssen heute eine Entscheidung treffen.", "باید امروز تصمیم بگیریم.", "باید نن پرېکړه وکړو.",
         "Wir müssen heute eine Entscheidung machen.", "Wir müssen heute einen Entscheidung treffen."),
      _s("Darf ich Ihnen eine Frage stellen?", "اجازه است از شما سؤالی بپرسم؟", "اجازه ده چې یوه پوښتنه درنه وکړم؟",
         "Darf ich Ihnen eine Frage machen?", "Darf ich Sie eine Frage stellen?"),
      _s("Ich drücke dir die Daumen.", "برایت آرزوی موفقیت می‌کنم.", "درته د بریا هیله کوم.",
         "Ich drücke dir die Finger.", "Ich drücke dich die Daumen."),
    ],
    "reading": {
      "passage": [
        "Gulnaz hatte am Montag ihr Vorstellungsgespräch in Hamburg.",
        "Ihr Bruder hatte ihr vorher die Daumen gedrückt.",
        "Im Gespräch stellte sie selbst viele Fragen und nahm Rücksicht auf die knappe Zeit.",
        "Mit dem Zug hatte sie Schwein: Er war ausnahmsweise pünktlich.",
        "Am Ende sagte die Chefin, man werde ihre Bewerbung ernsthaft in Betracht ziehen.",
      ],
      "questions": [
        _q("Was bedeutet hier Schwein haben?", ["Glück haben", "Hunger haben", "Angst haben"], 0),
        _q("Wie war der Zug?", ["Verspätet", "Pünktlich", "Ausgefallen"], 1),
        _q("Was sagte die Chefin am Ende?", ["Gulnaz hat die Stelle sicher", "Man werde die Bewerbung ernsthaft prüfen", "Gulnaz soll nicht wiederkommen"], 1),
      ],
    },
  },
  "de-c1-04": {
    "sentences": [
      _s("Darüber hinaus spielt der Preis eine wichtige Rolle.", "علاوه بر این قیمت نقش مهمی دارد.", "سربېره پر دې بیه مهم رول لوبوي.",
         "Darüber hinaus spielt der Preis eine wichtige Rollen.", "Darüber hinaus spielt der Preis eine wichtigen Rolle."),
      _s("Meines Erachtens überwiegen die Nachteile.", "به عقیدهٔ من معایب بیشتر است.", "زما په اند زیانونه ډېر دي.",
         "Meines Erachtens überwiegt die Nachteile.", "Meines Erachten überwiegen die Nachteile."),
      _s("Zusammenfassend lässt sich sagen, dass beide Seiten recht haben.", "به طور خلاصه می‌توان گفت که هر دو طرف حق دارند.", "په لنډه توګه ویلای شو چې دواړه خواوې سمې دي.",
         "Zusammenfassend lässt sich sagen, dass beide Seiten recht hat.", "Zusammenfassend lässt sich sagen, ob beide Seiten recht haben."),
    ],
    "reading": {
      "passage": [
        "Im Forum wird diskutiert, ob ein Studium der einzige Weg zu einem guten Beruf ist.",
        "Zahra schreibt, eine Ausbildung biete oft mehr Praxis und frühes Einkommen.",
        "Darüber hinaus fehlten in vielen Ländern Fachkräfte im Handwerk.",
        "Kritiker meinen hingegen, ein Studium eröffne langfristig mehr Möglichkeiten.",
        "Zahras Fazit: Entscheidend seien die eigenen Interessen, nicht das Ansehen eines Abschlusses.",
      ],
      "questions": [
        _q("Worum geht es in der Diskussion?", ["Um Studium oder Ausbildung", "Um Urlaub", "Um Mieten"], 0),
        _q("Welchen Vorteil der Ausbildung nennt Zahra?", ["Mehr Praxis und frühes Einkommen", "Längere Ferien", "Höheres Ansehen"], 0),
        _q("Was ist nach Zahra entscheidend?", ["Das Ansehen des Abschlusses", "Die eigenen Interessen", "Die Meinung der Eltern"], 1),
      ],
    },
  },
  "de-c1-05": {
    "sentences": [
      _s("Was steht als Nächstes auf der Tagesordnung?", "بعد از این چه چیزی در دستور جلسه است؟", "وروسته په اجنډا کې څه دي؟",
         "Was steht als Nächstes in der Tagesordnung?", "Was stehen als Nächstes auf der Tagesordnung?"),
      _s("Wir könnten Ihnen beim Termin entgegenkommen.", "می‌توانیم در مورد زمان با شما کوتاه بیاییم.", "موږ کولای شو د وخت په اړه درته ورنږدې شو.",
         "Wir könnten Sie beim Termin entgegenkommen.", "Wir könnten Ihnen beim Termin entgegenkommt."),
      _s("Mein Vortrag gliedert sich in drei Teile.", "ارائهٔ من سه بخش دارد.", "زما وینا په درې برخو وېشل شوې ده.",
         "Mein Vortrag gliedert mich in drei Teile.", "Mein Vortrag gliedert sich in drei Teilen."),
    ],
    "reading": {
      "passage": [
        "Die Firma in Berlin möchte mit einem Lieferanten aus Herat zusammenarbeiten.",
        "Im ersten Gespräch verlangt der Lieferant einen höheren Preis.",
        "Frau Klein schlägt einen Kompromiss vor: einen etwas höheren Preis, aber eine längere Vertragsdauer.",
        "Unter dieser Bedingung ist der Lieferant einverstanden.",
        "Am Ende präsentiert Frau Klein das Ergebnis ihrem Team.",
      ],
      "questions": [
        _q("Woher kommt der Lieferant?", ["Aus Berlin", "Aus Herat", "Aus Hamburg"], 1),
        _q("Was schlägt Frau Klein vor?", ["Einen niedrigeren Preis", "Einen Kompromiss mit längerer Vertragsdauer", "Kein Geschäft"], 1),
        _q("Wem präsentiert sie das Ergebnis?", ["Ihrem Team", "Dem Lieferanten", "Der Presse"], 0),
      ],
    },
  },
  "de-c1-06": {
    "sentences": [
      _s("Die Ergebnisse der Studie sind eindeutig.", "نتیجه‌های این تحقیق روشن هستند.", "د دې مطالعې پایلې روښانه دي.",
         "Die Ergebnisse der Studie ist eindeutig.", "Die Ergebnisse des Studie sind eindeutig."),
      _s("Falschmeldungen verbreiten sich besonders schnell.", "خبرهای جعلی خیلی زود پخش می‌شوند.", "دروغجن خبرونه په ځانګړي ډول ژر خپرېږي.",
         "Falschmeldungen verbreitet sich besonders schnell.", "Falschmeldungen verbreiten sie besonders schnell."),
      _s("Wir tragen Verantwortung für unsere Umwelt.", "ما در برابر محیط زیست خود مسئولیت داریم.", "موږ د خپل چاپېریال په وړاندې مسؤلیت لرو.",
         "Wir tragen Verantwortung für unserer Umwelt.", "Wir trägt Verantwortung für unsere Umwelt."),
    ],
    "reading": {
      "passage": [
        "Eine neue Studie untersucht, wie junge Menschen Nachrichten konsumieren.",
        "Die meisten informieren sich vor allem über soziale Medien.",
        "Die Forscherinnen betonen, dass viele Befragte Falschmeldungen kaum erkennen.",
        "Sie fordern deshalb, Medienkompetenz früh in der Schule zu fördern.",
        "Ob das allein genügt, lassen sie allerdings offen.",
      ],
      "questions": [
        _q("Worüber informieren sich die meisten jungen Menschen?", ["Über Zeitungen", "Über soziale Medien", "Über das Radio"], 1),
        _q("Was fordern die Forscherinnen?", ["Medienkompetenz in der Schule zu fördern", "Soziale Medien zu verbieten", "Mehr Zeitungen zu drucken"], 0),
        _q("Was bleibt am Ende offen?", ["Ob die Maßnahme allein genügt", "Wer die Studie bezahlt hat", "Wie alt die Befragten sind"], 0),
      ],
    },
  },
}

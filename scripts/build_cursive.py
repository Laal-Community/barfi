"""Builds the "Cursive handwriting" (خوش‌نویسی) sub-course of English into content/courses/en, in the order it is
learnt: first every letter alone (A to Z, big and small, like the alphabet), then easy words, then short sentences.
It writes the lesson files, its
chapters' reviews and exams, and its section and chapters in course.json (kept last, after C1). English is a course of
sub-courses like software engineering: every CEFR section needs the one before it, and cursive is open from the start.

Run from the repo root: python3 scripts/build_cursive.py (run it again after rebuilding English with build_en.py).
"""
import json, os, shutil, sys
sys.path.insert(0, os.path.dirname(__file__))
from cursive_data import SECTION, SECTION_ID, HOW, PAIRS, WORD, WORD_LESSONS, SENTENCE_LESSONS, PAPER, PAPER_TITLE, PAPER_TF, PAPER_TF_OK, INTRO

ROOT = "content/courses/en"
LANGS = ("fa", "ps")
T = {
  "fa": {"duration": "۴ تا ۶ دقیقه", "ok": "آفرین! ✍️", "retry": "آرام‌تر و از نقطهٔ سبز شروع کن.",
         "big": "{} بزرگ را پیوسته بنویس ✍️", "small": "{} کوچک را پیوسته بنویس ✍️", "word": "«{}» ({}) را بدون برداشتن انگشت بنویس ✍️",
         "wordOk": "آفرین! حالا همین را روی کاغذ خودت هم بنویس ✍️", "word2": "کلمه: {} ({})",
         "lessonTitle": "حروف {} و {}", "wordsTitle": "کلمه‌های آسان {}", "wordsText": "حالا حرف‌ها را به هم وصل کن: هر کلمه را بدون برداشتن انگشت بنویس. هر حرف با دُمش به حرف بعدی وصل می‌شود.",
         "sentencesTitle": "جمله‌های کوتاه {}", "sentencesText": "هر کلمهٔ جمله را بدون برداشتن انگشت بنویس، بعد انگشت را بردار و کلمهٔ بعدی را کمی دورتر شروع کن.",
         "sentence": "جملهٔ «{}» ({}) را بنویس ✍️", "reviewTitle": "مرور حروف", "reviewText": "این حروف را بی‌کمک و از حافظه بنویس؛ این‌ها بیشتر از همه اشتباه نوشته می‌شوند.",
         "rev": "مرور: {}", "revIntro": "هر کلمه را با معنی‌اش جفت کن و قدم‌های تمرین را به ترتیب بچین.",
         "orderTitle": "قدم‌های تمرین خوش‌نویسی را به ترتیب بچین", "order": ["حرف را ببین", "با انگشت بکش", "روی کاغذ بنویس", "دوباره تکرار کن"],
         "mcqLines": "حروف کوچک مثل a و o تا کدام خط بالا می‌روند؟", "lines": ["خط وسط", "خط بالا", "خط پایین"],
         "tfJoin": "در خط پیوسته، حروف یک کلمه به هم وصل‌اند.", "warm": "برای گرم شدن «{}» را بنویس ✍️"},
  "ps": {"duration": "۴ تر ۶ دقیقې", "ok": "شاباس! ✍️", "retry": "ورو یې وکاږه او له شنه ټکي پیل کړه.",
         "big": "لوی {} په پیوسته لیک ولیکه ✍️", "small": "کوچنی {} په پیوسته لیک ولیکه ✍️", "word": "«{}» ({}) پرته له دې چې ګوته پورته کړې ولیکه ✍️",
         "wordOk": "شاباس! اوس همدا پر خپل کاغذ هم ولیکه ✍️", "word2": "کلمه: {} ({})",
         "lessonTitle": "{} او {} توري", "wordsTitle": "اسانې کلمې {}", "wordsText": "اوس توري سره ونښلوه: هره کلمه پرته له دې چې ګوته پورته کړې ولیکه. هر توری په خپلې لکۍ له بل توري سره نښلي.",
         "sentencesTitle": "لنډې جملې {}", "sentencesText": "د جملې هره کلمه پرته له دې چې ګوته پورته کړې ولیکه، بیا ګوته پورته کړه او بله کلمه لږ لرې پیل کړه.",
         "sentence": "جمله «{}» ({}) ولیکه ✍️", "reviewTitle": "د تورو بیاکتنه", "reviewText": "دا توري پرته له مرستې او له حافظې ولیکه؛ دا تر ټولو ډېر ناسم لیکل کېږي.",
         "rev": "بیاکتنه: {}", "revIntro": "هره کلمه له خپلې مانا سره جوړه کړه او د تمرین ګامونه په ترتیب کېږده.",
         "orderTitle": "د ښکلي لیک د تمرین ګامونه په ترتیب کېږده", "order": ["توری وګوره", "په ګوته یې وکاږه", "پر کاغذ یې ولیکه", "بیا یې تکرار کړه"],
         "mcqLines": "کوچني توري لکه a او o تر کومې کرښې پورته ځي؟", "lines": ["منځنۍ کرښه", "پورتنۍ کرښه", "لاندینۍ کرښه"],
         "tfJoin": "په پیوسته لیک کې د یوې کلمې توري سره نښتي وي.", "warm": "د تودېدو لپاره «{}» ولیکه ✍️"},
}


def L(pair, lang):
    return pair[0 if lang == "fa" else 1]


def write(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2); f.write("\n")


def fb(lang):
    return {"success": T[lang]["ok"], "retry": T[lang]["retry"]}


def trace(text, level, prompt, lang, speak=None, success=None):
    q = {"type": "trace", "prompt": prompt, **fb(lang), "letter": text, "level": level, "script": "cursive", "speak": speak or text}
    if success: q["success"] = success
    return q


def meaning(ch, lang):
    w = WORD[ch]
    return w[1] if lang == "fa" else w[2]


def paper_tf(lang):
    return {"type": "tf", "prompt": L(PAPER_TF, lang), "success": L(PAPER_TF_OK, lang), "retry": L(PAPER_TF_OK, lang), "answer": False}


def paper_section(lang):
    return {"title": L(PAPER_TITLE, lang), "text": L(PAPER, lang)}


def letter_lesson(a, b, lang):
    """Two letters, each alone: the big one with full help then some help, the small one with less and less help."""
    t = T[lang]
    sections = [{"title": f"{ch.upper()} {ch}", "text": L(HOW[ch], lang)} for ch in (a, b)] + [paper_section(lang)]
    practice = []
    for ch in (a, b):
        practice += [
            trace(ch.upper(), 1, t["big"].format(ch.upper()), lang, speak=ch.upper()),
            trace(ch.upper(), 2, t["big"].format(ch.upper()), lang, speak=ch.upper()),
            trace(ch, 1, t["small"].format(ch), lang, speak=ch.upper()),
            trace(ch, 2, t["small"].format(ch), lang, speak=ch.upper()),
            trace(ch, 3, t["small"].format(ch), lang, speak=ch.upper()),
        ]
    practice.append(paper_tf(lang))
    return {"title": t["lessonTitle"].format(a.upper(), b.upper()), "duration": t["duration"], "lead": f"✍️ {a.upper()}{a} · {b.upper()}{b}",
            "concept": [], "sections": sections, "practice": practice}


REVIEW_LETTERS = "bfkqrsxz"  # the letters most often written wrong, from memory


def review_lesson(lang):
    t = T[lang]
    practice = [trace(ch, 3, t["small"].format(ch), lang, speak=ch.upper()) for ch in REVIEW_LETTERS] + [paper_tf(lang)]
    return {"title": t["reviewTitle"], "duration": t["duration"], "lead": "✍️ a … z", "concept": [],
            "sections": [{"title": t["reviewTitle"], "text": t["reviewText"]}, paper_section(lang)], "practice": practice}


def intro_lesson(lang):
    t = T[lang]
    sections = [{"title": L(ti, lang), "text": L(tx, lang)} for ti, tx in INTRO["sections"]] + [paper_section(lang)]
    lines = t["lines"]
    practice = [
        {"type": "tf", "prompt": t["tfJoin"], **fb(lang), "answer": True},
        {"type": "mcq", "prompt": t["mcqLines"], **fb(lang), "options": [lines[1], lines[0], lines[2]], "answer": 1},
    ] + [trace(ch, 1, t["warm"].format(ch), lang, speak=ch.upper()) for ch in INTRO["warm"]] + [paper_tf(lang)]
    return {"title": L(INTRO["title"], lang), "duration": t["duration"], "lead": L(INTRO["lead"], lang), "concept": [], "sections": sections, "practice": practice}


def word_lesson(n, lang):
    """Easy words: each one with full help, then half of them again with some help."""
    t = T[lang]
    words = WORD_LESSONS[n]
    mean = lambda w: w[1] if lang == "fa" else w[2]
    practice = [trace(w[0], 1, t["word"].format(w[0], mean(w)), lang, success=t["wordOk"]) for w in words]
    practice += [trace(w[0], 2, t["word"].format(w[0], mean(w)), lang, success=t["wordOk"]) for w in words[::2]]
    practice.append(paper_tf(lang))
    return {"title": t["wordsTitle"].format(n + 1), "duration": t["duration"], "lead": "✍️ " + " · ".join(w[0] for w in words), "concept": [],
            "sections": [{"title": t["wordsTitle"].format(n + 1), "text": t["wordsText"]}, paper_section(lang)], "practice": practice}


def sentence_lesson(n, lang):
    """Short sentences: each word without lifting the finger, with a small gap between words."""
    t = T[lang]
    sents = SENTENCE_LESSONS[n]
    mean = lambda w: w[1] if lang == "fa" else w[2]
    practice = []
    for sn in sents:
        practice += [trace(sn[0], 1, t["sentence"].format(sn[0], mean(sn)), lang, success=t["wordOk"]),
                     trace(sn[0], 2, t["sentence"].format(sn[0], mean(sn)), lang, success=t["wordOk"])]
    practice.append(paper_tf(lang))
    return {"title": t["sentencesTitle"].format(n + 1), "duration": t["duration"], "lead": "✍️ " + sents[0][0], "concept": [],
            "sections": [{"title": t["sentencesTitle"].format(n + 1), "text": t["sentencesText"]}, paper_section(lang)], "practice": practice}


LESSONS = ([("cur-start", intro_lesson)]
           + [(f"cur-{a}{b}", (lambda a, b: lambda lang: letter_lesson(a, b, lang))(a, b)) for a, b in PAIRS]
           + [("cur-letters", review_lesson)]
           + [(f"cur-words-{n + 1}", (lambda n: lambda lang: word_lesson(n, lang))(n)) for n in range(len(WORD_LESSONS))]
           + [(f"cur-sentences-{n + 1}", (lambda n: lambda lang: sentence_lesson(n, lang))(n)) for n in range(len(SENTENCE_LESSONS))])
UNIT_TITLES = [
  (("شروع، و حروف A تا D", "پیل، او له A تر D توري"), ("خط پیوسته چیست، چهار خط، و حروف A، B، C و D.", "پیوسته لیک څه دی، څلور کرښې، او A، B، C او D توري.")),
  (("حروف E تا J", "له E تر J توري"), ("E، F، G، H، I و J به خط پیوسته.", "E، F، G، H، I او J په پیوسته لیک.")),
  (("حروف K تا P", "له K تر P توري"), ("K، L، M، N، O و P به خط پیوسته.", "K، L، M، N، O او P په پیوسته لیک.")),
  (("حروف Q تا V", "له Q تر V توري"), ("Q، R، S، T، U و V به خط پیوسته.", "Q، R، S، T، U او V په پیوسته لیک.")),
  (("حروف W تا Z و مرور حروف", "له W تر Z توري او د تورو بیاکتنه"), ("W، X، Y و Z، و مرور حروفی که بیشتر اشتباه نوشته می‌شوند.", "W، X، Y او Z، او د هغو تورو بیاکتنه چې ډېر ناسم لیکل کېږي.")),
  (("کلمه‌های آسان", "اسانې کلمې"), ("حروف را به هم وصل کن: اول کلمه‌های دوحرفی، بعد سه‌حرفی و بعد بلندتر.", "توري سره ونښلوه: لومړی دوه توريزې کلمې، بیا درې توريزې او بیا اوږدې.")),
  (("جمله‌های کوتاه", "لنډې جملې"), ("جمله‌های کوتاه: هر کلمه بدون برداشتن قلم، با کمی فاصله میان کلمه‌ها.", "لنډې جملې: هره کلمه پرته له دې چې قلم پورته کړې، د کلمو ترمنځ لږ واټن.")),
]


def unit_letters(lessons):
    return [c for lid in lessons if len(lid) == 6 and lid not in ("cur-start",) for c in lid[4:]]


def build():
    for d in ("lessons", "units"):  # start clean: chapters and lessons of earlier builds
        for x in os.listdir(f"{ROOT}/{d}"):
            if x.startswith("cur-"): shutil.rmtree(f"{ROOT}/{d}/{x}")
    for lid, fn in LESSONS:
        for lang in LANGS:
            write(f"{ROOT}/lessons/{lid}/{lang}.json", fn(lang))
    ids = [l for l, _ in LESSONS]
    assert len(ids) == 3 * len(UNIT_TITLES), len(ids)
    units = []
    for k, (title, desc) in enumerate(UNIT_TITLES):
        lessons = ids[k * 3:(k + 1) * 3]
        uid = f"cur-0{k + 1}"
        units.append({"id": uid, "title": {"fa": title[0], "ps": title[1]}, "description": {"fa": desc[0], "ps": desc[1]}, "lessons": lessons})
        letters = unit_letters(lessons)
        for lang in LANGS:
            t = T[lang]
            mean = lambda w: w[1] if lang == "fa" else w[2]
            if letters:  # a chapter of letters: match each big letter with a word that starts with it, write them alone
                pairs = [[c.upper(), WORD[c][0]] for c in letters][:6]
                exam = [trace(c, 3, t["small"].format(c), lang, speak=c.upper()) for c in letters]
                exam += [trace(c.upper(), 3, t["big"].format(c.upper()), lang, speak=c.upper()) for c in letters[:2]]
            elif lessons[0].startswith("cur-words"):
                words = [w for n in range(len(WORD_LESSONS)) for w in WORD_LESSONS[n]]
                pairs = [[w[0], mean(w)] for w in words[6::2]][:6]
                exam = [trace(w[0], 3 if len(w[0]) < 4 else 2, t["word"].format(w[0], mean(w)), lang, success=t["wordOk"]) for w in words[1::3]]
            else:
                sents = [x for n in range(len(SENTENCE_LESSONS)) for x in SENTENCE_LESSONS[n]]
                pairs = [[x[0], mean(x)] for x in sents][:6]
                exam = [trace(x[0], 2, t["sentence"].format(x[0], mean(x)), lang, success=t["wordOk"]) for x in sents[::3]]
            exam.append(paper_tf(lang))
            write(f"{ROOT}/units/{uid}/{lang}.json", {
                "review": {"title": t["rev"].format(title[0] if lang == "fa" else title[1]), "intro": t["revIntro"], "pairs": pairs,
                           "orderTitle": t["orderTitle"], "order": t["order"]},
                "exam": exam,
            })
    with open(f"{ROOT}/course.json", encoding="utf8") as f:
        course = json.load(f)
    sections = [s for s in course["sections"] if s["id"] != SECTION_ID]
    for k, s in enumerate(sections):  # the CEFR sections are one line: each needs the one before it
        s["requires"] = [sections[k - 1]["id"]] if k else ["a0-words"]  # A1 needs A0 (content/courses/abc)
    unit_ids = {u["id"] for u in units}
    course["units"] = [u for u in course["units"] if u["id"] not in unit_ids] + units
    course["sections"] = sections + [{**SECTION, "units": [u["id"] for u in units]}]
    write(f"{ROOT}/course.json", course)
    print(len(LESSONS), "cursive lessons in", len(units), "chapters")


if __name__ == "__main__":
    build()

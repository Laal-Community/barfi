"""Builds the "Cursive handwriting" (خوش‌نویسی) sub-course of English into content/courses/en: its lesson files, its
chapters' reviews and exams, and its section and chapters in course.json (kept last, after C1). English is a course of
sub-courses like software engineering: every CEFR section needs the one before it, and cursive is open from the start.

Run from the repo root: python3 scripts/build_cursive.py (run it again after rebuilding English with build_en.py).
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from cursive_data import SECTION, SECTION_ID, HOW, PAIRS, WORD, FINAL_WORDS, PAPER, PAPER_TITLE, PAPER_TF, PAPER_TF_OK, INTRO

ROOT = "content/courses/en"
LANGS = ("fa", "ps")
T = {
  "fa": {"duration": "۴ تا ۶ دقیقه", "ok": "آفرین! ✍️", "retry": "آرام‌تر و از نقطهٔ سبز شروع کن.",
         "big": "{} بزرگ را پیوسته بنویس ✍️", "small": "{} کوچک را پیوسته بنویس ✍️", "word": "«{}» ({}) را بدون برداشتن انگشت بنویس ✍️",
         "wordOk": "آفرین! حالا همین را روی کاغذ خودت هم بنویس ✍️", "word2": "کلمه: {} ({})",
         "lessonTitle": "حروف {} و {}", "wordsTitle": "کلمه‌های پیوسته", "wordsText": "حالا چند کلمهٔ کامل را بدون برداشتن قلم بنویس. حرف‌ها با دُمشان به حرف بعدی وصل می‌شوند.",
         "rev": "مرور: {}", "revIntro": "هر کلمه را با معنی‌اش جفت کن و قدم‌های تمرین را به ترتیب بچین.",
         "orderTitle": "قدم‌های تمرین خوش‌نویسی را به ترتیب بچین", "order": ["حرف را ببین", "با انگشت بکش", "روی کاغذ بنویس", "دوباره تکرار کن"],
         "mcqLines": "حروف کوچک مثل a و o تا کدام خط بالا می‌روند؟", "lines": ["خط وسط", "خط بالا", "خط پایین"],
         "tfJoin": "در خط پیوسته، حروف یک کلمه به هم وصل‌اند.", "warm": "برای گرم شدن «{}» را بنویس ✍️"},
  "ps": {"duration": "۴ تر ۶ دقیقې", "ok": "شاباس! ✍️", "retry": "ورو یې وکاږه او له شنه ټکي پیل کړه.",
         "big": "لوی {} په پیوسته لیک ولیکه ✍️", "small": "کوچنی {} په پیوسته لیک ولیکه ✍️", "word": "«{}» ({}) پرته له دې چې ګوته پورته کړې ولیکه ✍️",
         "wordOk": "شاباس! اوس همدا پر خپل کاغذ هم ولیکه ✍️", "word2": "کلمه: {} ({})",
         "lessonTitle": "{} او {} توري", "wordsTitle": "پیوسته کلمې", "wordsText": "اوس څو بشپړې کلمې پرته له دې چې قلم پورته کړې ولیکه. توري په خپلو لکیو له بل توري سره نښلي.",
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
    t = T[lang]
    sections = []
    for ch in (a, b):
        w = WORD[ch]
        sections.append({"title": f"{ch.upper()} {ch}", "text": f"{L(HOW[ch], lang)} {t['word2'].format(w[0], meaning(ch, lang))}"})
    sections.append(paper_section(lang))
    practice = []
    for ch in (a, b):
        practice += [
            trace(ch.upper(), 1, t["big"].format(ch.upper()), lang, speak=ch.upper()),
            trace(ch, 1, t["small"].format(ch), lang, speak=ch.upper()),
            trace(ch, 2, t["small"].format(ch), lang, speak=ch.upper()),
        ]
    for ch in (a, b):
        w = WORD[ch][0]
        practice.append(trace(w, 1, t["word"].format(w, meaning(ch, lang)), lang, success=t["wordOk"]))
    practice.append(paper_tf(lang))
    return {"title": t["lessonTitle"].format(a.upper(), b.upper()), "duration": t["duration"], "lead": f"✍️ {a.upper()}{a} · {b.upper()}{b}",
            "concept": [], "sections": sections, "practice": practice}


def intro_lesson(lang):
    t = T[lang]
    sections = [{"title": L(ti, lang), "text": L(tx, lang)} for ti, tx in INTRO["sections"]] + [paper_section(lang)]
    lines = t["lines"]
    practice = [
        {"type": "tf", "prompt": t["tfJoin"], **fb(lang), "answer": True},
        {"type": "mcq", "prompt": t["mcqLines"], **fb(lang), "options": [lines[1], lines[0], lines[2]], "answer": 1},
    ] + [trace(ch, 1, t["warm"].format(ch), lang, speak=ch.upper()) for ch in INTRO["warm"]] + [paper_tf(lang)]
    return {"title": L(INTRO["title"], lang), "duration": t["duration"], "lead": L(INTRO["lead"], lang), "concept": [], "sections": sections, "practice": practice}


def words_lesson(lang):
    t = T[lang]
    practice = []
    for w in FINAL_WORDS:
        practice += [trace(w, 1, t["word"].format(w, w), lang, success=t["wordOk"]), trace(w, 2, t["word"].format(w, w), lang, success=t["wordOk"])]
    practice = [q for q in practice]
    for q in practice: q["prompt"] = q["prompt"].replace(" (" + q["letter"] + ")", "")
    practice.append(paper_tf(lang))
    return {"title": t["wordsTitle"], "duration": t["duration"], "lead": "✍️ hello · Kabul · book", "concept": [],
            "sections": [{"title": t["wordsTitle"], "text": t["wordsText"]}, paper_section(lang)], "practice": practice}


LESSONS = [("cur-start", intro_lesson)] + [(f"cur-{a}{b}", (lambda a, b: lambda lang: letter_lesson(a, b, lang))(a, b)) for a, b in PAIRS] + [("cur-words", words_lesson)]
UNIT_TITLES = [
  (("شروع، و حروف A تا D", "پیل، او له A تر D توري"), ("خط پیوسته چیست، چهار خط، و حروف A، B، C و D.", "پیوسته لیک څه دی، څلور کرښې، او A، B، C او D توري.")),
  (("حروف E تا J", "له E تر J توري"), ("E، F، G، H، I و J به خط پیوسته.", "E، F، G، H، I او J په پیوسته لیک.")),
  (("حروف K تا P", "له K تر P توري"), ("K، L، M، N، O و P به خط پیوسته.", "K، L، M، N، O او P په پیوسته لیک.")),
  (("حروف Q تا V", "له Q تر V توري"), ("Q، R، S، T، U و V به خط پیوسته.", "Q، R، S، T، U او V په پیوسته لیک.")),
  (("حروف W تا Z و کلمه‌ها", "له W تر Z توري او کلمې"), ("W، X، Y و Z، و چند کلمهٔ کامل بدون برداشتن قلم.", "W، X، Y او Z، او څو بشپړې کلمې پرته له دې چې قلم پورته کړې.")),
]


def unit_letters(lessons):
    return [c for lid in lessons if lid not in ("cur-start", "cur-words") for c in lid[4:]]


def build():
    for lid, fn in LESSONS:
        for lang in LANGS:
            write(f"{ROOT}/lessons/{lid}/{lang}.json", fn(lang))
    ids = [l for l, _ in LESSONS]
    units = []
    for k, (title, desc) in enumerate(UNIT_TITLES):
        lessons = ids[k * 3:(k + 1) * 3]
        assert len(lessons) == 3
        uid = f"cur-0{k + 1}"
        units.append({"id": uid, "title": {"fa": title[0], "ps": title[1]}, "description": {"fa": desc[0], "ps": desc[1]}, "lessons": lessons})
        letters = unit_letters(lessons)
        for lang in LANGS:
            t = T[lang]
            words = [WORD[c] for c in letters][:6]
            pairs = [[w[0], w[1] if lang == "fa" else w[2]] for w in words]
            exam = [trace(c, 3, t["small"].format(c), lang, speak=c.upper()) for c in letters]
            exam.append(trace(letters[0].upper(), 2, t["big"].format(letters[0].upper()), lang, speak=letters[0].upper()))
            last = "hello" if "cur-words" in lessons else WORD[letters[-1]][0]
            exam.append(trace(last, 2, t["word"].format(last, meaning(letters[-1], lang)).replace(" (" + last + ")", "") if last == "hello" else t["word"].format(last, meaning(letters[-1], lang)), lang, success=t["wordOk"]))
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

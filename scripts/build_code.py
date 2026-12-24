"""Builds the software engineering course outline: sub-courses (introduction, web, Python, data structures, algorithms, data science, accessibility, SEO, Git and GitHub, SQL, AI for Everybody), chapters of exactly three lessons.

New lessons come from code_more_data.py; the hand-written chapters keep their own reviews and exams.
Run from the repo root: python3 scripts/build_code.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lesson_kit import build_course, read, write, lesson_json, LANGS
import code_more_data as data
import code_web_data as web
import ds_data_1 as ds1, ds_data_2 as ds2, ds_data_3 as ds3  # data science (was its own course until v0.17.8)
try:
    import code_py_data_a as pya
except ImportError:
    pya = None
try:
    import code_py_data_b as pyb
except ImportError:
    pyb = None
try:
    import code_a11y_data_a as a11ya, code_a11y_data_b as a11yb  # accessibility (v0.18)
    A11Y, A11Y_UNITS = a11ya.A11Y_A + a11yb.A11Y_B, {**a11ya.A11Y_A_UNITS, **a11yb.A11Y_B_UNITS}
except ImportError:
    A11Y, A11Y_UNITS = [], {}
try:
    import code_seo_data_a as seoa, code_seo_data_b as seob  # SEO (v0.19)
    SEO, SEO_UNITS = seoa.SEO_A + seob.SEO_B, {**seoa.SEO_A_UNITS, **seob.SEO_B_UNITS}
except ImportError:
    SEO, SEO_UNITS = [], {}
try:
    import code_git_data_a as gita, code_git_data_b as gitb  # Git and GitHub (v0.19)
    GIT, GIT_UNITS = gita.GIT_A + gitb.GIT_B, {**gita.GIT_A_UNITS, **gitb.GIT_B_UNITS}
except ImportError:
    GIT, GIT_UNITS = [], {}
try:
    import code_sql_data_a as sqla, code_sql_data_b as sqlb  # SQL and databases (v0.19)
    SQL, SQL_UNITS = sqla.SQL_A + sqlb.SQL_B, {**sqla.SQL_A_UNITS, **sqlb.SQL_B_UNITS}
except ImportError:
    SQL, SQL_UNITS = [], {}
try:
    import code_ai_data_a as aia, code_ai_data_b as aib, code_ai_data_c as aic, code_ai_data_d as aid  # AI for Everybody (v0.19)
    AI = aia.AI_A + aib.AI_B + aic.AI_C + aid.AI_D
    AI_UNITS = {**aia.AI_A_UNITS, **aib.AI_B_UNITS, **aic.AI_C_UNITS, **aid.AI_D_UNITS}
except ImportError:
    AI, AI_UNITS = [], {}

ROOT = "content/courses/code"
old = read(f"{ROOT}/course.json")
old_units = {u["id"]: u for u in old["units"]}
PY_MORE = (pya.PY_A if pya else []) + (pyb.PY_B if pyb else [])
PY_MORE_UNITS = {**(pya.PY_A_UNITS if pya else {}), **(pyb.PY_B_UNITS if pyb else {})}
specs = [s for name in ("BASICS", "PYTHON") for s in getattr(data, name, [])] + web.WEB + PY_MORE + A11Y + SEO + GIT + SQL + AI + ds1.L + ds2.L + ds3.L
new_units = {**getattr(data, "UNITS", {}), **web.WEB_UNITS, **PY_MORE_UNITS, **A11Y_UNITS, **SEO_UNITS, **GIT_UNITS, **SQL_UNITS, **AI_UNITS}  # unit id -> (title, description, lessons) for new chapters


def chapter(uid, lessons=None):
    if uid in new_units:
        t, d, ls = new_units[uid]
        return (uid, t, d, ls)
    u = old_units[uid]
    return (uid, (u["title"]["fa"], u["title"]["ps"]), (u["description"]["fa"], u["description"]["ps"]), lessons or u["lessons"])

BEGIN, MID, ADV = ("مقدماتی", "لومړنی"), ("متوسط", "منځنی"), ("پیشرفته", "پرمختللی")
# Software engineering is made of sub-courses, each a part of its own (not one line like a language course). The
# introduction comes first; Web, Python and Data structures each need it, Algorithms needs Data structures and Data
# science needs Python, Accessibility and SEO need Web; Git and GitHub and SQL need the introduction; AI for Everybody needs nothing and is open from the start. Sub-courses that are open can be taken side by side (Python and Algorithms at once).
# "aliases" are old section ids (the course was one straight line before): a learner who passed the old final of that
# section and every chapter exam here counts as having finished this sub-course.
by_sid = {sec[0]: sec for sec in web.WEB_SECTIONS + getattr(data, "PYTHON_SECTIONS", [])}
py = by_sid["python"]
SECTIONS = [
  ("intro", BEGIN, ("مقدمهٔ برنامه‌نویسی", "د پروګرام‌لیکنې پیلامه"),
   ("از اینکه برنامه چیست تا متغیر، شرط، حلقه، تابع، آرایه، متن و اشکال‌یابی.", "له دې چې پروګرام څه دی تر متغیر، شرط، حلقې، فنکشن، ارې، متن او د تېروتنو موندلو پورې."),
   [chapter("chapter-01", ["what-is-programming", "instructions-sequence", "programming-languages"])] + [chapter(f"chapter-{i:02d}") for i in range(2, 9)],
   {"requires": [], "aliases": ["basics-2"]}),
  ("web", BEGIN, ("وب", "وېب"), by_sid["web"][3], by_sid["web"][4], {"requires": ["intro"]}),
  ("python", MID, ("Python", "Python"),
   ("از اولین print تا رشته، فهرست، dict، حلقه، تابع، خطا، فایل، کتابخانه‌ها، کلاس و جنریتور؛ با پروژه.", "له لومړي print نه تر متن، لړلیک، dict، حلقې، فنکشن، تېروتنې، فایل، کتابتونونو، کلاس او جنریټر پورې؛ له پروژې سره."),
   py[4] + [chapter(u) for u in PY_MORE_UNITS], {"requires": ["intro"]}),
  ("dsa", MID, ("ساختار داده", "ډېټا جوړښتونه"),
   ("Big O، آرایه و فهرست پیوندی، پشته و صف، هش، درخت و heap.", "Big O، ارې او تړلی لړلیک، ستک او کتار، هش، ونه او heap."),
   [chapter(f"dsa-{i:02d}") for i in (1, 2, 4, 9, 10, 11)],
   {"requires": ["intro"], "aliases": ["dsa-2"]}),
  ("algo", ADV, ("الگوریتم", "الګوریتمونه"),
   ("جست‌وجو و مرتب‌سازی، بازگشت، گراف، دو اشاره‌گر، backtracking، حریصانه و برنامه‌نویسی پویا.", "لټون او ترتیب، بیا راګرځېدنه، ګراف، دوه اشاره ګر، backtracking، حریص او ډینامیک پروګرام‌لیکنه."),
   [chapter(f"dsa-{i:02d}") for i in (3, 5, 6, 7, 8, 12, 13, 14, 15, 16, 17)],
   {"requires": ["dsa"], "aliases": ["dsa-3"]}),
  ("datasci", MID, ("علم داده", "د ډېټا علم"),
   ("داده و نمودار، آمار و احتمال، NumPy و pandas، و مبانی یادگیری ماشین.", "ډېټا او ګراف، احصایه او احتمال، NumPy او pandas، او د ماشیني زده کړې بنسټونه."),
   ds1.UNITS_1 + [ds3.U10] + ds1.UNITS_2 + [ds3.U11] + ds2.UNITS_3 + [ds3.U12] + ds2.UNITS_4 + [ds3.U13],
   {"requires": ["python"]}),
] + ([("a11y", MID, ("دسترسی‌پذیری", "لاسرسی"),
   ("ساختن برنامه و صفحه‌ای که همه بتوانند به کار ببرند: WCAG، HTML معنادار، متن جایگزین، رنگ و کیبورد، ARIA و فرم، حرکت، موبایل و آزمایش.",
    "داسې پروګرام او پاڼه جوړول چې ټول یې وکاروي: WCAG، معنادار HTML، بدیل متن، رنګ او کیبورډ، ARIA او فورم، حرکت، موبایل او ازموینه."),
   [chapter(u) for u in A11Y_UNITS], {"requires": ["web"]})] if A11Y else []) + ([("seo", MID, ("SEO", "SEO"),
   ("دیده شدن در موتور جست‌وجو: کار Google، کلمهٔ کلیدی، title و محتوا، robots و sitemap و canonical، سرعت، موبایل و hreflang، JSON-LD و Open Graph، پیوند، جست‌وجوی محلی و Search Console.",
    "د لټون په انجن کې ښکارېدل: د Google کار، کلیدي کلمه، title او منځپانګه، robots، sitemap او canonical، چټکتیا، موبایل او hreflang، JSON-LD او Open Graph، لېنک، سیمه‌ییز لټون او Search Console."),
   [chapter(u) for u in SEO_UNITS], {"requires": ["web"]})] if SEO else []) + ([("git", BEGIN, ("Git و GitHub", "Git او GitHub"),
   ("کنترل نسخه با Git: commit و تاریخچه، .gitignore، شاخه و merge و تداخل، GitHub و push و pull، Pull Request و بازبینی، fork و متن‌باز، برگرداندن تغییر، tag و GitHub Actions.",
    "د Git په مرسته د نسخې کنټرول: commit او تاریخچه، .gitignore، څانګه، merge او ټکر، GitHub، push او pull، Pull Request او کتنه، fork او خلاصه سرچینه، د بدلون بېرته اړول، tag او GitHub Actions."),
   [chapter(u) for u in GIT_UNITS], {"requires": ["intro"]})] if GIT else []) + ([("sql", MID, ("SQL و پایگاه داده", "SQL او ډېټابېس"),
   ("پرسیدن از پایگاه داده با SQL: SELECT و WHERE، مرتب کردن و GROUP BY، ساختن جدول و تغییر داده، JOIN، پرسش درون پرسش، ایندکس، تراکنش، طراحی جدول، sqlite3 در Python و پرهیز از SQL injection.",
    "له ډېټابېس څخه په SQL پوښتنه: SELECT او WHERE، ترتیبول او GROUP BY، د جدول جوړول او د ډېټا بدلول، JOIN، پوښتنه د پوښتنې دننه، انډکس، لېږد، د جدول ډیزاین، په Python کې sqlite3 او له SQL injection ډډه."),
   [chapter(u) for u in SQL_UNITS], {"requires": ["intro"]})] if SQL else []) + ([("ai", BEGIN, ("هوش مصنوعی برای همه", "مصنوعي ځیرکتیا د ټولو لپاره"),
   ("بدون برنامه‌نویسی: AI چیست، چت‌بات و LLM، نوشتن prompt، AI در درس و کار، توهم و سوگیری و دیپ‌فیک، حریم خصوصی، AI که می‌بیند و می‌شنود، رزومه و اکسل، سلامت و کشاورزی، خلاقیت، agent ها، کلاهبرداری، خانواده و قانون.",
    "پرته له پروګرام‌لیکنې: AI څه ده، چټ‌باټ او LLM، د prompt لیکل، AI په زده کړه او کار کې، وهم، تعصب او ډیپ‌فېک، شخصي حریم، هغه AI چې ویني او اوري، سوانح او اکسل، روغتیا او کرنه، خلاقیت، agent ونه، درغلي، کورنۍ او قانون."),
   [chapter(u) for u in AI_UNITS], {"requires": []})] if AI else [])
keep = set(old_units) - {"chapter-01"} - set(new_units)
units, secs = build_course(ROOT, "code", ("مهندسی نرم‌افزار", "د سافټویر انجینري"), SECTIONS, specs, keep_units=keep | {"chapter-01"})

# chapter-01 keeps its hand-written review and exam; the new lesson adds its questions and one pair.
for lang in LANGS:
    p = f"{ROOT}/units/chapter-01/{lang}.json"
    f = read(p)
    l = read(f"{ROOT}/lessons/programming-languages/{lang}.json")
    prompts = {q["prompt"] for q in f["exam"]}
    for q in [l["challenge"], *l["practice"][:2]]:
        if q["prompt"] not in prompts:
            f["exam"].append({k: v for k, v in q.items() if k not in ("success", "retry", "intro")})
    c = l["concept"][0]
    if [c["term"], c["meaning"]] not in f["review"]["pairs"] and len(f["review"]["pairs"]) < 6:
        f["review"]["pairs"].append([c["term"], c["meaning"]])
    write(p, f)
print(len(specs), "generated lessons,", sum(len(u["lessons"]) for u in units), "lessons in", len(units), "chapters,", len(secs), "sections")

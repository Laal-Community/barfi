"""Builds the German course (Dari and Pashto) the same way scripts/build_en.py builds English, with the builder it
shares with Turkish (scripts/lang_course.py): generated lesson
files, course.json (CEFR sections of three-lesson chapters), every chapter's review and exam, and its more.json.

The data comes from scripts/de_data_<part>.py (format: scripts/de_SPEC.md), read in this order:
a0, a1a, a1b, a1c_a2, b1_c1. A part that does not exist yet is left out, so the course builds from whatever is there.
scripts/de_data_extra.py (optional) adds chapters: a chapter whose section id already exists joins the end of that
section; a new section is placed by its CEFR level (after the last section of the same or a lower level).
scripts/de_plurals.py (optional) gives PLURALS ("der Tisch" -> "die Tische"); a concept whose term is listed gets its
plural ("plural" in the lesson file), shown as «der Tisch, die Tische» in the app.

Run from the repo root: python3 scripts/build_de.py
"""
import importlib, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lang_course import build, prompts

PLURALS, ARTICLES = {}, {}
if os.path.exists(os.path.join(os.path.dirname(__file__), "de_plurals.py")):
    _p = importlib.import_module("de_plurals")
    PLURALS = dict(getattr(_p, "PLURALS", {}) or {}); ARTICLES = dict(getattr(_p, "ARTICLES", {}) or {})
PLURAL_BY_TERM = {k.strip().lower(): (v or "").strip() for k, v in PLURALS.items()}
ARTICLE_BY_TERM = {k.strip().lower(): v.strip().lower() for k, v in ARTICLES.items() if v and v.strip().lower() in ("der", "die", "das")}
def plural_of(term):
    """The plural of a noun with its article («die Tische»), or None when it has none listed (or is already plural)."""
    p = PLURAL_BY_TERM.get(term.strip().lower())
    if not p or p == "-" or p.lower() == term.strip().lower(): return None
    assert p.lower().startswith("die "), f"{term}: a plural takes «die»: {p}"
    return p
def noun_extra(term):
    """What the app needs to show a noun: its plural, the article of a bare noun («A – Apfel»: der), or that it is a plural."""
    out = {}
    p = plural_of(term)
    if p: out["plural"] = p
    elif PLURAL_BY_TERM.get(term.strip().lower(), "").lower() == term.strip().lower(): out["pluralOnly"] = True
    a = ARTICLE_BY_TERM.get(term.strip().lower())
    if a and not re.match(r"(?i)^(der|die|das)\s", term.strip()): out["article"] = a
    return out

ABBREV = {"z.b.", "usw.", "bzw.", "dr.", "nr.", "ca.", "u.a.", "d.h.", "hr.", "fr.", "str.", "evtl.", "ggf.", "inkl."}
T = prompts("آلمانی", "الماني", "جملهٔ آلمانی", "الماني جمله")

out = build("de", {"fa": "زبان آلمانی", "ps": "الماني ژبه"}, "de-DE", T, abbrev=ABBREV, noun_extra=noun_extra)
LESSONS, units, sections, MORE = out["lessons"], out["units"], out["sections"], out["more"]
print(f"nouns: {sum(1 for l in LESSONS for c in l[5] if plural_of(c[1]))} with a plural, {sum(1 for l in LESSONS for c in l[5] if 'article' in noun_extra(c[1]))} bare with an article")
print(f"parts {', '.join(out['used'])}: {len(LESSONS)} lessons in {len(units)} chapters, {len(sections)} sections, {sum(1 for u in units if u['id'] in MORE)} with more.json")

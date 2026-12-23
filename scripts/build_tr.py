"""Builds the Turkish course (Dari and Pashto) with the builder it shares with German (scripts/lang_course.py):
generated lesson files, course.json (CEFR sections A0 to C1 of three-lesson chapters), every chapter's review and exam,
and its more.json.

The data comes from scripts/tr_data_<part>.py (format: scripts/tr_SPEC.md, checker: scripts/tr_check.py), read in this
order: a0, a1a, a1b, a1c_a2, b1_c1. A part that does not exist yet is left out, so the course builds from whatever is
there. scripts/tr_data_extra.py (optional) adds chapters the same way as German. Turkish has no articles or plurals
to add, so concepts are written as they are.

Turkish lower case is not the default one: İ is the capital of i and I the capital of ı. Terms are compared and typed
answers stored with that rule (tr_lower), so «İstanbul» is «istanbul», never «i̇stanbul».

Run from the repo root: python3 scripts/build_tr.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lang_course import build, prompts


def tr_lower(s):
    """Lower case by the Turkish rule: İ → i, I → ı, then the rest."""
    return s.replace("İ", "i").replace("I", "ı").lower()


# Turkish abbreviations that end with a full stop but not a sentence («vb.» etc., «Dr.», «örn.» for example).
ABBREV = {"vb.", "vs.", "dr.", "örn.", "bkz.", "sn.", "prof.", "doç.", "mah.", "cad.", "sok.", "apt.", "yy.", "hz."}
T = prompts("ترکی", "ترکي", "جملهٔ ترکی", "ترکي جمله")
T["ps"]["toDe"] = "«{}» ته په ترکي کې څه وایي؟"  # owner Pashto review, Dec 23 2026

if __name__ == "__main__":
    out = build("tr", {"fa": "زبان ترکی", "ps": "ترکي ژبه"}, "tr-TR", T, abbrev=ABBREV, fill_answer=tr_lower, lower=tr_lower)
    LESSONS, units, sections, MORE = out["lessons"], out["units"], out["sections"], out["more"]
    levels = sorted({s["level"]["fa"] for s in sections})
    print(f"parts {', '.join(out['used'])}: {len(LESSONS)} lessons in {len(units)} chapters, {len(sections)} sections "
          f"({', '.join(levels)}), {sum(1 for u in units if u['id'] in MORE)} with more.json, {4 * len(LESSONS)} words")

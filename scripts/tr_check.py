"""Checks one Turkish data file against scripts/tr_SPEC.md. Usage: python3 scripts/tr_check.py scripts/tr_data_x.py"""
import importlib.util, re, sys

spec = importlib.util.spec_from_file_location("d", sys.argv[1]); d = importlib.util.module_from_spec(spec); spec.loader.exec_module(d)
ABBR = {"vb.", "vs.", "dr.", "örn.", "bkz.", "sn.", "prof.", "doç.", "mah.", "cad.", "sok.", "apt.", "yy.", "hz."}  # Turkish, as scripts/build_tr.py
def one_sentence(t):
    w = t.split(); return all(not re.search(r'[.!?]["”’)]*$', x) or x.lower() in ABBR for x in w[:-1])
err = []
lessons = {l[0]: l for l in d.LESSONS}
if len(lessons) != len(d.LESSONS): err.append("duplicate lesson ids")
listed = []
for s in d.SECTIONS:
    sid, level, a, b, c, e, chapters = s
    for ch in chapters:
        cid, *_, ls = ch
        if len(ls) != 3: err.append(f"{cid}: needs 3 lessons")
        listed += ls
        m = getattr(d, "MORE", {}).get(cid)
        if m:
            for x in m.get("sentences", []):
                if len(x["wrong"]) not in (2, 3): err.append(f"{cid}: wrong count")
                for w in x["wrong"]:
                    a1, b1 = x["text"].split(), w.split()
                    if len(a1) != len(b1) or sum(p != q for p, q in zip(a1, b1)) != 1: err.append(f"{cid}: wrong must change exactly one word: {w}")
            r = m.get("reading")
            if r:
                if not 3 <= len(r["passage"]) <= 7: err.append(f"{cid}: passage 3-7")
                if not 2 <= len(r["questions"]) <= 4: err.append(f"{cid}: 2-4 questions")
                for q in r["questions"]:
                    if not (2 <= len(q["options"]) <= 4 and 0 <= q["answer"] < len(q["options"])): err.append(f"{cid}: bad question")
if sorted(listed) != sorted(lessons): err.append(f"lessons listed vs defined differ: {set(listed) ^ set(lessons)}")
for lid, l in lessons.items():
    if len(l) != 7: err.append(f"{lid}: tuple must have 7 fields"); continue
    _, tfa, tps, lfa, lps, cs, ph = l
    if not lid.startswith("tr-"): err.append(f"{lid}: id must start tr-")
    if len(cs) != 4 or any(len(c) != 4 for c in cs): err.append(f"{lid}: 4 concepts of 4 fields"); continue
    if len({c[1].lower() for c in cs}) != 4 or len({c[2] for c in cs}) != 4 or len({c[3] for c in cs}) != 4: err.append(f"{lid}: concepts must be distinct")
    if len(ph) != 3 or any(len(p) != 3 for p in ph): err.append(f"{lid}: 3 phrases of 3 fields"); continue
    if not any(3 <= len(p[0].split()) <= 7 and one_sentence(p[0]) for p in ph): err.append(f"{lid}: needs a 3-7 word single sentence phrase")
    if any(not str(x).strip() for x in (tfa, tps, lfa, lps)): err.append(f"{lid}: empty text")
print("\n".join(err) or f"OK: {len(lessons)} lessons, {sum(len(s[6]) for s in d.SECTIONS)} chapters, {len(d.SECTIONS)} sections, {len(getattr(d,'MORE',{}))} with more")
sys.exit(1 if err else 0)

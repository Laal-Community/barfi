"""The shared builder of the language courses written as data files (German "de", Turkish "tr").

A course's data comes from scripts/<code>_data_<part>.py (format: scripts/de_SPEC.md, scripts/tr_SPEC.md), read in the
order of `parts`. A part that does not exist yet is left out, so the course builds from whatever is there.
scripts/<code>_data_extra.py (optional) adds chapters: a chapter whose section id already exists joins the end of that
section; a new section is placed by its CEFR level (after the last section of the same or a lower level).
scripts/<code>_plurals.py (optional, German only) gives PLURALS ("der Tisch" -> "die Tische") and ARTICLES.

Each build writes content/courses/<code>: the lesson files, course.json (CEFR sections of three-lesson chapters), every
chapter's review and exam, and its more.json. Run from the repo root (python3 scripts/build_de.py, scripts/build_tr.py).
"""
import hashlib, importlib, json, os, re, shutil, sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path: sys.path.insert(0, HERE)

LEVELS = ("A0", "A1", "A2", "B1", "B2", "C1", "C2")
LANGS = ("fa", "ps")


def prompts(fa_lang, ps_lang, fa_adj, ps_adj):
    """The lesson and review prompts in Dari and Pashto for a course teaching a language. `fa_lang`/`ps_lang` name the
    language after «به»/«په» (آلمانی / الماني), `fa_adj`/`ps_adj` describe a sentence (جملهٔ آلمانی / الماني جمله)."""
    return {
      "fa": {"duration": "۳ تا ۵ دقیقه", "sec": "جمله‌ها", "secText": "این جمله‌ها را بخوان و روی 🔊 بزن تا تلفظشان را بشنوی.", "exTitle": f"{fa_adj} و معنی",
             "means": "«{}» یعنی چه؟", "toDe": "«{}» به " + fa_lang + " کدام است؟", "heard": "چه شنیدی؟", "tf": "«{}» یعنی «{}».", "fill": "به " + fa_lang + " بنویس: «{}»",
             "ok": "آفرین!", "retry": "یک بار دیگر کلمه‌ها را مرور کن.", "rev": "مرور: {}", "revIntro": "کلمه‌ها را با معنی‌شان جفت کن و یک جمله بساز.", "order": "این جمله را بساز: «{}»"},
      "ps": {"duration": "۳ تر ۵ دقیقې", "sec": "جملې", "secText": "دا جملې ولوله او پر 🔊 ټک وکړه چې تلفظ یې واورې.", "exTitle": f"{ps_adj} او مانا",
             "means": "«{}» څه مانا لري؟", "toDe": "«{}» ته په " + ps_lang + " کې څه وایي؟", "heard": "څه دې واورېدل؟", "tf": "«{}» یعنې «{}».", "fill": "په " + ps_lang + " یې ولیکه: «{}»",
             "ok": "آفرین!", "retry": "یو ځل بیا کلمې وګوره.", "rev": "بیاکتنه: {}", "revIntro": "کلمې له خپلو ماناوو سره جوړې کړه او یوه جمله جوړه کړه.", "order": "دا جمله جوړه کړه: «{}»"},
    }


def rot(seed, n):
    return int(hashlib.md5(seed.encode()).hexdigest(), 16) % n


def mcq(prompt, options, answer_idx, seed, extra=None, feedback=None):
    # move the right answer to a stable pseudo-random place
    right = options[answer_idx]
    others = [o for i, o in enumerate(options) if i != answer_idx]
    pos = rot(seed, len(options))
    opts = others[:pos] + [right] + others[pos:]
    q = {"type": "mcq", "prompt": prompt}
    if feedback: q.update(feedback)
    if extra: q.update(extra)
    q["options"] = opts; q["answer"] = pos
    return q


def write(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2); f.write("\n")


def merge_sections(sections, extra):
    """Chapters of a section id that exists join that section; a new section goes after the last one of its level or lower."""
    for sec in extra:
        sec = list(sec)
        hit = next((s for s in sections if s[0] == sec[0]), None)
        if hit:
            hit[6] = list(hit[6]) + list(sec[6]); continue
        rank = LEVELS.index(sec[1]) if sec[1] in LEVELS else len(LEVELS)
        at = 0
        for i, s in enumerate(sections):
            if (LEVELS.index(s[1]) if s[1] in LEVELS else len(LEVELS)) <= rank: at = i + 1
        sections.insert(at, sec)
    return sections


def check_more(cid, m):
    """The same rules as scripts/<code>_check.py: each wrong sentence changes exactly one word; a short text with 2-4 questions."""
    for x in m.get("sentences", []):
        assert 2 <= len(x["wrong"]) <= 3, f"{cid}: 2 or 3 wrong versions"
        for w in x["wrong"]:
            a, b = x["text"].split(), w.split()
            assert len(a) == len(b) and sum(p != q for p, q in zip(a, b)) == 1, f"{cid}: wrong must change exactly one word: {w}"
    r = m.get("reading")
    if r:
        assert 3 <= len(r["passage"]) <= 7, f"{cid}: passage of 3-7 sentences"
        assert 2 <= len(r["questions"]) <= 4, f"{cid}: 2-4 questions"
        for q in r["questions"]:
            assert 2 <= len(q["options"]) <= 4 and 0 <= q["answer"] < len(q["options"]), f"{cid}: bad question"


def load(code, parts):
    """SECTIONS, LESSONS, MORE and the parts used, from scripts/<code>_data_<part>.py and the optional _extra."""
    sections, lessons, more, used = [], [], {}, []
    for part in parts:
        if not os.path.exists(os.path.join(HERE, f"{code}_data_{part}.py")): continue
        m = importlib.import_module(f"{code}_data_{part}")
        sections += list(m.SECTIONS); lessons += list(m.LESSONS); more.update(getattr(m, "MORE", {}) or {})
        used.append(part)
    sections = [list(s) for s in sections]
    if os.path.exists(os.path.join(HERE, f"{code}_data_extra.py")):
        m = importlib.import_module(f"{code}_data_extra")
        sections = merge_sections(sections, getattr(m, "SECTIONS", []) or [])
        lessons += list(getattr(m, "LESSONS", []) or []); more.update(getattr(m, "MORE", {}) or {})
        used.append("extra")
    return sections, lessons, more, used


def build(code, name, speech, texts, parts=("a0", "a1a", "a1b", "a1c_a2", "b1_c1"), abbrev=(), noun_extra=None,
          fill_answer=str.lower, lower=str.lower, root=None):
    """Builds content/courses/<code>. `noun_extra(term)` adds fields to a concept (German plurals and articles);
    `fill_answer(term)` is a typed answer as stored; `lower(text)` lower-cases in the course's language."""
    SECTIONS, LESSONS, MORE, USED = load(code, parts)
    if not SECTIONS: sys.exit(f"no {code} data: add scripts/{code}_data_<part>.py (see scripts/{code}_SPEC.md)")
    ROOT = root or f"content/courses/{code}"
    T = texts
    ABBREV = set(abbrev)
    extra = noun_extra or (lambda term: {})

    def one_sentence(text):
        """A word-order item is one sentence: no word but the last ends with . ! ? (abbreviations aside)."""
        w = text.split()
        return all(not re.search(r'[.!?]["”’“)]*$', x) or lower(x) in ABBREV for x in w[:-1])

    def lesson_json(spec, lang):
        lid, tfa, tps, lfa, lps, concepts, phrases = spec
        t = T[lang]; i = 0 if lang == "fa" else 1
        c = [{"emoji": e, "term": w, "meaning": (fa, ps)[i], **extra(w)} for e, w, fa, ps in concepts]
        ph = [{"text": w, "meaning": (fa, ps)[i]} for w, fa, ps in phrases]
        meanings = [x["meaning"] for x in c]; terms = [x["term"] for x in c]
        assert len(c) == 4 and len(ph) == 3, f"{lid}: needs 4 concepts and 3 phrases"
        assert len(set(meanings)) == 4 and len(set(lower(t_) for t_ in terms)) == 4, lid
        fb = {"success": t["ok"], "retry": t["retry"]}
        return {
          "title": (tfa, tps)[i], "duration": t["duration"], "lead": (lfa, lps)[i],
          "concept": c,
          "sections": [{"title": t["sec"], "text": t["secText"], "exampleTitle": t["exTitle"], "phrases": ph}],
          "challenge": mcq(t["means"].format(terms[0]), [meanings[0], meanings[1], meanings[2]], 0, lid + "c", feedback=fb),
          "practice": [
            mcq(t["toDe"].format(meanings[1]), [terms[1], terms[2], terms[3]], 0, lid + "p0", feedback=fb),
            mcq(t["heard"], [meanings[3], meanings[0], meanings[1]], 0, lid + "p1", extra={"speak": terms[3]}, feedback=fb),
            {"type": "tf", "prompt": t["tf"].format(ph[0]["text"], ph[1]["meaning"]), **fb, "speak": ph[0]["text"], "answer": False},
            {"type": "tf", "prompt": t["tf"].format(ph[2]["text"], ph[2]["meaning"]), **fb, "speak": ph[2]["text"], "answer": True},
            {"type": "fill", "prompt": t["fill"].format(meanings[2]), **fb, "answer": [fill_answer(terms[2])]},
          ],
        }

    # 0. start clean: lessons, units and more.json are all generated here
    for d in ("lessons", "units"):
        shutil.rmtree(f"{ROOT}/{d}", ignore_errors=True)

    # 1. lessons
    ids = [l[0] for l in LESSONS]
    dup = {x for x in ids if ids.count(x) > 1}
    assert not dup, f"duplicate lesson ids: {dup}"
    for spec in LESSONS:
        assert spec[0].startswith(f"{code}-"), f"{spec[0]}: lesson ids start with {code}-"
        for lang in LANGS:
            write(f"{ROOT}/lessons/{spec[0]}/{lang}.json", lesson_json(spec, lang))
    lessons = {spec[0]: {lang: lesson_json(spec, lang) for lang in LANGS} for spec in LESSONS}

    # 2. course.json
    units, sections = [], []
    for sid, level, sfa, sps, dfa, dps, chapters in SECTIONS:
        sections.append({"id": sid, "level": {"fa": level, "ps": level}, "title": {"fa": sfa, "ps": sps}, "description": {"fa": dfa, "ps": dps}, "units": [c[0] for c in chapters]})
        for cid, cfa, cps, cdfa, cdps, ls in chapters:
            assert len(ls) == 3, f"{cid} must have exactly three lessons"
            units.append({"id": cid, "title": {"fa": cfa, "ps": cps}, "description": {"fa": cdfa, "ps": cdps}, "lessons": ls})
    listed = [l for u in units for l in u["lessons"]]
    assert sorted(listed) == sorted(ids), set(listed) ^ set(ids)
    assert len({s["id"] for s in sections}) == len(sections), "duplicate section ids"
    assert len({u["id"] for u in units}) == len(units), "duplicate chapter ids"
    write(f"{ROOT}/course.json", {"id": code, "name": name, "speech": speech, "sections": sections, "units": units})

    # 3. review and exam for every chapter, and its sentence and reading material
    for u in units:
        for lang in LANGS:
            t = T[lang]
            ls = [lessons[l][lang] for l in u["lessons"]]
            pairs, seen_t, seen_m = [], set(), set()
            for k in (0, 1):
                for l in ls:
                    if len(pairs) >= 6 or (k == 1 and len(pairs) >= 4): break
                    c = l["concept"][k]
                    a, b = c["term"].strip(), c["meaning"].strip()
                    if lower(a) in seen_t or b.lower() in seen_m or lower(a) == b.lower(): continue
                    seen_t.add(lower(a)); seen_m.add(b.lower()); pairs.append([a, b])
            phrases = [p for l in reversed(ls) for s in l["sections"] for p in s.get("phrases", [])]
            ph = next((p for p in phrases if 3 <= len(p["text"].split()) <= 7 and one_sentence(p["text"]) and p["meaning"].strip()), None)
            assert ph, f"{u['id']}: needs one 3-7 word sentence for the word-order review"
            exam = []
            for n, (lid, l) in enumerate(zip(u["lessons"], ls)):
                c = l["concept"]
                m = [x["meaning"] for x in c]; tr = [x["term"] for x in c]
                exam.append(mcq(t["means"].format(tr[1]), [m[1], m[2], m[3]], 0, f"{u['id']}{lid}a", extra={"speak": tr[1]}))
                if n % 2 == 0 or len(ls) <= 3:
                    exam.append(mcq(t["toDe"].format(m[3]), [tr[3], tr[0], tr[2]], 0, f"{u['id']}{lid}b"))
            last = ls[-1]["sections"][0]["phrases"]
            exam.append({"type": "tf", "prompt": t["tf"].format(last[1]["text"], last[1]["meaning"]), "speak": last[1]["text"], "answer": True})
            first = ls[0]["sections"][0]["phrases"]
            exam.append({"type": "tf", "prompt": t["tf"].format(first[0]["text"], first[2]["meaning"]), "speak": first[0]["text"], "answer": False})
            fc = ls[len(ls) // 2]["concept"][0]
            exam.append({"type": "fill", "prompt": t["fill"].format(fc["meaning"]), "answer": [fill_answer(fc["term"])]})
            write(f"{ROOT}/units/{u['id']}/{lang}.json", {
              "review": {"title": t["rev"].format(u["title"][lang]), "intro": t["revIntro"], "pairs": pairs,
                         "orderTitle": t["order"].format(ph["meaning"]), "order": ph["text"].split()},
              "exam": exam,
            })
        if u["id"] in MORE:
            check_more(u["id"], MORE[u["id"]])
            write(f"{ROOT}/units/{u['id']}/more.json", MORE[u["id"]])
    unknown = set(MORE) - {u["id"] for u in units}
    assert not unknown, f"more.json for chapters not in the course: {unknown}"
    return {"lessons": LESSONS, "units": units, "sections": sections, "more": MORE, "used": USED}

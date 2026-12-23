# Turkish course data spec (branch feat/turkish-course)

The Turkish course mirrors (exactly like the Turkish course, scripts/de_data_*.py) the English course exactly (see scripts/build_en.py, scripts/en_course.py,
scripts/en_a1_data.py, scripts/en_more_data.py, scripts/en_c1_data.py and content/courses/en/units/*/more.json).
Learners speak Dari (fa) or Pashto (ps). Course id: `tr`. Lesson ids start `tr-`, chapter ids `tr-..`.

Each writer creates ONE python file `scripts/tr_data_<part>.py` exporting:

```python
SECTIONS = [  # same tuple shape as en_course.SECTIONS
  (section_id, level, fa_title, ps_title, fa_desc, ps_desc, [
     (chapter_id, fa_title, ps_title, fa_desc, ps_desc, [lesson_id1, lesson_id2, lesson_id3]),  # EXACTLY 3 lessons
  ]),
]
LESSONS = [  # same tuple shape as en_a1_data.LESSONS
  (lesson_id, fa_title, ps_title, fa_lead, ps_lead,
   [(emoji, Turkish, fa, ps)] * 4,        # EXACTLY 4 concepts; 4 distinct Turkish terms (case-insensitive) and 4 distinct fa meanings
   [(Turkish sentence, fa, ps)] * 3),     # EXACTLY 3 phrases
]
MORE = {  # chapter_id -> same shape as content/courses/en/units/*/more.json (UnitMoreSchema in src/content/schema.ts)
  chapter_id: {
    "sentences": [{"text": Turkish, "meaning": {"fa":..., "ps":...}, "wrong": [Turkish, Turkish]}],  # 3 items; each wrong version changes EXACTLY ONE word
    "reading": {"passage": [Turkish sentences, 3-7], "questions": [{"prompt": Turkish, "options": [Turkish 2-4], "answer": idx}] 2-4},
  },
}
```

Rules
- Turkish has no articles or gender; write words in normal Turkish case (lowercase except proper nouns and sentence starts). Use correct Turkish letters ç ğ ı İ ö ş ü. Fill answers are checked case-insensitively (Turkish-aware İ/i, I/ı).
- At least one phrase per lesson must be one sentence of 3 to 7 words (used for the word-order review).
- Turkish terms within a lesson must be distinct from each other; fa meanings distinct; ps meanings distinct.
- Level by CEFR (the official Yunus Emre Enstitüsü "Türkçe Öğretimi Ortak Metni" (CEFR-based Turkish curriculum) and its level word lists, plus the TYS (Türkçe Yeterlik Sınavı) exam themes). All wording original. Never name other language-learning apps.
- Afghan context in examples (Kabul, Herat, names like Farid, Zahra, Saad, Gulnaz, Zaid, Aida, Barfi), plus Turkish context (İstanbul, Ankara, İzmir).
- Dari: Afghan Dari wording (e.g. «تشناب», «موتر», «مکتب», «شاگرد», «داکتر»), not Iranian Persian. Pashto: standard Afghan Pashto; it will be native-reviewed later, do your best.
- Grammar lessons explain Turkish specifics in the lead (vowel harmony, suffixes and their order, -dı/-miş past, -iyor present, cases -i/-e/-de/-den, possessive suffixes, sen/siz, verb at the end, -ecek future, conditional -se, passive -il, participles -en/-dik...).
- Validate: `python3 scripts/tr_check.py scripts/tr_data_<part>.py` (written by the engineer; if missing, at least import the file and assert the counts above).

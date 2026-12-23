# German course data spec (branch feat/german-course)

The German course mirrors the English course exactly (see scripts/build_en.py, scripts/en_course.py,
scripts/en_a1_data.py, scripts/en_more_data.py, scripts/en_c1_data.py and content/courses/en/units/*/more.json).
Learners speak Dari (fa) or Pashto (ps). Course id: `de`. Lesson ids start `de-`, chapter ids `de-..`.

Each writer creates ONE python file `scripts/de_data_<part>.py` exporting:

```python
SECTIONS = [  # same tuple shape as en_course.SECTIONS
  (section_id, level, fa_title, ps_title, fa_desc, ps_desc, [
     (chapter_id, fa_title, ps_title, fa_desc, ps_desc, [lesson_id1, lesson_id2, lesson_id3]),  # EXACTLY 3 lessons
  ]),
]
LESSONS = [  # same tuple shape as en_a1_data.LESSONS
  (lesson_id, fa_title, ps_title, fa_lead, ps_lead,
   [(emoji, German, fa, ps)] * 4,        # EXACTLY 4 concepts; 4 distinct German terms (case-insensitive) and 4 distinct fa meanings
   [(German sentence, fa, ps)] * 3),     # EXACTLY 3 phrases
]
MORE = {  # chapter_id -> same shape as content/courses/en/units/*/more.json (UnitMoreSchema in src/content/schema.ts)
  chapter_id: {
    "sentences": [{"text": German, "meaning": {"fa":..., "ps":...}, "wrong": [German, German]}],  # 3 items; each wrong version changes EXACTLY ONE word
    "reading": {"passage": [German sentences, 3-7], "questions": [{"prompt": German, "options": [German 2-4], "answer": idx}] 2-4},
  },
}
```

Rules
- Nouns keep their German capital letter and article in concepts where useful ("der Tisch"). Fill answers are checked case-insensitively.
- At least one phrase per lesson must be one sentence of 3 to 7 words (used for the word-order review).
- German terms within a lesson must be distinct from each other; fa meanings distinct; ps meanings distinct.
- Level by CEFR (Goethe-Institut A1–C1 descriptors / Profile Deutsch). All wording original. Never name other language-learning apps.
- Afghan context in examples (Kabul, Herat, names like Farid, Zahra, Saad, Gulnaz, Zaid, Aida, Barfi), plus German context (Berlin, Hamburg).
- Dari: Afghan Dari wording (e.g. «تشناب», «موتر», «مکتب», «شاگرد», «داکتر»), not Iranian Persian. Pashto: standard Afghan Pashto; it will be native-reviewed later, do your best.
- Grammar lessons explain German specifics in the lead (der/die/das, du/Sie, verb second, Akkusativ/Dativ, Perfekt, separable verbs, Nebensatz verb last, Konjunktiv II, Passiv...).
- Validate: `python3 scripts/de_check.py scripts/de_data_<part>.py` (written by the engineer; if missing, at least import the file and assert the counts above).

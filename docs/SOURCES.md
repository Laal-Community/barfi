# Sources for Barfi lessons

Barfi's lessons are written from scratch in Persian (Dari) and Pashto. The references below decide **what**
is taught and **in which order** (levels, topics, vocabulary); no text, example or exercise is copied from
them. Exercises are original and are checked by `src/content/solvable.test.ts` and `src/content/content.test.ts`.

## English (sections by CEFR level)
- Council of Europe, *Common European Framework of Reference for Languages (CEFR)*, global scale and
  self-assessment descriptors: <https://www.coe.int/en/web/common-european-framework-reference-languages>
  (decides what each section A1, A2, B1, B2 asks the learner to do).
- Cambridge English, *English Vocabulary Profile*: <https://www.englishprofile.org/wordlists/evp>
  (used to check that each word is taught at or near its CEFR level).
- British Council, *LearnEnglish* grammar and vocabulary by level: <https://learnenglish.britishcouncil.org/>
  (topic order: greetings, family, daily routine, past and future, and so on).
- For C1 (sections C1 · fluent and flexible, C1 · academic and professional): the CEFR *Companion Volume* (2020) C1
  descriptors for spoken interaction, written production and mediation:
  <https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-companion-volume>;
  the *English Vocabulary Profile* C1 entries (for example arguably, consensus, hypothesis, accountability);
  and British Council *LearnEnglish* C1 grammar (inversion, mixed conditionals, participle clauses, cleft sentences):
  <https://learnenglish.britishcouncil.org/grammar/c1-grammar>.

## Programming
- MDN Web Docs, *Learn web development*: <https://developer.mozilla.org/en-US/docs/Learn>
- Python Software Foundation, *The Python Tutorial*: <https://docs.python.org/3/tutorial/>
- Harvard CS50, *Introduction to Computer Science*: <https://cs50.harvard.edu/x/>
- freeCodeCamp curriculum: <https://www.freecodecamp.org/learn> (Responsive Web Design and JavaScript Algorithms and
  Data Structures decide the order of the web section: HTML, CSS, JavaScript, then JavaScript in the page).
- MDN Web Docs, *HTML basics*, *CSS basics*, *The box model*, *Flexbox*, *Media queries*, *JavaScript first steps*,
  *Introduction to events* and *Manipulating documents (DOM)*: <https://developer.mozilla.org/en-US/docs/Learn_web_development/Core>

## German (sections by CEFR level, A0 to C1)
- Council of Europe, *Common European Framework of Reference for Languages (CEFR)* and its *Companion Volume* (2020):
  <https://www.coe.int/en/web/common-european-framework-reference-languages> (decides what each section asks the learner to do).
- Goethe-Institut, exam descriptions and word lists for *Start Deutsch 1* (A1), *Goethe-Zertifikat A2* and *B1*:
  <https://www.goethe.de/de/spr/kup/prf.html> (used to check that each word is taught at or near its level).
- *Profile Deutsch* (Glaboniat, Müller, Rusch, Schmitz, Wertenschlag), the reference of CEFR-levelled German
  vocabulary and grammar (topic and grammar order: articles, du/Sie, verb second, Akkusativ and Dativ, Perfekt,
  separable verbs, subordinate clauses, Konjunktiv II, Passiv).

## Turkish (sections by CEFR level, A0 to C1)
- Council of Europe, *CEFR* and its *Companion Volume* (2020), as for German.
- Yunus Emre Enstitüsü, *Türkçe Öğretimi Ortak Metni* (the CEFR-based curriculum for teaching Turkish as a foreign
  language) and its level word lists: what each section asks and at which level a word is taught.
- Yunus Emre Enstitüsü, *Türkçe Yeterlik Sınavı (TYS)*: its themes and its four skills (Okuma, Dinleme, Yazma,
  Konuşma). The app's TYS-style practice exams are practice only and are never called official.

## How lessons are built
- English lessons: `scripts/build_en.py` (course outline in `scripts/en_course.py`, lesson data in
  `scripts/en_a1_data.py`, `scripts/en_more_data.py` and `scripts/en_c1_data.py` for C1).
- Programming: `scripts/build_code.py` with `scripts/code_more_data.py` and `scripts/code_web_data.py` (web section); hand-written chapters keep their own files.
- German: `scripts/build_de.py` with `scripts/de_data_a0.py`, `de_data_a1a.py`, `de_data_a1b.py`, `de_data_a1c_a2.py`
  and `de_data_b1_c1.py` (format in `scripts/de_SPEC.md`, checked by `scripts/de_check.py`). Built the same way as
  English: lessons, reviews, exams and each chapter's sentence and reading material (`more.json`).
- Turkish: `scripts/build_tr.py` with `scripts/tr_data_a0.py`, `tr_data_a1a.py`, `tr_data_a1b.py`, `tr_data_a1c_a2.py`
  and `tr_data_b1_c1.py` (format in `scripts/tr_SPEC.md`, checked by `scripts/tr_check.py`). German and Turkish share
  one builder, `scripts/lang_course.py`.
- English alphabet for children: `scripts/build_abc.py` with `scripts/abc_data.py` (one picture word per letter,
  look-alike letters, letter names that rhyme). Written for children under 6: one letter per lesson, letters and
  pictures only (nothing to read, type or translate), with finger tracing; the picture words are everyday objects
  and animals shown with emoji. Letter stroke order (`src/lib/strokes.ts`) follows the usual way children are taught
  to print: top to bottom, left to right, round letters starting at the top.
- Every chapter has exactly three lessons, then a review and an exam; every section ends with a final exam (the
  children's alphabet has one lesson per letter, four or five letters to a unit, and a play lesson to close it).

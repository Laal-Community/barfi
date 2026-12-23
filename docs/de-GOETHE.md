# German course (A0–A2) and the Goethe-Institut curriculum

This note records how the Barfi German course data (`scripts/de_data_a0.py`, `de_data_a1a.py`, `de_data_a1b.py`,
`de_data_a1c_a2.py`) was checked against the official Goethe-Institut word lists and theme inventories.
All course wording is our own; the official lists were used only as a reference for which words and themes belong
to each level.

## Sources (goethe.de)

| Document | URL |
|---|---|
| Goethe-Zertifikat A1: Start Deutsch 1 — Wortliste | https://www.goethe.de/pro/relaunch/prf/de/A1_SD1_Wortliste_02.pdf |
| Goethe-Zertifikat A2 — Wortliste (2016) | https://www.goethe.de/pro/relaunch/prf/de/Goethe-Zertifikat_A2_Wortliste.pdf |
| Goethe-Zertifikat A1: Start Deutsch 1 — Prüfungsziele, Testbeschreibung (4. Aufl. 2022), theme inventory p. 76 | https://www.goethe.de/pro/relaunch/prf/de/Pruefungsziele_Testbeschreibung_A1_SD1.pdf |
| Start Deutsch 1/2 — Prüfungsziele, Testbeschreibung, theme inventory for A1–A2 pp. 139–140 | https://www.goethe.de/pro/relaunch/prf/de/Pruefungsziele_Testbeschreibung_A2_SD2.pdf |
| Download page listing the A1 documents | https://www.goethe.de/ins/de/de/prf/prf/gzsd1/inf.html |

The handbook for the current Goethe-Zertifikat A2 (Hueber, ISBN 978-3-19-051868-5) is not online; its word list is
(row 2 above). Its themes are the same A1–A2 inventory printed in the Start Deutsch handbook (row 4).

### Official themes (Themen)
- **A1 (Start Deutsch 1):** Person · Wohnen · Umwelt (Pflanzen, Tiere, Klima/Wetter) · Reisen/Verkehr ·
  Essen/Trinken · Einkaufen/Gebrauchsartikel · Dienstleistungen (Post, Telekommunikation, Banken, Polizei) ·
  Erziehung/Ausbildung/Lernen · Arbeit/Beruf · Freizeit/Unterhaltung.
- **A2 adds:** Menschlicher Körper/Gesundheit · Miete/Wohnungswechsel · Versicherungen, konsularische Vertretung ·
  Studium, berufliche Ausbildung, Prüfungen · Lohn/Gehalt, Arbeitszeit · kulturelle Veranstaltungen, Feste.

## Coverage: theme → chapters

| Goethe theme | Chapters (lessons) |
|---|---|
| Person: Name, Herkunft, Alter, Adresse, Telefon, Familienstand | de-a0-06, de-a1-01, de-a1-02 (de-countries, **de-spell: Vorname, Familienname, Adresse, Telefonnummer**), de-a1-05 (de-age), de-a1-06 (verheiratet) |
| Familie / persönliche Beziehungen | de-a0-07, de-a1-06 |
| Wohnen: Räume, Möbel, Haushalt | de-a0-08, de-a1-07 |
| Wohnen: Miete, Wohnungswechsel (A2) | **de-a2-04 (de-wohnung: Wohnung, Miete, Vermieter, umziehen)** |
| Umwelt: Tiere, Pflanzen, Klima/Wetter | de-a0-11 (**de-a0-natur, de-a0-wetter**), de-a1-15 (de-weather), de-a1-16 (**de-klima**), de-a1-17 (**de-tiere**) |
| Essen/Trinken, Mahlzeiten, Lokale | de-a0-10, de-a1-09, de-a1-10, de-a2-05 (de-im-restaurant) |
| Einkaufen: Geschäfte, Preis/Bezahlen, Kleidung | de-a1-10 (de-shopping), de-a1-15, de-a2-05 (de-preise) |
| Dienstleistungen: Post, Banken, Polizei | **de-a1-18 (de-post-bank)** |
| Dienstleistungen: Telekommunikation | de-a1-24 (de-telefon), de-a1-25 |
| Behörde: Formular, Anmeldung, Ausweis (A2) | **de-a2-05 (de-amt)** |
| Reisen/Verkehr: Verkehrsmittel, Reisen, Gepäck, Unterkunft | de-a1-19, de-a2-06 (de-hotel) |
| Erziehung/Ausbildung/Lernen: Schule, Sprachen lernen | de-a0-12, de-a1-08 |
| Arbeit/Beruf: Berufe, Arbeitsplatz | de-a1-20 |
| Arbeit/Beruf: Ausbildung, Stelle, Gehalt, Bewerbung (A2) | **de-a2-02 (de-beruf)** |
| Freizeit: Interessen, Sport, Fernsehen, Internet | de-a1-22, de-a1-24 (de-wochenende), de-a1-25, de-a2-01 (fernsehen) |
| Gesellige Anlässe / Feste, Einladungen | de-a2-04 (de-einladen) |
| Zeit: Tage, Monate, Uhrzeit | de-a1-11 |
| Termine | de-a2-04 (de-termin) |
| Körper / Gesundheit / Arzt | de-a0-13, de-a1-14, de-a2-06 (de-gesundheit, de-sollen) |

Bold = added or rewritten in this alignment. Still only thin or not covered: Kinderbetreuung, Studium/Prüfungen,
Versicherungen, konsularische Vertretung, Unfall (A2 sub-themes; candidates for later A2/B1 chapters).

## Word-list coverage

Method (`goethe_check.py`, kept outside the repo): every word printed in the two official word-list PDFs (head
words, inventories such as numbers, colours, school subjects, and the example sentences) forms the lexicon. A word
counts as on-list if it, a simple base form of it (inflection or Perfekt participle stripped), a feminine -in form
or a compound of two list words is in the lexicon — the Goethe lists themselves leave out words that follow from
word formation. Allowed beyond the lists: proper nouns (Afghanistan, Kabul, Herat, Berlin, Hamburg, learner
names and surnames), Afghan dishes (Kabuli Palau, Mantu) and the context words Kricket and Moschee (phrases only),
plus Xylofon and Yoga as the only picture words for the letters X and Y.

A0 and A1 are checked against the A1 list; A2 chapters against A1 + A2.

| Level | Concept terms | On the A1 list | On A1 + A2 lists | Phrase / reading words on the level's list |
|---|---|---|---|---|
| A0 | 156 | 131 (84.0%) | 156 (100%) | 443 / 468 (94.7%) A1 list; 100% A1+A2 |
| A1 | 300 | 275 (91.7%) | 300 (100%) | 1532 / 1595 (96.1%) A1 list; 100% A1+A2 |
| A2 | 72 | — | 72 (100%) | 616 / 616 (100%) |

Before the alignment (first pass of the same check): A0 68.6% A1-list / 83.3% A1+A2; A1 84.0% / 92.0%;
A2 93.1%.

The remaining A0/A1 concept terms that are on the A2 list but not the A1 list are everyday nouns the A1 list
simply does not print (e.g. Katze, Stuhl, Teller, Hose, Hemd, Musik, Krankenhaus, colour words rosa/lila/bunt,
computer words Datei/Bildschirm/speichern); they were kept because their topics need them.

## Changes made

- **A0:** alphabet picture words that are on neither list were replaced with listed words (Auto, Dorf, Garten,
  Internet, Kaffee, Milch, Name, Pass, Qualität, Zug, Käse, Brief, Stadt); Joghurt → Butter; Traube/Melone →
  Birne/Orange; Stift → Kugelschreiber. Chapter de-a0-11 (farm/wild animals) became “animals, nature, weather”:
  de-bauernhof → **de-a0-natur** (Tier, Pferd, Baum, Blume), de-wildtiere → **de-a0-wetter** (Sonne, Regen, Wind, kalt).
- **A1 part 1:** so lala → es geht; de-spell (Alphabet/Umlaut) now covers the form-filling items of Person
  (Vorname, Familienname, Adresse, buchstabieren, Telefonnummer); Stift → Kugelschreiber; die Stifte/Stühle →
  die Äpfel/Häuser; Mathe/Erdkunde → Mathematik/Englisch; a phrase with verheiratet (Familienstand).
- **A1 part 2:** Traube → Obst; Zwiebel/Karotte → Gemüse/Salat; wütend → böse; Tablette → Medikament;
  Schal → Mantel; lecker/Gute Besserung/blühen removed from phrases; de-wild-animals → **de-klima** (Grad, Wind,
  warm, Wolke); de-farm → **de-tiere** (Tier, Hund, Katze, Pferd); chapter de-a1-17 retitled; MORE readings updated.
- **A1 part 3:** de-city → **de-post-bank** (Post, Briefmarke, Bank, Polizei; Konto in a phrase); de-places now
  has Krankenhaus; Ingenieurin → Verkäuferin; Besprechung → Kollege; Kricket → Sport (Kricket kept in a phrase);
  Volleyball → Spiel; Tastatur/Maus/WLAN/App → drucken/Datei/online/Seite.
- **A2:** de-perfekt-q → **de-beruf** (Ausbildung, Stelle, Gehalt, Bewerbung, told in Perfekt);
  schlank/lockig → Haare/hübsch; zusagen/absagen → Einladung/leider; de-plaene → **de-wohnung** (Wohnung,
  Miete, Vermieter, umziehen); de-mengen → **de-amt** (Formular, ausfüllen, unterschreiben, Ausweis);
  danach → dann, Hafen, inklusive and lecker removed; chapter titles of de-a2-02/04/05 and the section text updated.

### Lesson ids renamed (chapter lists updated in the same file)
de-bauernhof → de-a0-natur · de-wildtiere → de-a0-wetter · de-wild-animals → de-klima · de-farm → de-tiere ·
de-city → de-post-bank · de-perfekt-q → de-beruf · de-plaene → de-wohnung · de-mengen → de-amt.
All other ids are unchanged. `content/courses/de/` still holds the old ids until `python3 scripts/build_de.py` is run.

## B1–C1 sources
- B1 Wortliste: https://www.goethe.de/pro/relaunch/prf/de/Goethe-Zertifikat_B1_Wortliste.pdf
- B2 Prüfungsziele: https://www.goethe.de/pro/relaunch/prf/de/Pruefungsziele_Testbeschreibung_B2.pdf
- C1 Handbuch (2024): https://www.goethe.de/pro/relaunch/prf/de/Handbuch_Pruefungsziele_Testbeschreibung_C1.pdf

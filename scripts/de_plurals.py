# Plurals (with article) for the noun concept terms of the German course (scripts/de_data_*.py, LESSONS
# concepts, index 1 of each concept tuple). Keys are the exact concept term strings as they appear.
#
# Sources: primary = official Goethe-Institut word lists (Goethe-Zertifikat A1 Start Deutsch 1 Wortliste and
# Goethe-Zertifikat A2 Wortliste, which print plural endings such as "der Tisch, -e" and mark "(Sg.)" / "(Pl.)").
# Where a word is not in those lists or has no ending printed (e.g. months, seasons, B1-C1 words): standard
# Duden plurals.
#
# Values:
#   "die Tische"  plural with article
#   None          no plural in use (Goethe "(Sg.)" or Duden "ohne Plural"/"Plural selten"), e.g. die Milch, das Obst
#   same string   the term is already a plural (die Bücher, die Schuhe, die Kopfschmerzen ...)
# Phrases that only contain a noun inside a clause or idiom ("im Haus", "nach Hause", "die Grafik zeigt",
# "Schwein haben", "Guten Morgen", "Entschuldigung" as "excuse me") are not included.

PLURALS = {
    # --- A0 picture words for the letters ("A – Apfel"): bare nouns, article in ARTICLES ---
    "A – Apfel": "die Äpfel",
    "B – Ball": "die Bälle",
    "C – Computer": "die Computer",
    "A – Auto": "die Autos",
    "D – Dorf": "die Dörfer",
    "E – Ei": "die Eier",
    "F – Fisch": "die Fische",
    "F – Fenster": "die Fenster",
    "G – Garten": "die Gärten",
    "H – Haus": "die Häuser",
    "I – Internet": None,
    "H – Hand": "die Hände",
    "J – Junge": "die Jungen",
    "K – Katze": "die Katzen",
    "L – Lampe": "die Lampen",
    "K – Kaffee": "die Kaffees",
    "M – Milch": None,
    "N – Name": "die Namen",
    "O – Orange": "die Orangen",
    "M – Mutter": "die Mütter",
    "P – Pass": "die Pässe",
    "Q – Qualität": "die Qualitäten",
    "R – Rose": "die Rosen",
    "R – Regen": None,
    "S – Sonne": "die Sonnen",
    "T – Tee": "die Tees",
    "U – Uhr": "die Uhren",
    "S – Salz": "die Salze",
    "V – Vogel": "die Vögel",
    "V – Vater": "die Väter",
    "W – Wasser": None,
    "W – Wolke": "die Wolken",
    "X – Xylofon": "die Xylofone",
    "Y – Yoga": None,
    "Z – Zug": "die Züge",
    "Z – Zahn": "die Zähne",
    "ä – Käse": None,
    "ö – Öl": "die Öle",
    "ü – Tür": "die Türen",
    "ß – Straße": "die Straßen",
    "ei – Eis": None,
    "ie – Brief": "die Briefe",
    "eu – Euro": "die Euros",
    "äu – Häuser": "die Häuser",
    "sch – Schule": "die Schulen",
    "ch – Buch": "die Bücher",
    "sp – Spiel": "die Spiele",
    "st – Stadt": "die Städte",

    # --- bare nouns (article in ARTICLES) ---
    "Herr": "die Herren",
    "Frau": "die Frauen",
    "Afghanistan": None,
    "Deutschland": None,
    "Mathematik": None,
    "Biologie": None,
    "Englisch": None,
    "Deutsch": None,

    # --- indefinite article forms ---
    "ein Apfel": "die Äpfel",
    "einen Bruder": "die Brüder",

    # --- people and family ---
    "der Name": "die Namen",
    "der Vorname": "die Vornamen",
    "der Familienname": "die Familiennamen",
    "der Mann": "die Männer",
    "die Frau": "die Frauen",
    "das Kind": "die Kinder",
    "der Freund": "die Freunde",
    "der Vater": "die Väter",
    "die Mutter": "die Mütter",
    "der Bruder": "die Brüder",
    "die Schwester": "die Schwestern",
    "der Opa": "die Opas",
    "die Oma": "die Omas",
    "der Sohn": "die Söhne",
    "die Tochter": "die Töchter",
    "die Familie": "die Familien",
    "der Lehrer": "die Lehrer",
    "die Lehrerin": "die Lehrerinnen",
    "der Schüler": "die Schüler",
    "der Arzt": "die Ärzte",
    "die Ärztin": "die Ärztinnen",
    "der Koch": "die Köche",
    "die Verkäuferin": "die Verkäuferinnen",
    "der Kollege": "die Kollegen",
    "der Chef": "die Chefs",
    "der Vermieter": "die Vermieter",
    "der Kellner": "die Kellner",
    "die Befürworter": "die Befürworter",  # already plural

    # --- home and things ---
    "das Haus": "die Häuser",
    "die Tür": "die Türen",
    "das Fenster": "die Fenster",
    "das Zimmer": "die Zimmer",
    "der Tisch": "die Tische",
    "der Stuhl": "die Stühle",
    "das Bett": "die Betten",
    "die Lampe": "die Lampen",
    "die Tasse": "die Tassen",
    "der Teller": "die Teller",
    "der Löffel": "die Löffel",
    "das Messer": "die Messer",
    "die Küche": "die Küchen",
    "das Bad": "die Bäder",
    "das Schlafzimmer": "die Schlafzimmer",
    "das Wohnzimmer": "die Wohnzimmer",
    "der Garten": "die Gärten",
    "die Wohnung": "die Wohnungen",
    "die Miete": "die Mieten",
    "die Uhr": "die Uhren",

    # --- school ---
    "das Buch": "die Bücher",
    "das Heft": "die Hefte",
    "der Kugelschreiber": "die Kugelschreiber",
    "die Tasche": "die Taschen",
    "die Tafel": "die Tafeln",
    "die Sprache": "die Sprachen",
    "die Schule": "die Schulen",
    "die Bücher": "die Bücher",  # already plural
    "die Äpfel": "die Äpfel",  # already plural
    "die Häuser": "die Häuser",  # already plural
    "die Kinder": "die Kinder",  # already plural

    # --- food and drink ---
    "das Brot": "die Brote",
    "der Reis": None,
    "das Fleisch": None,
    "die Butter": None,
    "das Ei": "die Eier",
    "der Apfel": "die Äpfel",
    "die Banane": "die Bananen",
    "die Birne": "die Birnen",
    "die Orange": "die Orangen",
    "das Obst": None,
    "die Kartoffel": "die Kartoffeln",
    "die Tomate": "die Tomaten",
    "das Gemüse": None,
    "der Salat": "die Salate",
    "das Wasser": None,
    "der Tee": "die Tees",
    "die Milch": None,
    "der Saft": "die Säfte",
    "das Frühstück": None,  # Goethe A2: (Sg.)
    "das Mittagessen": "die Mittagessen",
    "das Abendessen": "die Abendessen",
    "der Hunger": None,
    "der Markt": "die Märkte",
    "das Geld": None,
    "der Preis": "die Preise",
    "die Speisekarte": "die Speisekarten",
    "die Rechnung": "die Rechnungen",

    # --- time ---
    "der Montag": "die Montage",
    "der Freitag": "die Freitage",
    "das Wochenende": "die Wochenenden",
    "der Januar": "die Januare",
    "der Juli": "die Julis",
    "der Monat": "die Monate",
    "das Jahr": "die Jahre",
    "das Viertel": "die Viertel",
    "der Termin": "die Termine",
    "der Frühling": "die Frühlinge",
    "der Sommer": "die Sommer",
    "der Herbst": "die Herbste",
    "der Winter": "die Winter",

    # --- body and health ---
    "der Kopf": "die Köpfe",
    "das Auge": "die Augen",
    "das Ohr": "die Ohren",
    "der Mund": "die Münder",
    "die Hand": "die Hände",
    "der Arm": "die Arme",
    "das Bein": "die Beine",
    "der Bauch": "die Bäuche",
    "die Haare": "die Haare",  # already plural
    "das Fieber": None,
    "das Medikament": "die Medikamente",
    "die Tablette": "die Tabletten",
    "die Apotheke": "die Apotheken",
    "die Kopfschmerzen": "die Kopfschmerzen",  # Goethe A2: (Pl.)

    # --- clothes ---
    "das Hemd": "die Hemden",
    "die Hose": "die Hosen",
    "die Schuhe": "die Schuhe",  # already plural
    "die Jacke": "die Jacken",
    "der Mantel": "die Mäntel",
    "die Mütze": "die Mützen",

    # --- animals, weather, nature ---
    "der Hund": "die Hunde",
    "die Katze": "die Katzen",
    "der Vogel": "die Vögel",
    "der Fisch": "die Fische",
    "das Tier": "die Tiere",
    "das Pferd": "die Pferde",
    "der Baum": "die Bäume",
    "die Blume": "die Blumen",
    "die Sonne": "die Sonnen",
    "der Regen": None,
    "der Wind": "die Winde",
    "der Schnee": None,
    "das Wetter": None,
    "der Berg": "die Berge",
    "der Fluss": "die Flüsse",
    "der Grad": "die Grade",
    "die Wolke": "die Wolken",

    # --- city, travel, services ---
    "die Stadt": "die Städte",
    "die Adresse": "die Adressen",
    "die Post": None,
    "die Briefmarke": "die Briefmarken",
    "die Bank": "die Banken",
    "die Polizei": None,
    "der Supermarkt": "die Supermärkte",
    "das Krankenhaus": "die Krankenhäuser",
    "der Bahnhof": "die Bahnhöfe",
    "die Ecke": "die Ecken",
    "der Bus": "die Busse",
    "das Taxi": "die Taxis",
    "der Zug": "die Züge",
    "das Fahrrad": "die Fahrräder",
    "der Flughafen": "die Flughäfen",
    "die Fahrkarte": "die Fahrkarten",
    "der Koffer": "die Koffer",
    "der Pass": "die Pässe",
    "der Park": "die Parks",
    "das Hotel": "die Hotels",
    "das Formular": "die Formulare",
    "der Ausweis": "die Ausweise",

    # --- work, office, computer ---
    "das Büro": "die Büros",
    "der Drucker": "die Drucker",
    "der Computer": "die Computer",
    "die Datei": "die Dateien",
    "der Bildschirm": "die Bildschirme",
    "das Internet": None,
    "die E-Mail": "die E-Mails",
    "das Passwort": "die Passwörter",
    "die Seite": "die Seiten",
    "das Handy": "die Handys",
    "die Nachricht": "die Nachrichten",
    "die Nummer": "die Nummern",
    "die Ausbildung": "die Ausbildungen",
    "die Stelle": "die Stellen",
    "das Gehalt": "die Gehälter",
    "die Bewerbung": "die Bewerbungen",

    # --- free time ---
    "die Musik": None,
    "der Fußball": "die Fußbälle",
    "der Sport": None,
    "das Spiel": "die Spiele",
    "die Party": "die Partys",
    "die Einladung": "die Einladungen",

    # --- B1-C1 ---
    "die Erfahrung": "die Erfahrungen",
    "der Vorschlag": "die Vorschläge",
    "der Lebenslauf": "die Lebensläufe",
    "das Vorstellungsgespräch": "die Vorstellungsgespräche",
    "das Ziel": "die Ziele",
    "der Traum": "die Träume",
    "die Weiterbildung": "die Weiterbildungen",
    "der Klimawandel": None,
    "die Nachhaltigkeit": None,
    "die Luftverschmutzung": None,
    "die Dürre": "die Dürren",
    "die künstliche Intelligenz": None,
    "der Datenschutz": None,
    "die sozialen Medien": "die sozialen Medien",  # already plural
    "der Nachteil": "die Nachteile",
    "die Regierung": "die Regierungen",
    "die Quelle": "die Quellen",
    "das erschienene Buch": "die erschienenen Bücher",
    "die steigenden Preise": "die steigenden Preise",  # already plural
    "die geplante Reform": "die geplanten Reformen",
    "die wachsende Zahl": "die wachsenden Zahlen",
    "der Anstieg": "die Anstiege",
    "die Durchführung": "die Durchführungen",
    "die Untersuchung": "die Untersuchungen",
    "das Fazit": "die Fazits",
    "die Tagesordnung": "die Tagesordnungen",
    "das Protokoll": "die Protokolle",
    "der Kompromiss": "die Kompromisse",
    "das Angebot": "die Angebote",
    "die Bedingung": "die Bedingungen",
    "der Vortrag": "die Vorträge",
    "die Gerechtigkeit": None,
    "der demografische Wandel": None,
    "die Verantwortung": None,
    "die Studie": "die Studien",
    "die Ergebnisse": "die Ergebnisse",  # already plural
    "die Hypothese": "die Hypothesen",
    "die Berichterstattung": None,
    "die Falschmeldung": "die Falschmeldungen",
    "die Medienkompetenz": None,
    "die Meinungsfreiheit": None,
}

# Articles for terms that are bare nouns (no article in the concept term). Exact term -> "der"/"die"/"das".
# For "äu – Häuser" (a plural form) the article is the plural "die".
ARTICLES = {
    "A – Apfel": "der", "B – Ball": "der", "C – Computer": "der", "A – Auto": "das", "D – Dorf": "das",
    "E – Ei": "das", "F – Fisch": "der", "F – Fenster": "das", "G – Garten": "der", "H – Haus": "das",
    "I – Internet": "das", "H – Hand": "die", "J – Junge": "der", "K – Katze": "die", "L – Lampe": "die",
    "K – Kaffee": "der", "M – Milch": "die", "N – Name": "der", "O – Orange": "die", "M – Mutter": "die",
    "P – Pass": "der", "Q – Qualität": "die", "R – Rose": "die", "R – Regen": "der", "S – Sonne": "die",
    "T – Tee": "der", "U – Uhr": "die", "S – Salz": "das", "V – Vogel": "der", "V – Vater": "der",
    "W – Wasser": "das", "W – Wolke": "die", "X – Xylofon": "das", "Y – Yoga": "das", "Z – Zug": "der",
    "Z – Zahn": "der", "ä – Käse": "der", "ö – Öl": "das", "ü – Tür": "die", "ß – Straße": "die",
    "ei – Eis": "das", "ie – Brief": "der", "eu – Euro": "der", "äu – Häuser": "die", "sch – Schule": "die",
    "ch – Buch": "das", "sp – Spiel": "das", "st – Stadt": "die",
    "Herr": "der", "Frau": "die",
    "Afghanistan": "das", "Deutschland": "das",  # neuter country names, used without article
    "Mathematik": "die", "Biologie": "die", "Englisch": "das", "Deutsch": "das",
}


if __name__ == "__main__":
    import glob, importlib.util, os, re

    here = os.path.dirname(os.path.abspath(__file__))
    # capitalized single words that are not used as nouns in the course (greetings, pronoun, interjection)
    NOT_NOUNS = {"Hallo", "Tschüss", "Danke", "Sie", "Entschuldigung"}
    ART = re.compile(r"^(der|die|das|ein|eine|einen) ([a-zäöüß-]+ )*[A-ZÄÖÜ][A-Za-zäöüß-]*$")
    PIC = re.compile(r"^\S+ – [A-ZÄÖÜ][A-Za-zäöüß]*$")
    BARE = re.compile(r"^[A-ZÄÖÜ][a-zäöüß]+$")

    found = {}
    for path in sorted(glob.glob(os.path.join(here, "de_data_*.py"))):
        spec = importlib.util.spec_from_file_location(os.path.basename(path)[:-3], path)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        for lesson in getattr(mod, "LESSONS", []):
            for concept in lesson[5]:
                t = concept[1]
                if ART.match(t) or PIC.match(t) or (BARE.match(t) and t not in NOT_NOUNS):
                    found.setdefault(t, os.path.basename(path))

    mapped = [t for t in found if t in PLURALS]
    missing = [t for t in found if t not in PLURALS]
    extra = [t for t in PLURALS if t not in found]
    bare = [t for t in found if not re.match(r"^(der|die|das|ein|eine|einen) ", t)]
    no_art = [t for t in bare if t not in ARTICLES]
    print(f"nouns mapped / nouns found: {len(mapped)} / {len(found)}")
    print(f"  no plural (None): {sum(1 for t in mapped if PLURALS[t] is None)}")
    print(f"bare nouns with article in ARTICLES: {len(bare) - len(no_art)} / {len(bare)}")
    for t in missing:
        print("  MISSING plural:", repr(t), "in", found[t])
    for t in no_art:
        print("  MISSING article:", repr(t), "in", found[t])
    for t in extra:
        print("  not (or no longer) in course:", repr(t))
    bad = [t for t, p in PLURALS.items() if p is not None and not p.startswith("die ")]
    for t in bad:
        print("  BAD plural format:", repr(t), PLURALS[t])

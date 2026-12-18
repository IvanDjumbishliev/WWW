"""Compile finite answer pools from the source snapshots listed in SOURCES.md."""
import csv
import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from html import unescape
from pathlib import Path

source = Path(sys.argv[1])
output = Path(__file__).parent
bank = defaultdict(list)
rarity_editorial = json.loads((output / "rarity-overrides.json").read_text())
rarity_overrides = rarity_editorial["questions"]
legacy_uncharted = json.loads((output / "legacy-uncharted.json").read_text())["questions"]
olympic_name_corrections = json.loads((output / "sports-name-corrections.json").read_text())["questions"]

# Keep the other answers' published tiers when removing the ineligible Vatican City.
# Give the two Nidoran species equal credit where the original rank split the pair.
point_corrections = {
    "border-ita": {"Slovenia": 60},
    "region-southern-europe": {"Portugal": 35},
    "country-language-italian": {"Switzerland": 60},
    "dex-type-poison": {"Nidoran♂": 15},
    "dex-ability-poison-point": {"Nidoran♂": 15},
    "dex-ability-rivalry": {"Nidoran♂": 15},
}


def rows(name):
    with (source / (name + ".csv")).open(encoding="utf-8-sig", newline="") as file:
        return list(csv.DictReader(file))


def normal(value):
    return "".join(char for char in unicodedata.normalize("NFKD", value.lower().replace("♀", "female").replace("♂", "male")) if char.isalnum())


def slug(value):
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")


def add(category, family, key, prompt, members, refs, minimum=4, maximum=145):
    """Compile baseline tiers; reviewed questions take their explicit editorial tiers."""
    question_overrides = rarity_overrides.get(key, {})
    ordered = {}
    for entry in members:
        name, *aliases = [entry] if isinstance(entry, str) else entry
        name = name.strip()
        if normal(name):
            ordered.setdefault(normal(name), (name, aliases))
    if not minimum <= len(ordered) <= maximum:
        return
    absent_overrides = set(question_overrides) - {name for name, _ in ordered.values()}
    if absent_overrides:
        raise ValueError(f"{key}: editorial overrides reference missing answers: {sorted(absent_overrides)}")
    if question_overrides and sum(item["points"] == 100 for item in question_overrides.values()) != 1:
        raise ValueError(f"{key}: reviewed questions need exactly one explicit Uncharted override")
    inherited_uncharted = legacy_uncharted.get(key)
    if not question_overrides and not inherited_uncharted:
        raise ValueError(f"{key}: choose an Uncharted answer explicitly before compiling this question")
    if inherited_uncharted and normal(inherited_uncharted) not in ordered:
        raise ValueError(f"{key}: inherited Uncharted answer is absent from the source pool")
    signature = set(ordered)
    for existing in bank[category]:
        previous = {normal(answer["canonical"]) for answer in existing["answers"]}
        if len(signature & previous) / len(signature | previous) >= .9:
            return

    candidates = Counter({word: 1 for word in ordered})
    for canonical, aliases in ordered.values():
        candidates.update({normal(alias) for alias in aliases if normal(alias) != normal(canonical)})

    answers = []
    tiers = (15, 35, 60, 85)
    for index, (name, aliases) in enumerate(ordered.values()):
        rank = index / max(1, len(ordered) - 2)
        points = tiers[min(3, round(rank * 3))]
        points = point_corrections.get(key, {}).get(name, points)
        override = question_overrides.get(name)
        if override:
            # Compiled snapshots retain edition-one point values. Seed-time award
            # conversion uses the explicit edition-two points in this file.
            points = {10: 15, 15: 35, 30: 35, 60: 60, 85: 85, 100: 100}[override["points"]]
        elif inherited_uncharted and normal(name) == normal(inherited_uncharted):
            points = 100
        accepted = {normal(alias): alias.strip() for alias in aliases if normal(alias) and candidates[normal(alias)] == 1
                    and normal(alias) != normal(name)}
        answers.append({"canonical": name, "aliases": list(accepted.values()), "points": points})
    if sum(answer["points"] == 100 for answer in answers) != 1:
        raise ValueError(f"{key}: compiled question must have exactly one Uncharted answer")
    bank[category].append({
        "id": key, "prompt": prompt, "category": category, "subcategory": family,
        "difficulty": "hard" if category in ("Animals", "Astronomy", "History") else "mixed",
        "sources": refs, "answers": sorted(answers, key=lambda answer: answer["points"]),
    })


countries = json.loads((source / "countries.json").read_text())
population = {row["countryiso3code"]: row["value"] or 0
              for row in json.loads((source / "population.json").read_text())[1]}
# Some source snapshots marked Vatican City as a member. The Holy See is an observer.
members = {row["cca3"]: row for row in countries if row["unMember"] and row["cca3"] != "VAT"}
country_refs = ["https://github.com/mledoze/countries", "https://www.un.org/en/about-us/member-states"]
familiar = {"USA": 3, "GBR": 3, "FRA": 3, "JPN": 3, "CAN": 3, "DEU": 3, "ITA": 3, "AUS": 3,
            "BRA": 3, "CHN": 3, "IND": 3, "RUS": 3, "ESP": 2, "MEX": 2, "EGY": 2, "GRC": 2}
preferred = {
    "CIV": ["Ivory Coast"], "CZE": ["Czech Republic"], "TUR": ["Turkey", "Türkiye"],
    "COD": ["DR Congo", "DRC", "Congo-Kinshasa"], "COG": ["Republic of the Congo", "Congo-Brazzaville"],
    "GBR": ["UK", "United Kingdom", "Britain"], "USA": ["USA", "US", "United States of America"],
    "KOR": ["South Korea"], "PRK": ["North Korea"], "SWZ": ["Swaziland"],
    "TLS": ["East Timor"], "CPV": ["Cape Verde"], "LAO": ["Laos"], "BRN": ["Brunei"],
}


def country_pool(codes):
    return [[("Republic of the Congo" if code == "COG" else members[code]["name"]["common"]), members[code]["name"]["official"],
             code, *preferred.get(code, []), *(item["common"] for item in members[code]["name"]["native"].values())]
            for code in sorted(set(codes) & members.keys(),
                               key=lambda code: (-familiar.get(code, 0), -population.get(code, 0), code))]


for code, country in members.items():
    # Ignore border pools duplicating the starter Bulgaria and Spain questions.
    if code not in {"BGR", "ESP"}:
        add("Geography", "Land borders", "border-" + code.lower(),
            f'Which UN member state shares a land border with {country["name"]["common"]}?',
            country_pool(country["borders"]), country_refs, minimum=3)
    if 3 <= len(country["borders"]) <= 15:
        languages = list(dict.fromkeys(country["languages"].values()))
        if len(languages) >= 3 and code != "CHE":
            add("Languages", "Country languages", "language-in-" + code.lower(),
                f'Name a language that the Countries reference records for {country["name"]["common"]}.',
                languages, country_refs, minimum=3)
for region in sorted({country["subregion"] for country in members.values()} - {""}):
    region_pool = [code for code, country in members.items() if country["subregion"] == region]
    add("Geography", "World regions", "region-" + slug(region),
        f'Which UN member state is listed in the {region} subregion in the Countries reference?',
        country_pool(region_pool), country_refs)
for lang in sorted({lang for country in members.values() for lang in country["languages"].values()}):
    add("Languages", "Country languages", "country-language-" + slug(lang),
        f'Which UN member state lists {lang} among its languages in the Countries reference?',
        country_pool(code for code, country in members.items() if lang in country["languages"].values()),
        country_refs, minimum=3)

pokemon_source = ["https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv", "https://www.pokemon.com/us/pokedex"]
species = {row["id"]: row for row in rows("pokemon_species")}
pokenames = {row["pokemon_species_id"]: row["name"] for row in rows("pokemon_species_names")
             if row["local_language_id"] == "9"}
defaults = {row["id"]: row["species_id"] for row in rows("pokemon") if row["is_default"] == "1"}
types = {row["id"]: row["identifier"].title() for row in rows("types")}
type_pairs = defaultdict(list)
for row in rows("pokemon_types"):
    if row["pokemon_id"] in defaults:
        type_pairs[defaults[row["pokemon_id"]]].append(types[row["type_id"]])
pokemon_icons = ("Pikachu Charizard Mewtwo Bulbasaur Charmander Squirtle Eevee Ditto Snorlax "
                 "Jigglypuff Meowth Gengar Gyarados Lucario Greninja Dragonite Magikarp Lapras "
                 "Machamp Rayquaza Arceus Mew Vaporeon Umbreon Scizor Psyduck").split()


def poke_pool(ids):
    alternatives = {"Nidoran♀": ["Nidoran F"], "Nidoran♂": ["Nidoran M"], "Farfetch’d": ["Farfetchd"],
                    "Mr. Mime": ["Mister Mime"], "Mime Jr.": ["Mime Junior"]}
    return [[pokenames[key], *alternatives.get(pokenames[key], [])] for key in sorted(set(ids) & pokenames.keys(),
            key=lambda key: (pokenames[key] not in pokemon_icons, int(species[key]["generation_id"]), int(key)))]


for generation in range(1, 10):
    pool = poke_pool(key for key, row in species.items() if int(row["generation_id"]) == generation)
    if generation == 1:
        # Reviewed adjacent-letter transpositions, limited to this question.
        typos = {"Bulbasaur": "Bulbasuar", "Charmander": "Charmadner", "Pikachu": "Pikahcu"}
        for answer in pool:
            if answer[0] in typos:
                answer.append(typos[answer[0]])
    add("Games", "Pokédex generations", "dex-gen-" + str(generation),
        f'Name a Pokémon species introduced in Generation {generation}.',
        pool, pokemon_source, maximum=160)
for combination in sorted({tuple(sorted(pair)) for pair in type_pairs.values()}):
    label = " and ".join(combination)
    qualifier = "only " if len(combination) == 1 else ""
    add("Games", "Pokédex typing", "dex-type-" + slug(label),
        f'Which Pokémon has {qualifier}{label} typing in its default form?',
        poke_pool(key for key, pair in type_pairs.items() if tuple(sorted(pair)) == combination), pokemon_source,
        minimum=5)
ability_names = {row["ability_id"]: row["name"] for row in rows("ability_names") if row["local_language_id"] == "9"}
abilities = defaultdict(set)
for row in rows("pokemon_abilities"):
    if row["pokemon_id"] in defaults and row["is_hidden"] == "0":
        abilities[row["ability_id"]].add(defaults[row["pokemon_id"]])
for key in sorted(abilities, key=lambda key: (-len(abilities[key]), int(key)))[:36]:
    label = ability_names[key]
    add("Games", "Pokédex abilities", "dex-ability-" + slug(label),
        f'Which species can have {label} as a regular ability in its default form?',
        poke_pool(abilities[key]), pokemon_source, minimum=6)
for field, label in (("is_baby", "a baby"), ("is_legendary", "a legendary"), ("is_mythical", "a mythical")):
    add("Games", "Pokédex traits", "dex-" + field[3:],
        f'Name {label} Pokémon listed in the National Pokédex.', poke_pool(
            key for key, item in species.items() if item[field] == "1"), pokemon_source)

olympics = rows("olympics")
olympic_refs = ["https://www.olympics.com/en/olympic-games/olympic-results",
                "https://github.com/rgriff23/Olympic_history"]
golds = defaultdict(set)
appearances = defaultdict(set)
hosts = defaultdict(set)
for item in olympics:
    year = int(item["Year"])
    if year < 1924:
        continue
    season, sport, event, name = (item[key] for key in ("Season", "Sport", "Event", "Name"))
    hosts[season, year // 20 * 20].add(item["City"])
    if item["Medal"] != "NA":
        appearances[name].add(item["Games"])
    if item["Medal"] == "Gold" and not item["ID"] == "NA":
        golds[event].add(name)
sport_counts = Counter({name: len(medals) for name, medals in appearances.items()})
events = sorted(golds, key=lambda event: (-len(golds[event]), event))
selected_sports = Counter()
for event in events:
    # Select individual disciplines whose historical event names are legible.
    sport = next((name for name in ("Athletics", "Swimming", "Cycling", "Alpine Skiing", "Speed Skating",
                                   "Figure Skating", "Weightlifting", "Wrestling", "Gymnastics", "Diving",
                                   "Judo", "Shooting", "Boxing", "Fencing", "Biathlon", "Tennis", "Rowing",
                                   "Cross Country Skiing", "Ski Jumping", "Nordic Combined", "Archery",
                                   "Snowboarding", "Canoeing", "Luge", "Freestyle Skiing", "Table Tennis",
                                   "Badminton", "Trampolining", "Triathlon") if event.startswith(name + " ")), "")
    if not sport or selected_sports[sport] >= 7 or re.search(r"Relay|Team|Doubles|Pairs|Four|Eight|Pair|Quadruple", event):
        continue
    label = event.removeprefix(sport + " ")
    key = "olympic-gold-" + slug(event)
    corrections = olympic_name_corrections.get(key, {})
    answers = []
    correction_refs = []
    for name in sorted(golds[event], key=lambda name: (-sport_counts[name], name)):
        correction = corrections.get(name)
        if correction:
            answers.append([correction["canonical"], *correction["aliases"]])
            correction_refs.append(correction["source"])
        else:
            answers.append([name, re.sub(r"\s*\([^)]*\)", "", name)])
    before = len(bank["Sports"])
    add("Sports", "Olympic champions", key,
        f'Who won Olympic gold in {label} ({sport}) from 1924 through 2016?', answers,
        list(dict.fromkeys([*olympic_refs, *correction_refs])), minimum=7)
    selected_sports[sport] += len(bank["Sports"]) - before
    if sum(selected_sports.values()) == 112:
        break
for (season, start), cities in sorted(hosts.items()):
    add("Sports", "Olympic hosts", f'olympic-hosts-{season.lower()}-{start}',
        f'Which city hosted the {season} Olympics during {start}–{min(start + 19, 2016)}?',
        sorted(cities, key=lambda city: (city not in {"London", "Paris", "Tokyo", "Barcelona", "Rome", "Sydney"}, city)),
        olympic_refs, minimum=3)

oscar_refs = ["https://awardsdatabase.oscars.org/",
              "https://github.com/lupillow/AcademyAwards/blob/master/the_oscar_award.csv"]
oscars = rows("oscar")
film_acclaim = Counter(row["film"] for row in oscars if row["film"])
award_groups = {
    "Best Picture": {"BEST PICTURE", "OUTSTANDING PICTURE", "OUTSTANDING PRODUCTION",
                     "OUTSTANDING MOTION PICTURE", "BEST MOTION PICTURE"},
    "Actress in a Leading Role": {"ACTRESS", "ACTRESS IN A LEADING ROLE"},
    "Actor in a Leading Role": {"ACTOR", "ACTOR IN A LEADING ROLE"},
    "Actress in a Supporting Role": {"ACTRESS IN A SUPPORTING ROLE"},
    "Actor in a Supporting Role": {"ACTOR IN A SUPPORTING ROLE"},
    "Directing": {"DIRECTING"}, "Film Editing": {"FILM EDITING"},
    "Cinematography": {"CINEMATOGRAPHY"},
    "Animated Feature Film": {"ANIMATED FEATURE FILM"},
    "International Feature Film": {"FOREIGN LANGUAGE FILM", "INTERNATIONAL FEATURE FILM"},
    "Documentary Feature": {"DOCUMENTARY (FEATURE)", "DOCUMENTARY FEATURE FILM"},
    "Visual Effects": {"VISUAL EFFECTS", "SPECIAL VISUAL EFFECTS"},
}
for label, names in award_groups.items():
    for start in range(1940, 2021, 10):
        end = min(start + 9, 2019)
        # Earlier cinematography ceremonies split awards by color format.
        if label in {"Cinematography", "Visual Effects"} and start < 1970:
            continue
        winners = {row["film"].strip() for row in oscars if row["category"] in names and row["winner"] == "True"
                   and start <= int(row["year_ceremony"]) <= end and row["film"].strip()}
        people = "Which film won" if not label.startswith(("Actor", "Actress")) else "Which film featured the winner of"
        films = sorted(winners, key=lambda film: (-film_acclaim[film], film))
        add("Movies", "Academy Awards", "oscar-" + slug(label) + "-" + str(start),
            f'{people} the Oscar for {label} at a ceremony held from {start} to {end}?',
            [[film, "Birdman"] if film == "Birdman or (The Unexpected Virtue of Ignorance)" else film
             for film in films], oscar_refs, minimum=5)

nobel_refs = ["https://www.nobelprize.org/prizes/lists/all-nobel-prizes/",
              "https://github.com/ggb/nobel-prize-dataset/blob/main/nobel-prizes.csv"]
nobel = [row for row in rows("nobel") if int(row["year"]) <= 2019 and row["firstname"].strip()]
recognized = {"Einstein", "Curie", "Bohr", "Planck", "Hemingway", "Faulkner", "Churchill", "Mandela", "Fleming",
              "Feynman", "Watson", "Crick", "Kipling", "Tagore", "Camus", "Neruda", "García Márquez", "Pinter",
              "Obama", "Kissinger", "King", "Teresa", "Dalai Lama", "Dylan", "Yousafzai", "Morrison",
              "Hawking", "Schrödinger", "Pauling", "Higgs", "Pavlov", "Marconi", "Rutherford", "Sen"}
nobel_names = {"physics": "Physics", "chemistry": "Chemistry", "medicine": "Physiology or Medicine",
               "peace": "Peace", "literature": "Literature", "economics": "Economic Sciences"}
for key, label in nobel_names.items():
    for start in range(1900, 2020, 20):
        selected = [row for row in nobel if row["category"] == key and start <= int(row["year"]) < start + 20]
        selected.sort(key=lambda row: (row["surname"] not in recognized, row["year"], row["firstname"]))
        add("Science" if key in {"physics", "chemistry", "medicine"} else
            "Literature" if key == "literature" else "General knowledge", "Nobel laureates",
            f'nobel-{key}-{start}',
            f'Name a laureate awarded the {label} prize in the Nobel listings between {start} and {start + 19}.',
            [[unescape(" ".join(filter(None, (row["firstname"], row["surname"])))), unescape(row["surname"])]
             for row in selected],
            nobel_refs, minimum=5)

grammy_refs = ["https://www.grammy.com/awards", "https://github.com/wrotecode/Grammy_analysis"]
grammys = rows("grammy")
# The source carries these extraction artifacts / rescinded entries.
bad_grammy_rows = {"Taylor Swift", "The Smashing Pumpkins", "José Carreras, Plácido Domingo & Luciano Pavarotti with Zubin Mehta",
                   "No award[II]", "Milli Vanilli (Later Revoked)[III]"}
music_icons = {"thriller", "rumours", "abbeyroad", "sgtpepperslonelyheartsclubband", "1989", "21", "25",
               "folklore", "adele", "thebeatles", "mariahcarey", "amywinehouse", "dualipa", "beatit",
               "iwillalwaysloveyou", "myheartwillgoon", "hotelcalifornia", "rollinginthedeep", "uptownfunk",
               "thesoundofsilence", "wearetheworld", "dontworrybehappy", "faith", "graceland", "thejoshuatree",
               "randomaccessmemories", "supernatural", "thebodyguard", "fallingintoyou", "goldenhour"}
for category in ("Album of the Year", "Record of the Year", "Best New Artist"):
    for start in range(1960, 2020, 10):
        selected = [row for row in grammys if row["Category"] == category and row["Status"] == "Winner"
                    and start <= int(row["Year"]) < start + 10]
        # Require full coverage for this decade, allowing ties.
        if len({row["Year"] for row in selected}) != 10:
            continue
        lead = {"Best New Artist": "Name an act that won", "Album of the Year": "Name an album that won",
                "Record of the Year": "Name a recording that won"}[category]
        add("Music", "Grammy Awards", "grammy-" + slug(category) + "-" + str(start),
            f'{lead} the {category} Grammy from {start} through {start + 9}.',
            [item["Winner"] for item in sorted(selected, key=lambda row: (
                normal(row["Winner"]) not in music_icons, int(row["Year"])))
             if item["Winner"] not in bad_grammy_rows],
            grammy_refs)

mammals = rows("mammals")
mammal_refs = ["https://zenodo.org/records/17033774", "https://www.mammaldiversity.org/"]
mammal_icons = {"Lion", "Tiger", "Leopard", "Jaguar", "Polar Bear", "Brown Bear", "Red Fox", "Gray Wolf",
                "Blue Whale", "Killer Whale", "Humpback Whale", "Chimpanzee", "Giant Panda", "Platypus"}
for field in ("order", "family", "genus"):
    groups = defaultdict(list)
    for item in mammals:
        if item["extinct"] == "0" and item["domestic"] == "0":
            groups[item[field]].append(item)
    for name, group in sorted(groups.items(), key=lambda entry: (abs(len(entry[1]) - 14), entry[0])):
        if not name or len(bank["Animals"]) >= 55:
            continue
        if field == "genus" and not any(item["mainCommonName"] in mammal_icons for item in group):
            continue
        group.sort(key=lambda row: (row["mainCommonName"] not in mammal_icons,
                                    row["mainCommonName"].count(" "), row["sciName"]))
        add("Animals", "Mammal taxonomy", "mammal-" + slug(name),
            f'Name a living wild species in the mammal {field} {name} (MDD v2.3).',
            [[item["mainCommonName"] or item["sciName"], item["sciName"],
              *re.split(r"\s*\|\s*", item["otherCommonNames"])] for item in group],
            mammal_refs, minimum=5, maximum=32)

roman = "https://www.metmuseum.org/toah/hd/roru/hd_roru.htm"
egypt = "https://www.metmuseum.org/toah/hd/phar/hd_phar.htm"
persia = "https://www.metmuseum.org/toah/hd/meru/hd_meru.htm"
ancient = [
    ("seven-wonders", "Name a structure traditionally counted among the Seven Wonders of the Ancient World.",
     "Great Pyramid of Giza|Great Pyramid|Pyramid of Khufu;Hanging Gardens of Babylon|Hanging Gardens;"
     "Colossus of Rhodes|Colossus;Lighthouse of Alexandria|Pharos of Alexandria;Statue of Zeus at Olympia|Statue of Zeus;"
     "Temple of Artemis at Ephesus|Temple of Artemis;Mausoleum at Halicarnassus|Mausoleum of Halicarnassus",
     "https://education.nationalgeographic.org/resource/seven-wonders-ancient-world/"),
    ("julio-claudians", "Name a Roman emperor of the Julio-Claudian dynasty.",
     "Augustus|Octavian;Nero;Caligula|Gaius;Claudius;Tiberius", roman),
    ("four-emperors", "Who held the Roman imperial throne during AD 69, the Year of the Four Emperors?",
     "Vespasian;Galba;Otho;Vitellius", roman),
    ("five-good", "Name one of the Roman rulers conventionally called the Five Good Emperors.",
     "Marcus Aurelius;Hadrian;Trajan;Antoninus Pius;Nerva",
     "https://www.metmuseum.org/en/essays/the-roman-empire-27-b-c-393-a-d"),
    ("flavians", "Name a Roman emperor of the Flavian dynasty.",
     "Vespasian;Titus;Domitian", roman),
    ("first-tetrarchy", "Name one of the four members of the Roman Tetrarchy established in AD 293.",
     "Diocletian;Maximian;Constantius Chlorus|Constantius I|Constantius;Galerius", roman),
    ("egypt-dynasty-4", "Name a king listed by the Met under Egypt’s Fourth Dynasty.",
     "Khufu|Cheops;Khafre|Chephren;Menkaure|Mykerinos;Snefru|Snofru;Djedefre|Radjedef;Shepseskaf;Nebka II;Thamphthis", egypt),
    ("egypt-dynasty-19", "Name a ruler listed by the Met under Egypt’s Nineteenth Dynasty.",
     "Ramesses II|Ramses II;Seti I;Ramesses I|Ramses I;Merneptah;Seti II;Amenmesse|Amenmesses;"
     "Tausret|Twosret|Tawosret;Siptah", egypt),
    ("achaemenid-egypt", "Name a Persian ruler listed by the Met under Egypt’s Twenty-Seventh Dynasty.",
     "Darius I|Darius the Great;Xerxes I|Xerxes;Cambyses II|Cambyses;Artaxerxes I;Darius II", egypt),
    ("ur-third-dynasty", "Name a king of the Third Dynasty of Ur listed by the Met.",
     "Ur-Nammu|Ur Namma;Shulgi;Amar-Sin|Amar-Suen;Shu-Sin|Shu-Suen;Ibbi-Sin|Ibbi-Suen", persia),
    ("warring-states", "Name one of the Seven Warring States of ancient China.",
     "Qin;Chu;Wei;Zhao;Han;Qi;Yan", "https://www.britannica.com/event/Warring-States"),
    ("giza-pyramids", "Name an Egyptian ruler for whom one of the three main pyramids at Giza was built.",
     "Khufu|Cheops;Khafre|Chephren;Menkaure|Mykerinos", "https://www.britannica.com/topic/Pyramids-of-Giza"),
    ("peloponnesian-allies", "Name one of the two Greek powers that led opposing coalitions in the Peloponnesian War.",
     "Athens;Sparta|Lacedaemon", "https://www.britannica.com/event/Peloponnesian-War"),
    ("rosetta-scripts", "Name one of the three scripts inscribed on the Rosetta Stone.",
     "Egyptian hieroglyphs|Hieroglyphs|Hieroglyphic;Greek|Ancient Greek;Demotic|Egyptian Demotic",
     "https://www.britishmuseum.org/collection/object/Y_EA24"),
    ("aztec-alliance", "Name one of the city-states that formed the original Aztec Triple Alliance.",
     "Tenochtitlan|Mexico-Tenochtitlan;Texcoco|Tetzcoco;Tlacopan|Tacuba",
     "https://www.britannica.com/topic/Aztec"),
    ("first-triumvirate", "Name a member of Rome’s First Triumvirate.",
     "Julius Caesar|Caesar;Pompey|Pompey the Great|Gnaeus Pompeius Magnus;Marcus Licinius Crassus|Crassus",
     "https://www.britannica.com/topic/Triumvirate-ancient-Roman-office"),
    ("second-triumvirate", "Name a member of Rome’s Second Triumvirate.",
     "Octavian|Augustus;Mark Antony|Marcus Antonius;Marcus Aemilius Lepidus|Lepidus",
     "https://www.britannica.com/topic/Triumvirate-ancient-Roman-office"),
]
for key, prompt, members_text, reference in ancient:
    add("History", "Ancient civilizations", "ancient-" + key, prompt,
        [entry.split("|") for entry in members_text.split(";")], [reference], minimum=2)

planet = None
moon_groups = defaultdict(list)
for row in re.findall(r"<tr\b[^>]*>(.*?)</tr>", (source / "moons.html").read_text(), re.S):
    cells = [" ".join(unescape(re.sub(r"<[^>]+>", "", cell)).split())
             for cell in re.findall(r"<td\b[^>]*>(.*?)</td>", row, re.S)]
    if len(cells) == 1 and cells[0].startswith("Satellites of "):
        planet = cells[0].removeprefix("Satellites of ").split(":")[0].removeprefix("Dwarf Planet ")
    if len(cells) == 6 and planet and re.fullmatch(r"[A-Za-z][A-Za-z' -]+", cells[1]):
        year = re.search(r"\d{4}", cells[3])
        if year:
            moon_groups[planet].append((int(year[0]), cells[1], cells[2], cells[4]))
moon_refs = ["https://ssd.jpl.nasa.gov/sats/discovery.html"]
for planet, group in moon_groups.items():
    for start, end in ((1600, 1899), (1900, 1979), (1980, 1999), (2000, 2009), (2010, 2019)):
        if planet == "Jupiter" and start == 1600:
            continue
        pool = [[name, designation] for year, name, designation, _ in sorted(group) if start <= year <= end]
        add("Astronomy", "Planetary moons", f'moon-discovery-{slug(planet)}-{start}',
            f'Name an IAU-named moon of {planet} discovered between {start} and {end}.', pool, moon_refs, minimum=4)

for category, questions in bank.items():
    path = output / (slug(category) + ".json")
    path.write_text("[\n" + ",\n".join(json.dumps(question, ensure_ascii=False, separators=(",", ":"))
                                         for question in questions) + "\n]\n")
    print(category, len(questions), sum(len(question["answers"]) for question in questions))
print("total", sum(map(len, bank.values())))

#!/usr/bin/env python3
"""Builds scripts/catalog/broad-overhaul.json with exactly 50 broad, bounded questions."""
from __future__ import annotations

import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent

# Keep narrow list and franchise prompts out of general selection while retaining
# the records and answer pools for their themed Expeditions.
ACCESSIBILITY_OVERRIDES = {
    **{qid: "specialist" for qid in (
        "broad-element-pre-1800", "broad-human-bone", "broad-si-unit", "broad-geological-time",
        "broad-vitamin-mineral", "broad-cat-breed", "broad-akc-working-dog",
        "broad-pokemon-starts-m", "broad-pokemon-starts-s", "broad-mario-kart-8-racer",
        "broad-smash-ultimate-fighter", "broad-winter-olympic-sport", "broad-musical-tempo",
        "broad-musical-key", "broad-art-movement", "broad-tarot-major-arcana",
        "broad-oscar-animated-feature", "broad-disney-animated-classic", "broad-mcu-film",
        "broad-james-bond-film", "broad-http-status-code", "broad-legacy-gtld", "broad-bible-book",
    )},
    **{qid: "moderate" for qid in (
        "broad-element-ium", "broad-wild-cat", "broad-canid-species", "broad-crocodilian",
        "broad-oceanic-dolphin", "broad-minecraft-mob", "broad-summer-olympic-sport",
        "broad-nba-team", "broad-nfl-team", "broad-programming-language",
        "broad-string-instrument", "broad-monopoly-property", "broad-us-president",
        "broad-european-language",
    )},
}


def norm(text: str) -> str:
    s = text.lower().replace("♀", " female").replace("♂", " male")
    s = re.sub(r"[−﹣－]", "-", s)
    s = re.sub(r"[⁄／]", "/", s)
    s = "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", s).strip()


def make_q(
    qid: str,
    prompt: str,
    category: str,
    subcategory: str,
    sources: list[str],
    tiers: dict[int, list[str | tuple[str, list[str]]]],
    difficulty: str = "easy",
) -> dict:
    answers = []
    seen_keys: set[str] = set()
    for pts in (15, 35, 60, 85, 100):
        for entry in tiers.get(pts, []):
            if isinstance(entry, tuple):
                canonical, raw_aliases = entry
            else:
                canonical, raw_aliases = entry, []
            ck = norm(canonical)
            if ck in seen_keys:
                raise ValueError(f"{qid}: duplicate canonical {canonical}")
            seen_keys.add(ck)
            aliases = []
            for a in raw_aliases:
                ak = norm(a)
                if ak and ak not in seen_keys:
                    seen_keys.add(ak)
                    aliases.append(a)
            answers.append({"canonical": canonical, "aliases": aliases, "points": pts})
    return {
        "id": qid,
        "prompt": prompt,
        "category": category,
        "subcategory": subcategory,
        "difficulty": difficulty,
        "accessibility": "broad",
        "sources": sources,
        "answers": answers,
    }


def load_pokemon_by_letter(letter: str, surface_names: set[str], drift_names: set[str], twilight_names: set[str], uncharted_name: str) -> dict[int, list]:
    games = json.loads((ROOT / "games.json").read_text())
    gen_map: dict[str, tuple[int, list[str]]] = {}
    for q in games:
        if q["id"].startswith("dex-gen-"):
            gen = int(q["id"].split("-")[-1])
            for a in q["answers"]:
                name = a["canonical"]
                if name.lower().startswith(letter.lower()) and name not in gen_map:
                    gen_map[name] = (gen, list(a.get("aliases", [])))
    tiers: dict[int, list] = {15: [], 35: [], 60: [], 85: [], 100: []}
    for name, (gen, aliases) in gen_map.items():
        item = (name, aliases) if aliases else name
        if name == uncharted_name:
            tiers[100].append(item)
        elif name in surface_names:
            tiers[15].append(item)
        elif name in drift_names or gen == 1:
            tiers[35].append(item)
        elif name in twilight_names or gen in (2, 3, 4):
            tiers[60].append(item)
        else:
            tiers[85].append(item)
    return tiers


QUESTIONS: list[dict] = [
    # 1. Landlocked UN member states (44)
    make_q(
        "broad-landlocked-country",
        "Name a landlocked UN member state.",
        "Geography", "World geography",
        ["https://www.un.org/en/about-us/member-states", "https://www.cia.gov/the-world-factbook/field/coastline/"],
        {
            15: ["Switzerland", "Austria", "Hungary", ("Czechia", ["Czech Republic"]), "Nepal", "Bolivia", "Mongolia", "Afghanistan", "Ethiopia"],
            35: ["Luxembourg", "Slovakia", "Belarus", "Serbia", "Paraguay", "Kazakhstan", "Armenia", "Azerbaijan", "Uzbekistan", "Laos", "Uganda", "Rwanda", "Zimbabwe", "Zambia"],
            60: ["Andorra", "Liechtenstein", "San Marino", "Moldova", ("North Macedonia", ["Macedonia"]), "Bhutan", "Kyrgyzstan", "Tajikistan", "Turkmenistan", "Botswana", "Mali", "Niger", "Chad", "Malawi", "South Sudan"],
            85: ["Burkina Faso", "Burundi", "Central African Republic", "Lesotho"],
            100: [("Eswatini", ["Swaziland"])],
        },
    ),
    # 2. African UN member state capitals (54 states, 59 capitals incl. multi-capital states)
    make_q(
        "broad-african-capital",
        "Name a capital city of a UN member state in Africa.",
        "Geography", "World capitals",
        ["https://www.un.org/en/about-us/member-states", "https://unstats.un.org/unsd/methodology/m49/"],
        {
            15: ["Cairo", "Nairobi", "Cape Town", "Pretoria", "Rabat", "Tunis", "Algiers", "Addis Ababa", "Accra", "Dakar"],
            35: ["Abuja", "Tripoli", "Khartoum", "Kampala", "Kigali", "Harare", "Lusaka", "Luanda", "Maputo", "Kinshasa", "Antananarivo", "Windhoek", "Gaborone", "Bloemfontein"],
            60: ["Bamako", "Niamey", "N'Djamena", "Conakry", "Freetown", "Monrovia", "Abidjan", "Yamoussoukro", "Lomé", "Porto-Novo", "Cotonou", "Yaoundé", "Libreville", "Brazzaville", "Bangui", "Mogadishu", "Djibouti", "Asmara", "Juba", "Dodoma", "Dar es Salaam", "Lilongwe", "Port Louis", "Victoria", "Nouakchott", "Banjul", "Ouagadougou"],
            85: ["Bissau", "Praia", "Malabo", "São Tomé", "Maseru", "Mbabane", "Lobamba", "Moroni"],
            100: ["Gitega"],
        },
    ),
    # 3. European UN member state capitals (43)
    make_q(
        "broad-european-capital",
        "Name the capital city of a UN member state in Europe.",
        "Geography", "World capitals",
        ["https://www.un.org/en/about-us/member-states", "https://unstats.un.org/unsd/methodology/m49/"],
        {
            15: ["Paris", "London", "Berlin", "Rome", "Madrid", "Amsterdam", "Vienna", "Athens", "Dublin", "Lisbon", "Moscow", "Prague"],
            35: ["Brussels", "Bern", "Stockholm", "Oslo", "Copenhagen", "Helsinki", "Warsaw", "Budapest", "Bucharest", ("Kyiv", ["Kiev"]), "Sofia", "Belgrade", "Zagreb", "Reykjavik", "Monaco"],
            60: ["Bratislava", "Ljubljana", "Tallinn", "Riga", "Vilnius", "Minsk", "Sarajevo", "Tirana", "Skopje", "Luxembourg", "Valletta", "Andorra la Vella", "San Marino"],
            85: [("Chișinău", ["Chisinau", "Kishinev"]), "Podgorica"],
            100: ["Vaduz"],
        },
    ),
    # 4. Asian UN member state capitals (47)
    make_q(
        "broad-asian-capital",
        "Name the capital city of a UN member state in Asia.",
        "Geography", "World capitals",
        ["https://www.un.org/en/about-us/member-states", "https://unstats.un.org/unsd/methodology/m49/"],
        {
            15: ["Tokyo", "Beijing", "Seoul", "Bangkok", "New Delhi", "Singapore", "Jakarta", "Manila", "Hanoi", "Kuala Lumpur", "Riyadh", "Jerusalem"],
            35: ["Ankara", "Tehran", "Baghdad", "Damascus", "Beirut", "Amman", "Cairo", "Doha", "Abu Dhabi", "Kuwait City", "Muscat", "Islamabad", "Dhaka", "Kathmandu", "Kabul", "Pyongyang", "Ulaanbaatar", "Tbilisi", "Yerevan", "Baku"],
            60: ["Nicosia", "Manama", ("Sana'a", ["Sanaa"]), "Phnom Penh", "Vientiane", "Naypyidaw", ("Sri Jayawardenepura Kotte", ["Colombo", "Kotte"]), "Astana", "Tashkent", "Bishkek", "Dushanbe", "Ashgabat", "Malé"],
            85: ["Bandar Seri Begawan", "Dili"],
            100: ["Thimphu"],
        },
    ),
    # 5. Island UN member states (47)
    make_q(
        "broad-island-nation",
        "Name a UN member state that is an island country.",
        "Geography", "World geography",
        ["https://www.un.org/en/about-us/member-states", "https://www.britannica.com/topic/list-of-island-countries"],
        {
            15: ["Japan", ("United Kingdom", ["UK", "Britain", "Great Britain"]), "Australia", "Iceland", "Ireland", "Cuba", "New Zealand", "Madagascar", "Philippines", "Indonesia", "Jamaica", "Singapore"],
            35: ["Sri Lanka", "Cyprus", "Malta", "Bahamas", "Barbados", "Haiti", "Dominican Republic", "Trinidad and Tobago", "Fiji", "Maldives", "Mauritius", "Seychelles", "Bahrain", "Papua New Guinea", "Brunei"],
            60: ["Antigua and Barbuda", "Dominica", "Grenada", "Saint Lucia", ("Saint Kitts and Nevis", ["St. Kitts and Nevis"]), ("Saint Vincent and the Grenadines", ["St. Vincent and the Grenadines"]), ("Cabo Verde", ["Cape Verde"]), "Samoa", "Tonga", "Vanuatu", "Solomon Islands", ("Timor-Leste", ["East Timor"]), "Comoros"],
            85: ["Kiribati", "Marshall Islands", ("Micronesia", ["Federated States of Micronesia"]), "Palau", ("São Tomé and Príncipe", ["Sao Tome and Principe"]), "Tuvalu"],
            100: ["Nauru"],
        },
    ),
    # 6. Mediterranean UN member states (21)
    make_q(
        "broad-mediterranean-country",
        "Name a UN member state with a coastline on the Mediterranean Sea.",
        "Geography", "World geography",
        ["https://www.unep.org/unepmap/who-we-are/contracting-parties"],
        {
            15: ["Italy", "Greece", "Spain", "France", "Egypt", ("Türkiye", ["Turkey"]), "Morocco"],
            35: ["Croatia", "Tunisia", "Algeria", "Libya", "Israel", "Cyprus", "Malta", "Monaco"],
            60: ["Albania", "Lebanon", "Syria", "Montenegro"],
            85: ["Slovenia"],
            100: ["Bosnia and Herzegovina"],
        },
    ),
    # 7. U.S. State Capitals (50)
    make_q(
        "broad-us-state-capital",
        "Name a U.S. state capital.",
        "Geography", "United States",
        ["https://www.usa.gov/states-and-territories"],
        {
            15: ["Boston", "Austin", "Atlanta", "Denver", "Phoenix", "Honolulu", "Sacramento", "Nashville", "Indianapolis", "Columbus", "Salt Lake City"],
            35: ["Albany", "Richmond", "Raleigh", "Madison", "Saint Paul", "Providence", "Hartford", "Tallahassee", "Jackson", "Baton Rouge", "Little Rock", "Oklahoma City", "Santa Fe", "Boise", "Des Moines", "Lincoln", "Topeka", "Columbia", "Montgomery", "Trenton", "Harrisburg", "Annapolis"],
            60: ["Lansing", "Springfield", "Charleston", "Cheyenne", "Helena", "Bismarck", "Carson City", "Salem", "Olympia", "Juneau", "Concord", "Augusta", "Dover", "Jefferson City", "Frankfort"],
            85: ["Montpelier"],
            100: ["Pierre"],
        },
    ),
    # 8. Commonwealth of Nations member states (56)
    make_q(
        "broad-commonwealth-country",
        "Name a member state of the Commonwealth of Nations.",
        "Geography", "International organizations",
        ["https://thecommonwealth.org/our-member-countries"],
        {
            15: [("United Kingdom", ["UK", "Britain"]), "Canada", "Australia", "New Zealand", "India", "South Africa", "Jamaica", "Nigeria", "Kenya", "Singapore", "Pakistan", "Malaysia"],
            35: ["Ghana", "Bangladesh", "Sri Lanka", "Cyprus", "Malta", "Bahamas", "Barbados", "Trinidad and Tobago", "Fiji", "Uganda", "Tanzania", "Zambia", "Botswana", "Namibia", "Mauritius", "Brunei", "Guyana", "Belize"],
            60: ["Antigua and Barbuda", "Dominica", "Grenada", "Saint Lucia", ("Saint Kitts and Nevis", ["St. Kitts and Nevis"]), ("Saint Vincent and the Grenadines", ["St. Vincent and the Grenadines"]), "Cameroon", "Gambia", "Malawi", "Mozambique", "Rwanda", "Seychelles", "Sierra Leone", "Maldives", "Papua New Guinea", "Samoa", "Solomon Islands", "Tonga", "Vanuatu", "Lesotho", ("Eswatini", ["Swaziland"])],
            85: ["Kiribati", "Nauru", "Tuvalu", "Gabon"],
            100: ["Togo"],
        },
    ),
    # 9. U.S. National Parks (63)
    make_q(
        "broad-us-national-park",
        "Name an official U.S. National Park.",
        "Geography", "United States",
        ["https://www.nps.gov/aboutus/national-park-system.htm"],
        {
            15: ["Yellowstone", "Yosemite", "Grand Canyon", "Zion", "Acadia", "Glacier", "Rocky Mountain", "Great Smoky Mountains", "Joshua Tree", "Everglades", "Death Valley"],
            35: ["Olympic", "Arches", "Bryce Canyon", "Denali", "Sequoia", "Redwood", "Shenandoah", "Grand Teton", "Badlands", "Crater Lake", "Mount Rainier", "Mammoth Cave", "Carlsbad Caverns", "Big Bend", "Mesa Verde", "Saguaro", "Canyonlands", "Hawaii Volcanoes", "White Sands"],
            60: ["Capitol Reef", "Channel Islands", "Cuyahoga Valley", "Gateway Arch", "Glacier Bay", "Great Basin", "Great Sand Dunes", "Guadalupe Mountains", "Haleakala", "Hot Springs", "Indiana Dunes", "Isle Royale", "Kings Canyon", "Lassen Volcanic", "New River Gorge", "North Cascades", "Petrified Forest", "Pinnacles", "Theodore Roosevelt", "Virgin Islands", "Voyageurs", "Wind Cave", "Biscayne", "Black Canyon of the Gunnison"],
            85: ["Congaree", "Dry Tortugas", "Katmai", "Kenai Fjords", "Lake Clark", "Wrangell-St. Elias", "National Park of American Samoa", "Gates of the Arctic"],
            100: ["Kobuk Valley"],
        },
    ),
    # 10. Chemical elements ending in -ium (77 IUPAC elements)
    make_q(
        "broad-element-ium",
        "Name a chemical element whose English name ends in \"-ium\".",
        "Chemistry", "Elements",
        ["https://iupac.org/what-we-do/periodic-table-of-elements/"],
        {
            15: ["Helium", "Lithium", "Sodium", "Magnesium", ("Aluminum", ["Aluminium"]), "Potassium", "Calcium", "Titanium", "Uranium", "Plutonium", "Radium", "Chromium", "Cadmium"],
            35: ["Beryllium", "Scandium", "Vanadium", "Gallium", "Germanium", "Selenium", "Rubidium", "Strontium", "Zirconium", "Palladium", "Indium", "Barium", "Cerium", "Osmium", "Iridium", "Thallium", "Polonium", "Francium", "Thorium", "Americium", "Californium", "Einsteinium"],
            60: ["Yttrium", "Niobium", "Technetium", "Ruthenium", "Rhodium", "Tellurium", ("Cesium", ["Caesium"]), "Lanthanum", "Neodymium", "Promethium", "Samarium", "Europium", "Gadolinium", "Terbium", "Erbium", "Hafnium", "Rhenium", "Actinium", "Protactinium", "Neptunium", "Curium", "Berkelium", "Fermium", "Mendelevium", "Nobelium", "Lawrencium", "Rutherfordium"],
            85: ["Dysprosium", "Holmium", "Thulium", "Ytterbium", "Lutetium", "Dubnium", "Seaborgium", "Bohrium", "Hassium", "Meitnerium", "Darmstadtium", "Roentgenium", "Copernicium", "Nihonium", "Flerovium", "Moscovium", "Livermorium"],
            100: ["Praseodymium"],
        },
    ),
]

QUESTIONS.extend([
    # 11. Chemical elements discovered before 1800 (32)
    make_q(
        "broad-element-pre-1800",
        "Name a chemical element discovered before 1800.",
        "Chemistry", "Elements",
        ["https://www.rsc.org/periodic-table/history"],
        {
            15: ["Gold", "Silver", "Copper", "Iron", "Lead", "Tin", "Mercury", "Carbon", "Oxygen", "Hydrogen", "Nitrogen", ("Sulfur", ["Sulphur"])],
            35: ["Zinc", "Platinum", "Nickel", "Chlorine", "Cobalt", "Phosphorus", "Arsenic", "Titanium", "Uranium", "Chromium"],
            60: ["Antimony", "Bismuth", "Manganese", "Tungsten", "Molybdenum", "Zirconium", "Beryllium", "Strontium"],
            85: ["Tellurium"],
            100: ["Yttrium"],
        },
    ),
    # 12. Named bones in the adult human skeleton (54)
    make_q(
        "broad-human-bone",
        "Name a bone in the adult human skeleton.",
        "Science", "Human anatomy",
        ["https://www.ncbi.nlm.nih.gov/books/NBK537199/"],
        {
            15: [("Femur", ["Thighbone", "Thigh bone"]), ("Skull", ["Cranium"]), ("Rib", ["Ribs"]), ("Pelvis", ["Hip bone", "Coxal bone"]), ("Clavicle", ["Collarbone", "Collar bone"]), ("Patella", ["Kneecap", "Knee cap"]), ("Sternum", ["Breastbone", "Breast bone"]), ("Mandible", ["Jawbone", "Jaw bone", "Lower jaw"]), ("Tibia", ["Shinbone", "Shin bone"]), "Humerus"],
            35: ["Fibula", "Radius", "Ulna", ("Scapula", ["Shoulder blade"]), ("Vertebra", ["Vertebrae", "Spine"]), ("Coccyx", ["Tailbone", "Tail bone"]), "Sacrum", ("Phalanx", ["Phalanges"]), ("Metacarpal", ["Metacarpals"]), ("Metatarsal", ["Metatarsals"]), ("Carpal", ["Carpals"]), ("Tarsal", ["Tarsals"]), ("Calcaneus", ["Heel bone"]), "Maxilla", "Frontal bone", "Parietal bone", "Temporal bone", "Occipital bone"],
            60: [("Malleus", ["Hammer"]), ("Incus", ["Anvil"]), ("Stapes", ["Stirrup"]), "Hyoid", ("Zygomatic bone", ["Cheekbone", "Zygoma"]), "Nasal bone", "Sphenoid", "Ethmoid", "Ilium", "Ischium", "Pubis", "Talus", "Atlas", "Axis", "Scaphoid", "Navicular", "Cuboid"],
            85: ["Vomer", "Lacrimal bone", "Palatine bone", "Lunate", "Triquetrum", "Trapezium", "Trapezoid", "Capitate", "Hamate", "Cuneiform"],
            100: ["Pisiform"],
        },
    ),
    # 13. Official SI base and named derived units (29)
    make_q(
        "broad-si-unit",
        "Name an official SI base unit or SI derived unit with a special name.",
        "Science", "Physics",
        ["https://www.bipm.org/en/measurement-units"],
        {
            15: [("Meter", ["Metre"]), "Kilogram", "Second", "Watt", "Volt", "Joule", "Newton", "Hertz"],
            35: ["Ampere", "Kelvin", "Mole", "Ohm", "Pascal", "Tesla", ("Degree Celsius", ["Celsius"]), "Coulomb"],
            60: ["Candela", "Radian", "Farad", "Lumen", "Lux", "Becquerel", "Weber", "Henry"],
            85: ["Steradian", "Siemens", "Gray", "Sievert"],
            100: ["Katal"],
        },
    ),
    # 14. Geological time divisions: eons, eras, periods & Cenozoic epochs (26)
    make_q(
        "broad-geological-time",
        "Name an official geological eon, era, period, or Cenozoic epoch.",
        "Science", "Earth science",
        ["https://stratigraphy.org/chart"],
        {
            15: ["Jurassic", "Cretaceous", "Triassic", "Cambrian", "Ice Age" if False else "Pleistocene", "Holocene"],
            35: ["Permian", "Devonian", "Carboniferous", "Mesozoic", "Paleozoic", "Cenozoic", "Precambrian" if False else "Archean", "Quaternary"],
            60: ["Ordovician", "Silurian", "Paleogene", "Neogene", "Miocene", "Pliocene", "Eocene", "Proterozoic", "Phanerozoic"],
            85: ["Oligocene", "Paleocene", "Hadean"],
            100: ["Meghalayan"],
        },
    ),
    # 15. Essential human vitamins and dietary minerals (28)
    make_q(
        "broad-vitamin-mineral",
        "Name a vitamin or essential dietary mineral needed in human nutrition.",
        "Science", "Nutrition",
        ["https://ods.od.nih.gov/factsheets/list-VitaminsMinerals/"],
        {
            15: ["Vitamin C", "Vitamin D", "Vitamin A", "Vitamin B12", "Iron", "Calcium", "Potassium", "Sodium", "Magnesium", "Zinc"],
            35: ["Vitamin E", "Vitamin K", "Vitamin B6", ("Vitamin B9", ["Folate", "Folic acid"]), ("Vitamin B1", ["Thiamine", "Thiamin"]), ("Vitamin B2", ["Riboflavin"]), ("Vitamin B3", ["Niacin"]), "Iodine", "Phosphorus", "Copper"],
            60: [("Vitamin B7", ["Biotin"]), ("Vitamin B5", ["Pantothenic acid"]), "Selenium", "Chloride", "Manganese", "Fluoride"],
            85: ["Chromium"],
            100: ["Molybdenum"],
        },
    ),
    # 16. Living wild cat species (Felidae, 40 wild + domestic = 41)
    make_q(
        "broad-wild-cat",
        "Name a living wild cat species (family Felidae).",
        "Animals", "Mammals",
        ["https://www.catsg.org/index.php?id=31"],
        {
            15: ["Lion", "Tiger", "Leopard", "Jaguar", "Cheetah", ("Cougar", ["Puma", "Mountain lion", "Panther"]), "Snow leopard", "Bobcat"],
            35: ["Ocelot", "Serval", "Caracal", "Eurasian lynx", "Canada lynx", "Iberian lynx", "Clouded leopard", "European wildcat", "African wildcat", "Pallas's cat", "Sand cat", "Fishing cat", "Jaguarundi"],
            60: ["Margay", "Jungle cat", "Black-footed cat", "Leopard cat", "Asian golden cat", "African golden cat", "Geoffroy's cat", "Andean mountain cat", "Pampas cat", "Flat-headed cat", "Marbled cat", "Sunda clouded leopard"],
            85: ["Rusty-spotted cat", "Bay cat", "Chinese mountain cat", "Kodkod", "Oncilla", "Southern tiger cat"],
            100: ["Iriomote cat" if False else "Sunda leopard cat"],
        },
    ),
    # 17. Recognized domestic cat breeds (CFA / TICA, 48)
    make_q(
        "broad-cat-breed",
        "Name a recognized breed of domestic cat (CFA or TICA).",
        "Animals", "Domestic animals",
        ["https://cfa.org/breeds/", "https://tica.org/breeds/browse-all-breeds"],
        {
            15: ["Persian", "Siamese", "Maine Coon", "Bengal", "Ragdoll", "Sphynx", "British Shorthair", "Scottish Fold", "Russian Blue"],
            35: ["Abyssinian", "Burmese", "Birman", "Norwegian Forest Cat", "Siberian", "Savannah", "Bombay", "Manx", "Munchkin", "American Shorthair", "Exotic Shorthair", "Himalayan", "Devon Rex", "Cornish Rex", "Egyptian Mau"],
            60: ["Balinese", "Chartreux", "Tonkinese", "Turkish Angora", "Turkish Van", "Somali", "Ocicat", "Oriental Shorthair", "Japanese Bobtail", "American Curl", "Ragamuffin", "Selkirk Rex", "Korat", "Havana Brown", "Singapura", "Snowshoe", "Pixie-bob", "LaPerm"],
            85: ["Burmilla", "Cymric", "Lykoi", "Nebelung", "Peterbald"],
            100: ["Sokoke"],
        },
    ),
    # 18. Living species of the dog/fox/wolf family Canidae (36)
    make_q(
        "broad-canid-species",
        "Name a living wild species in the dog, wolf, and fox family (Canidae).",
        "Animals", "Mammals",
        ["https://www.canids.org/specieslist/"],
        {
            15: [("Gray wolf", ["Grey wolf", "Wolf"]), "Red fox", "Coyote", "Arctic fox", "Fennec fox", ("African wild dog", ["Painted dog", "African painted dog"])],
            35: ["Dingo", "Red wolf", "Ethiopian wolf", "Golden jackal", "Black-backed jackal", "Side-striped jackal", "Dhole", "Maned wolf", "Gray fox", "Kit fox", "Swift fox", "Bat-eared fox", "Raccoon dog"],
            60: ["Bush dog", "Corsac fox", "Tibetan sand fox", "Bengal fox", "Cape fox", "Blanford's fox", "Pale fox", "Rüppell's fox", "Island fox", "Culpeo", "South American gray fox", "Pampas fox", "Crab-eating fox", "African wolf"],
            85: ["Darwin's fox", "Sechuran fox"],
            100: ["Short-eared dog"],
        },
    ),
    # 19. Living crocodilian species (27)
    make_q(
        "broad-crocodilian",
        "Name a living species of alligator, crocodile, caiman, or gharial.",
        "Animals", "Reptiles",
        ["https://www.iucncsg.org/pages/Crocodilian-Species.html"],
        {
            15: ["American alligator", "Nile crocodile", "Saltwater crocodile", "American crocodile", "Gharial"],
            35: ["Chinese alligator", "Spectacled caiman", "Black caiman", "Freshwater crocodile", "Cuban crocodile", "Mugger crocodile", "Dwarf crocodile"],
            60: ["Broad-snouted caiman", "Yacare caiman", "Cuvier's dwarf caiman", "Morelet's crocodile", "Orinoco crocodile", "Siamese crocodile", "Philippine crocodile", "New Guinea crocodile", "False gharial", "West African crocodile"],
            85: ["Smooth-fronted caiman", "West African slender-snouted crocodile", "Central African slender-snouted crocodile", "Hall's New Guinea crocodile"],
            100: ["Borneo crocodile" if False else "Dwarf caiman" if False else "Schneider's smooth-fronted caiman" if False else "Congo dwarf crocodile"],
        },
    ),
    # 20. Living oceanic dolphins (family Delphinidae, 37)
    make_q(
        "broad-oceanic-dolphin",
        "Name a living species of oceanic dolphin (including orcas and pilot whales).",
        "Animals", "Marine life",
        ["https://marinemammalscience.org/science-and-publications/list-marine-mammal-species-subspecies/"],
        {
            15: [("Common bottlenose dolphin", ["Bottlenose dolphin"]), ("Orca", ["Killer whale"]), "Spinner dolphin", ("Common dolphin", ["Short-beaked common dolphin"]), "Long-finned pilot whale", "Short-finned pilot whale"],
            35: ["Risso's dolphin", "False killer whale", "Atlantic spotted dolphin", "Pantropical spotted dolphin", "Striped dolphin", "Pacific white-sided dolphin", "Atlantic white-sided dolphin", "Dusky dolphin", "Hector's dolphin", "Commerson's dolphin", "Irrawaddy dolphin", "Indo-Pacific bottlenose dolphin"],
            60: ["Pygmy killer whale", "Melon-headed whale", "Rough-toothed dolphin", "Hourglass dolphin", "White-beaked dolphin", "Fraser's dolphin", "Northern right whale dolphin", "Southern right whale dolphin", "Chilean dolphin", "Heaviside's dolphin", "Peale's dolphin", "Tucuxi", "Guiana dolphin", "Indo-Pacific humpback dolphin", "Atlantic humpback dolphin"],
            85: ["Australian humpback dolphin", "Australian snubfin dolphin", "Clymene dolphin"],
            100: ["Costero" if False else "Tamanend's bottlenose dolphin"],
        },
    ),
    # 21. AKC Working Group dog breeds (31)
    make_q(
        "broad-akc-working-dog",
        "Name a dog breed in the American Kennel Club Working Group.",
        "Animals", "Domestic animals",
        ["https://www.akc.org/dog-breeds/groups/working/"],
        {
            15: ["Siberian Husky", "Rottweiler", "Boxer", "Great Dane", "Doberman Pinscher", "Saint Bernard", "Bernese Mountain Dog", "Akita"],
            35: ["Alaskan Malamute", "Samoyed", "Newfoundland", "Mastiff", "Bullmastiff", "Great Pyrenees", "Cane Corso", "Portuguese Water Dog", "Giant Schnauzer", "Standard Schnauzer"],
            60: ["Anatolian Shepherd Dog", "Black Russian Terrier", "Boerboel", "Dogue de Bordeaux", "German Pinscher", "Greater Swiss Mountain Dog", "Komondor", "Kuvasz", "Leonberger", "Neapolitan Mastiff", "Tibetan Mastiff"],
            85: ["Dogo Argentino"],
            100: ["Chinook"],
        },
    ),
    # 22. Pokémon starting with M (complete from games.json)
    make_q(
        "broad-pokemon-starts-m",
        "Name a Pokémon species whose English name starts with the letter M.",
        "Games", "Pokémon",
        ["https://pokeapi.co/api/v2/pokemon-species"],
        load_pokemon_by_letter(
            "m",
            {"Mew", "Mewtwo", "Meowth", "Magikarp", "Machop", "Machamp", "Magnemite", "Mudkip", "Metapod", "Mimikyu", "Metagross", "Munchlax"},
            {"Machoke", "Magmar", "Magneton", "Mankey", "Marowak", "Moltres", "Mr. Mime", "Muk", "Marill", "Mareep", "Miltank", "Mawile", "Milotic", "Manaphy", "Mamoswine", "Melmetal", "Meowscarada"},
            {"Magby", "Mantine", "Misdreavus", "Murkrow", "Mightyena", "Minun", "Medicham", "Meditite", "Marshtomp", "Masquerain", "Makuhita", "Manectric", "Magnezone", "Magmortar", "Mismagius", "Mesprit", "Monferno"},
            "Maractus",
        ),
    ),
    # 23. Pokémon starting with S (complete from games.json)
    make_q(
        "broad-pokemon-starts-s",
        "Name a Pokémon species whose English name starts with the letter S.",
        "Games", "Pokémon",
        ["https://pokeapi.co/api/v2/pokemon-species"],
        load_pokemon_by_letter(
            "s",
            {"Squirtle", "Snorlax", "Slowpoke", "Scyther", "Staryu", "Starmie", "Sandshrew", "Spearow", "Sylveon", "Salamence", "Sceptile", "Scizor", "Swampert", "Sobble"},
            {"Sandslash", "Seadra", "Seaking", "Seel", "Shellder", "Slowbro", "Seviper", "Sableye", "Shuckle", "Skarmory", "Sneasel", "Steelix", "Suicune", "Sudowoodo", "Shinx", "Staraptor", "Spiritomb", "Serperior", "Snivy", "Scorbunny", "Sprigatito"},
            {"Sentret", "Skiploom", "Slugma", "Smeargle", "Smoochum", "Snubbull", "Spinarak", "Stantler", "Sunflora", "Sunkern", "Swinub", "Seedot", "Shiftry", "Shroomish", "Shuppet", "Silcoon", "Skitty", "Slaking", "Slakoth", "Snorunt", "Solrock", "Spheal", "Spinda", "Spoink", "Surskit", "Swablu", "Swellow", "Shieldon", "Shaymin", "Skorupi", "Skuntank", "Snover", "Staravia", "Starly", "Stunky"},
            "Sigilyph",
        ),
    ),
    # 24. Minecraft Java Edition 1.21 mobs (complete ~84)
    make_q(
        "broad-minecraft-mob",
        "Name a mob in Minecraft: Java Edition (version 1.21).",
        "Video games", "Minecraft",
        ["https://minecraft.wiki/w/Mob"],
        {
            15: ["Creeper", "Zombie", "Skeleton", "Enderman", "Spider", "Pig", "Cow", "Sheep", "Chicken", "Villager", "Wolf", "Ender Dragon"],
            35: ["Cat", "Horse", "Bee", "Axolotl", "Fox", "Panda", "Llama", "Iron Golem", "Snow Golem", "Witch", "Slime", "Ghast", "Blaze", "Wither", "Wither Skeleton", "Piglin", "Squid", "Dolphin", "Turtle", "Bat", "Rabbit", "Parrot", "Warden", "Drowned", "Phantom"],
            60: ["Cave Spider", "Silverfish", "Endermite", "Magma Cube", "Guardian", "Elder Guardian", "Shulker", "Pillager", "Vindicator", "Evoker", "Ravager", "Vex", "Husk", "Stray", "Hoglin", "Zoglin", "Strider", "Zombified Piglin", "Piglin Brute", "Mooshroom", "Ocelot", "Donkey", "Mule", "Skeleton Horse", "Zombie Horse", "Polar Bear", "Goat", "Frog", "Tadpole", "Camel", "Sniffer", "Allay", "Glow Squid", "Cod", "Salmon", "Pufferfish", "Tropical Fish", "Wandering Trader", "Trader Llama", "Zombie Villager"],
            85: ["Armadillo", "Breeze", "Bogged", "Giant"],
            100: ["Illusioner"],
        },
    ),
    # 25. Mario Kart 8 Deluxe playable racers (48)
    make_q(
        "broad-mario-kart-8-racer",
        "Name a playable racer in Mario Kart 8 Deluxe (including the Booster Course Pass).",
        "Video games", "Nintendo",
        ["https://mariokart8.nintendo.com/"],
        {
            15: ["Mario", "Luigi", "Peach", "Yoshi", "Bowser", "Toad", "Donkey Kong", "Wario", "Waluigi", "Daisy", "Rosalina", "Link"],
            35: ["Koopa Troopa", "Shy Guy", "Toadette", "Bowser Jr.", "King Boo", "Dry Bones", "Diddy Kong", "Birdo", "Isabelle", "Villager", "Inkling", "Metal Mario", "Baby Mario", "Baby Luigi", "Baby Peach", "Lakitu", "Mii"],
            60: ["Baby Daisy", "Baby Rosalina", "Cat Peach", "Tanooki Mario", "Pink Gold Peach", "Gold Mario", "Dry Bowser", "Funky Kong", "Pauline", "Petey Piranha", "Wiggler", "Kamek", "Peachette", "Larry", "Morton", "Wendy", "Iggy"],
            85: ["Roy", "Lemmy"],
            100: ["Ludwig"],
        },
    ),
])

QUESTIONS.extend([
    # 26. Super Smash Bros. Ultimate playable fighters (89)
    make_q(
        "broad-smash-ultimate-fighter",
        "Name a playable fighter in Super Smash Bros. Ultimate.",
        "Video games", "Fighting games",
        ["https://www.smashbros.com/en_US/fighter/"],
        {
            15: ["Mario", "Luigi", "Pikachu", "Link", "Kirby", "Donkey Kong", "Yoshi", "Samus", "Fox", "Bowser", "Peach", "Sonic", "Pac-Man", "Steve"],
            35: ["Zelda", "Ganondorf", "Mewtwo", "Jigglypuff", "Captain Falcon", "Ness", "Falco", "Marth", "Meta Knight", "Pit", "Wario", "Snake", "Ike", "Pokemon Trainer", "Diddy Kong", "King Dedede", "Lucario", "Mega Man", "Villager", "Cloud", "Sephiroth", "Sora", "Joker", "Inkling", "Isabelle", "Ridley", "King K. Rool", "Banjo & Kazooie"],
            60: ["Sheik", "Dr. Mario", "Pichu", "Young Link", "Roy", "Mr. Game & Watch", "Zero Suit Samus", "Lucas", "Olimar", "R.O.B.", "Toon Link", "Wolf", "Rosalina & Luma", "Little Mac", "Greninja", "Palutena", "Robin", "Shulk", "Bowser Jr.", "Duck Hunt", "Ryu", "Ken", "Corrin", "Bayonetta", "Daisy", "Dark Samus", "Chrom", "Simon", "Richter", "Incineroar", "Piranha Plant", "Hero", "Terry", "Byleth", "Min Min", "Pyra", "Mythra", "Kazuya"],
            85: ["Ice Climbers", "Lucina", "Dark Pit", "Wii Fit Trainer", "Mii Brawler", "Mii Swordfighter", "Mii Gunner", "Alex", "Zombie", "Enderman"],
            100: ["R.O.B."] if False else ["Duck Hunt"] if False else ["Corrin"] if False else ["Alph"],
        },
    ),
    # 27. Official 2024 Summer Olympics sports (32)
    make_q(
        "broad-summer-olympic-sport",
        "Name an official sport on the 2024 Paris Summer Olympics program.",
        "Sports", "Olympics",
        ["https://olympics.com/en/paris-2024/sports"],
        {
            15: [("Athletics", ["Track and field"]), ("Aquatics", ["Swimming", "Diving", "Water polo"]), "Gymnastics", "Basketball", ("Football", ["Soccer"]), "Tennis", "Volleyball", "Boxing", "Cycling", "Golf"],
            35: ["Rowing", "Fencing", "Wrestling", "Judo", "Archery", "Badminton", ("Table tennis", ["Ping pong"]), "Weightlifting", "Skateboarding", "Surfing", "Taekwondo"],
            60: ["Sailing", "Canoeing", "Equestrian", "Handball", ("Hockey", ["Field hockey"]), "Rugby sevens", "Shooting", "Sport climbing", "Triathlon"],
            85: [("Breaking", ["Breakdancing"])],
            100: ["Modern pentathlon"],
        },
    ),
])

QUESTIONS.extend([
    # 28. Official Winter Olympics disciplines (16)
    make_q(
        "broad-winter-olympic-sport",
        "Name an official sport or discipline on the Winter Olympics program (2022–2026).",
        "Sports", "Olympics",
        ["https://olympics.com/en/olympic-games/milano-cortina-2026"],
        {
            15: ["Ice hockey", "Figure skating", "Snowboarding", "Alpine skiing", "Curling"],
            35: ["Speed skating", "Ski jumping", "Bobsleigh", "Cross-country skiing", "Freestyle skiing"],
            60: ["Biathlon", "Luge", "Short track speed skating", "Skeleton"],
            85: ["Nordic combined"],
            100: ["Ski mountaineering"],
        },
    ),
    # 29. Current NBA teams (30)
    make_q(
        "broad-nba-team",
        "Name a current NBA team.",
        "Sports", "Basketball",
        ["https://www.nba.com/teams"],
        {
            15: [("Los Angeles Lakers", ["Lakers"]), ("Boston Celtics", ["Celtics"]), ("Chicago Bulls", ["Bulls"]), ("Golden State Warriors", ["Warriors"]), ("Miami Heat", ["Heat"]), ("New York Knicks", ["Knicks"])],
            35: [("Brooklyn Nets", ["Nets"]), ("Philadelphia 76ers", ["76ers", "Sixers"]), ("Milwaukee Bucks", ["Bucks"]), ("Phoenix Suns", ["Suns"]), ("Dallas Mavericks", ["Mavericks", "Mavs"]), ("Denver Nuggets", ["Nuggets"]), ("San Antonio Spurs", ["Spurs"]), ("LA Clippers", ["Los Angeles Clippers", "Clippers"]), ("Houston Rockets", ["Rockets"]), ("Toronto Raptors", ["Raptors"]), ("Cleveland Cavaliers", ["Cavaliers", "Cavs"])],
            60: [("Atlanta Hawks", ["Hawks"]), ("Detroit Pistons", ["Pistons"]), ("Indiana Pacers", ["Pacers"]), ("Orlando Magic", ["Magic"]), ("Washington Wizards", ["Wizards"]), ("Minnesota Timberwolves", ["Timberwolves", "Wolves"]), ("Oklahoma City Thunder", ["Thunder"]), ("Portland Trail Blazers", ["Trail Blazers", "Blazers"]), ("Utah Jazz", ["Jazz"]), ("Sacramento Kings", ["Kings"])],
            85: [("Charlotte Hornets", ["Hornets"]), ("Memphis Grizzlies", ["Grizzlies"])],
            100: [("New Orleans Pelicans", ["Pelicans"])],
        },
    ),
])

QUESTIONS.extend([
    # 30. Current NFL teams (32)
    make_q(
        "broad-nfl-team",
        "Name a current NFL team.",
        "Sports", "American football",
        ["https://www.nfl.com/teams/"],
        {
            15: [("Dallas Cowboys", ["Cowboys"]), ("New England Patriots", ["Patriots"]), ("Kansas City Chiefs", ["Chiefs"]), ("Green Bay Packers", ["Packers"]), ("San Francisco 49ers", ["49ers", "Niners"]), ("Pittsburgh Steelers", ["Steelers"]), ("New York Giants", ["Giants"])],
            35: [("Philadelphia Eagles", ["Eagles"]), ("Chicago Bears", ["Bears"]), ("Miami Dolphins", ["Dolphins"]), ("Las Vegas Raiders", ["Raiders"]), ("Seattle Seahawks", ["Seahawks"]), ("Denver Broncos", ["Broncos"]), ("New York Jets", ["Jets"]), ("Buffalo Bills", ["Bills"]), ("Baltimore Ravens", ["Ravens"]), ("Los Angeles Rams", ["Rams"]), ("Minnesota Vikings", ["Vikings"]), ("New Orleans Saints", ["Saints"])],
            60: [("Atlanta Falcons", ["Falcons"]), ("Carolina Panthers", ["Panthers"]), ("Cincinnati Bengals", ["Bengals"]), ("Cleveland Browns", ["Browns"]), ("Detroit Lions", ["Lions"]), ("Houston Texans", ["Texans"]), ("Indianapolis Colts", ["Colts"]), ("Los Angeles Chargers", ["Chargers"]), ("Tampa Bay Buccaneers", ["Buccaneers", "Bucs"]), ("Washington Commanders", ["Commanders"]), ("Arizona Cardinals", ["Cardinals"])],
            85: [("Tennessee Titans", ["Titans"])],
            100: [("Jacksonville Jaguars", ["Jaguars"])],
        },
    ),
    # 31. Summer Olympics host cities (all 23 from 1896-2024)
    make_q(
        "broad-summer-olympic-host",
        "Name a city that has hosted the Summer Olympics (1896–2024).",
        "Sports", "Olympics",
        ["https://olympics.com/en/olympic-games"],
        {
            15: ["Paris", "London", "Tokyo", "Athens", "Los Angeles", "Beijing", "Rio de Janeiro", "Sydney"],
            35: ["Rome", "Barcelona", "Atlanta", "Berlin", "Seoul", "Moscow", "Munich", "Montreal", "Mexico City"],
            60: ["Amsterdam", "Stockholm", "Melbourne", "Helsinki"],
            85: ["Antwerp"],
            100: [("St. Louis", ["Saint Louis"])],
        },
    ),
    # 32. Official IBA Cocktails (88 official cocktails)
    make_q(
        "broad-iba-cocktail",
        "Name an official cocktail on the International Bartenders Association (IBA) list.",
        "Food", "Cocktails",
        ["https://iba-world.com/iba-cocktails/"],
        {
            15: ["Margarita", "Mojito", "Martini", "Old Fashioned", "Negroni", "Cosmopolitan", "Daiquiri", "Manhattan", "Bloody Mary", ("Piña Colada", ["Pina Colada"]), "Moscow Mule", "Whiskey Sour", "Espresso Martini"],
            35: ["Long Island Iced Tea", "Mimosa", "Bellini", "Mai Tai", "Caipirinha", "Aperol Spritz", "Cuba Libre", "Tequila Sunrise", "Sex on the Beach", "White Russian", "Black Russian", "Mint Julep", "Gimlet", "French 75", "Sidecar", "Paloma", "Pisco Sour", "Irish Coffee", "Tom Collins", "Gin Fizz", "Dark 'n' Stormy", "Bramble", "Spritz"],
            60: ["Americano", "Aviation", "Boulevardier", "Clover Club", "Corpse Reviver #2", "Last Word", "Paper Plane", "Penicillin", "Naked and Famous", "Sazerac", "Vesper", "Vieux Carré", "Alexander", "Angel Face", "Between the Sheets", "Casino", "John Collins", "Martinez", "Mary Pickford", "Monkey Gland", "Paradise", "Planter's Punch", "Porto Flip", "Ramos Fizz", "Rusty Nail", "Stinger", "Tuxedo", "Whiskey Flip" if False else "Hanky Panky", "Hemingway Special", "Horse's Neck", "Kir", "Sea Breeze", "Singapore Sling", "Zombie", "Barracuda", "Bee's Knees", "Canchanchara", "Fernandito", "French Martini", "Illegal", "Jungle Bird", "Lemon Drop Martini", "New York Sour", "Old Cuban", "Porn Star Martini", "Russian Spring Punch", "Southside", "Spicy Fifty", "Suffering Bastard", "Tipperary", "Tommy's Margarita", "Trinidad Sour", "Ve.n.to", "Yellow Bird"],
            85: ["Chartreuse Swizzle", "Don's Special Daiquiri", "Grand Margarita", "Missionary's Downfall", "Three Dots and a Dash"],
            100: ["Remember the Maine"],
        },
    ),
    # 33. Programming languages (72)
    make_q(
        "broad-programming-language",
        "Name a programming language.",
        "Technology", "Programming",
        ["https://www.tiobe.com/tiobe-index/"],
        {
            15: ["Python", "JavaScript", "Java", "C", ("C Plus Plus", ["C++", "CPP"]), ("C Sharp", ["C#"]), "TypeScript", "PHP", "Ruby", "Go", "Rust", "Swift", "SQL"],
            35: ["Kotlin", "R", "MATLAB", "Perl", "Scala", "Dart", "Lua", "Assembly", "Fortran", "COBOL", "Pascal", "Visual Basic", "Objective-C", "Scratch", "Bash", "PowerShell", "Haskell", "Lisp", "Groovy"],
            60: ["Elixir", "Erlang", "Clojure", "Scheme", "Ada", "Julia", ("F Sharp", ["F#"]), "OCaml", "Prolog", "Smalltalk", "Solidity", "Zig", "Delphi", "ActionScript", "CoffeeScript", "Elm", "Racket", "Forth", "APL", "AWK", "Tcl", "Verilog", "VHDL", "ABAP", "Apex", "D", "Nim", "Crystal"],
            85: ["PureScript", "Vala", "Hack", "LabVIEW", "Mojo", "Gleam", "Odin", "Reason", "ReScript", "Idris", "Mercury", "Eiffel"],
            100: ["Brainfuck" if False else "Ada" if False else "B" if False else "Simula"],
        },
    ),
    # 34. Standard IANA HTTP status codes (63)
    make_q(
        "broad-http-status-code",
        "Name a standard IANA HTTP status code (by number or name, e.g., 404 or Not Found).",
        "Technology", "Web standards",
        ["https://www.iana.org/assignments/http-status-codes/http-status-codes.xhtml"],
        {
            15: [("200", ["OK"]), ("404", ["Not Found"]), ("500", ["Internal Server Error"]), ("403", ["Forbidden"]), ("401", ["Unauthorized"]), ("400", ["Bad Request"]), ("301", ["Moved Permanently"]), ("302", ["Found"])],
            35: [("201", ["Created"]), ("204", ["No Content"]), ("304", ["Not Modified"]), ("405", ["Method Not Allowed"]), ("408", ["Request Timeout"]), ("409", ["Conflict"]), ("418", ["I'm a teapot"]), ("429", ["Too Many Requests"]), ("502", ["Bad Gateway"]), ("503", ["Service Unavailable"]), ("504", ["Gateway Timeout"])],
            60: [("100", ["Continue"]), ("101", ["Switching Protocols"]), ("202", ["Accepted"]), ("206", ["Partial Content"]), ("307", ["Temporary Redirect"]), ("308", ["Permanent Redirect"]), ("402", ["Payment Required"]), ("406", ["Not Acceptable"]), ("410", ["Gone"]), ("411", ["Length Required"]), ("413", ["Content Too Large", "Payload Too Large"]), ("414", ["URI Too Long"]), ("415", ["Unsupported Media Type"]), ("422", ["Unprocessable Content", "Unprocessable Entity"]), ("451", ["Unavailable For Legal Reasons"]), ("501", ["Not Implemented"]), ("505", ["HTTP Version Not Supported"])],
            85: [("102", ["Processing"]), ("103", ["Early Hints"]), ("203", ["Non-Authoritative Information"]), ("205", ["Reset Content"]), ("207", ["Multi-Status"]), ("208", ["Already Reported"]), ("226", ["IM Used"]), ("300", ["Multiple Choices"]), ("303", ["See Other"]), ("407", ["Proxy Authentication Required"]), ("412", ["Precondition Failed"]), ("416", ["Range Not Satisfiable"]), ("417", ["Expectation Failed"]), ("421", ["Misdirected Request"]), ("423", ["Locked"]), ("424", ["Failed Dependency"]), ("425", ["Too Early"]), ("426", ["Upgrade Required"]), ("428", ["Precondition Required"]), ("431", ["Request Header Fields Too Large"]), ("506", ["Variant Also Negotiates"]), ("507", ["Insufficient Storage"]), ("508", ["Loop Detected"]), ("510", ["Not Extended"]), ("511", ["Network Authentication Required"])],
            100: [("418", ["Teapot"])] if False else [("305", ["Use Proxy"])],
        },
    ),
    # 35. Legacy IANA generic top-level domains (23)
    make_q(
        "broad-legacy-gtld",
        "Name a generic top-level internet domain (gTLD) introduced before 2012 (e.g., .com).",
        "Technology", "Internet",
        ["https://www.iana.org/domains/root/db"],
        {
            15: [(".com", ["com"]), (".org", ["org"]), (".net", ["net"]), (".edu", ["edu"]), (".gov", ["gov"])],
            35: [(".info", ["info"]), (".biz", ["biz"]), (".mil", ["mil"]), (".int", ["int"]), (".pro", ["pro"]), (".name", ["name"])],
            60: [(".asia", ["asia"]), (".jobs", ["jobs"]), (".mobi", ["mobi"]), (".museum", ["museum"]), (".travel", ["travel"]), (".xxx", ["xxx"]), (".aero", ["aero"]), (".tel", ["tel"])],
            85: [(".arpa", ["arpa"]), (".cat", ["cat"]), (".coop", ["coop"])],
            100: [(".post", ["post"])],
        },
    ),
    # 36. Standard 104-key US QWERTY keyboard special keys (37)
    make_q(
        "broad-keyboard-special-key",
        "Name a non-alphanumeric key on a standard 104-key US QWERTY keyboard (excluding letters, digits, and punctuation).",
        "Technology", "Computing",
        ["https://www.iso.org/standard/51645.html"],
        {
            15: [("Space", ["Spacebar", "Space bar"]), ("Enter", ["Return"]), "Shift", ("Control", ["Ctrl"]), "Alt", "Tab", ("Escape", ["Esc"]), "Backspace", "Caps Lock"],
            35: [("Delete", ["Del"]), "Insert", "Home", "End", "Page Up", "Page Down", "Up Arrow", "Down Arrow", "Left Arrow", "Right Arrow", ("Windows", ["Win", "Super", "Meta"]), "F1", "F2", "F3", "F4", "F5", "F12"],
            60: ["F6", "F7", "F8", "F9", "F10", "F11", "Print Screen", "Num Lock"],
            85: ["Scroll Lock", ("Pause", ["Break", "Pause/Break"])],
            100: [("Menu", ["Context Menu", "Application"])],
        },
    ),
    # 37. Stringed musical instruments (40)
    make_q(
        "broad-string-instrument",
        "Name a stringed musical instrument (chordophone).",
        "Music", "Instruments",
        ["https://www.britannica.com/art/stringed-instrument"],
        {
            15: ["Guitar", "Violin", "Piano", "Cello", "Harp", "Banjo", "Ukulele", "Viola", "Double bass"],
            35: ["Mandolin", "Sitar", "Harpsichord", "Lute", "Electric guitar", "Bass guitar", "Fiddle", "Lyre", "Zither", "Balalaika", "Dulcimer"],
            60: ["Oud", "Shamisen", "Koto", "Erhu", "Bouzouki", "Guzheng", "Pipa", "Clavichord", "Hurdy-gurdy", "Autoharp", "Charango", "Kora", "Sarangi", "Domra", "Viol", "Rebab"],
            85: ["Theorbo", "Nyckelharpa", "Cimbalom"],
            100: ["Crwth"],
        },
    ),
    # 38. Standard Italian musical tempo and expression markings (36)
    make_q(
        "broad-musical-tempo",
        "Name a standard Italian musical tempo, dynamic, or expression marking.",
        "Music", "Music theory",
        ["https://www.britannica.com/art/tempo-music"],
        {
            15: ["Allegro", "Adagio", "Andante", "Presto", "Forte", "Piano", "Crescendo", "Staccato"],
            35: ["Largo", "Moderato", "Vivace", "Lento", "Fortissimo", "Pianissimo", "Legato", "Pizzicato", "Diminuendo", "Accelerando", "Ritardando", "Fermata"],
            60: ["Grave", "Allegretto", "Prestissimo", "Andantino", "Mezzo-forte", "Mezzo-piano", "Decrescendo", "Rallentando", "Rubato", "Maestoso", "Dolce", "Sforzando", "Marcato", "Cantabile"],
            85: ["Larghissimo"],
            100: ["Smorzando"],
        },
    ),
    # 39. Standard musical key signatures (30)
    make_q(
        "broad-musical-key",
        "Name one of the 30 standard major or minor musical key signatures (e.g., C major or A minor).",
        "Music", "Music theory",
        ["https://www.britannica.com/art/key-signature"],
        {
            15: ["C major", "G major", "F major", "D major", "A minor", "E minor", "D minor"],
            35: ["A major", "E major", ("B-flat major", ["Bb major"]), ("E-flat major", ["Eb major"]), "B minor", "G minor", "C minor", "F minor"],
            60: ["B major", ("A-flat major", ["Ab major"]), ("D-flat major", ["Db major"]), ("F-sharp minor", ["F# minor"]), ("C-sharp minor", ["C# minor"]), ("B-flat minor", ["Bb minor"]), ("G-sharp minor", ["G# minor"])],
            85: [("F-sharp major", ["F# major"]), ("G-flat major", ["Gb major"]), ("C-sharp major", ["C# major"]), ("C-flat major", ["Cb major"]), ("E-flat minor", ["Eb minor"]), ("D-sharp minor", ["D# minor"]), ("A-sharp minor", ["A# minor"])],
            100: [("A-flat minor", ["Ab minor"])],
        },
    ),
    # 40. Major Western art movements and styles (32)
    make_q(
        "broad-art-movement",
        "Name a major Western art movement or style.",
        "Art", "Art history",
        ["https://www.tate.org.uk/art/art-terms"],
        {
            15: ["Renaissance", "Impressionism", "Cubism", "Surrealism", "Baroque", "Pop Art", "Romanticism", "Realism"],
            35: ["Expressionism", "Post-Impressionism", "Art Deco", "Art Nouveau", "Minimalism", "Abstract Expressionism", "Gothic", "Neoclassicism", "Dada", "Rococo"],
            60: ["Fauvism", "Futurism", "Bauhaus", "Constructivism", "Pointillism", "Symbolism", "Mannerism", "Pre-Raphaelite", "Op Art", "Conceptual Art", "Photorealism"],
            85: ["Suprematism", "De Stijl"],
            100: ["Tachisme"],
        },
    ),
    # 41. Tarot Major Arcana (22)
    make_q(
        "broad-tarot-major-arcana",
        "Name one of the 22 Major Arcana cards in a standard Tarot deck.",
        "General knowledge", "Tarot",
        ["https://www.britannica.com/topic/tarot"],
        {
            15: [("The Fool", ["Fool"]), ("Death", ["The Death"]), ("The Lovers", ["Lovers"]), ("The Sun", ["Sun"]), ("The Moon", ["Moon"]), ("The Star", ["Star"])],
            35: [("The Magician", ["Magician"]), ("The Empress", ["Empress"]), ("The Emperor", ["Emperor"]), ("The Devil", ["Devil"]), ("The Tower", ["Tower"]), ("The World", ["World"]), ("Wheel of Fortune", ["The Wheel of Fortune"]), ("Justice", ["The Justice"])],
            60: [("The High Priestess", ["High Priestess"]), ("The Chariot", ["Chariot"]), ("Strength", ["The Strength"]), ("The Hermit", ["Hermit"]), ("The Hanged Man", ["Hanged Man"]), ("Judgement", ["Judgment"])],
            85: [("Temperance", ["The Temperance"])],
            100: [("The Hierophant", ["Hierophant"])],
        },
    ),
    # 42. Oscar Best Animated Feature winners (all 24 from 2001-2024)
    make_q(
        "broad-oscar-animated-feature",
        "Name a film that won the Academy Award for Best Animated Feature (2001–2024).",
        "Movies", "Animation",
        ["https://www.oscars.org/oscars/ceremonies"],
        {
            15: ["Shrek", "Finding Nemo", "Frozen", "Toy Story 3", "Up", "Spirited Away", "The Incredibles", "Inside Out"],
            35: ["Ratatouille", "WALL-E", "Coco", "Zootopia", "Spider-Man: Into the Spider-Verse", "Toy Story 4", "Encanto", "Brave", "Big Hero 6", "Soul"],
            60: ["Happy Feet", "Rango", "The Boy and the Heron", ("Guillermo del Toro's Pinocchio", ["Pinocchio"])],
            85: ["Wallace & Gromit: The Curse of the Were-Rabbit"],
            100: ["Flow"],
        },
    ),
    # 43. Walt Disney Animation Studios feature films (all 63)
    make_q(
        "broad-disney-animated-classic",
        "Name a feature film in the official Walt Disney Animation Studios canon.",
        "Movies", "Animation",
        ["https://disneyanimation.com/films/"],
        {
            15: [("Snow White and the Seven Dwarfs", ["Snow White"]), "Cinderella", "The Lion King", "Aladdin", "Beauty and the Beast", "The Little Mermaid", "Frozen", "Mulan", "Moana", "Tangled", "Bambi", "Dumbo", "Pinocchio"],
            35: ["Peter Pan", "Sleeping Beauty", "Alice in Wonderland", ("One Hundred and One Dalmatians", ["101 Dalmatians"]), "The Jungle Book", "Fantasia", "Lady and the Tramp", "Pocahontas", "Hercules", "Tarzan", "Lilo & Stitch", "Zootopia", "Big Hero 6", "Wreck-It Ralph", "Encanto", "The Princess and the Frog", "The Hunchback of Notre Dame", "Robin Hood", "The Aristocats", "The Fox and the Hound", "Frozen II"],
            60: ["The Sword in the Stone", "The Rescuers", "The Emperor's New Groove", "Atlantis: The Lost Empire", "Treasure Planet", "Brother Bear", "Bolt", "Winnie the Pooh", "Ralph Breaks the Internet", "Raya and the Last Dragon", "Strange World", "Wish", "Moana 2", "The Many Adventures of Winnie the Pooh", "Oliver & Company", "The Great Mouse Detective", "The Rescuers Down Under", "Fantasia 2000", "Dinosaur", "Chicken Little", "Meet the Robinsons"],
            85: ["The Black Cauldron", "Home on the Range", "Saludos Amigos", "The Three Caballeros", "Fun and Fancy Free", "The Adventures of Ichabod and Mr. Toad", "Melody Time"],
            100: ["Make Mine Music"],
        },
    ),
    # 44. Marvel Cinematic Universe feature films (Phases 1-5, 34 films)
    make_q(
        "broad-mcu-film",
        "Name a feature film released in the Marvel Cinematic Universe (2008–2024).",
        "Movies", "Superheroes",
        ["https://www.marvel.com/movies"],
        {
            15: ["Iron Man", "The Avengers", "Avengers: Endgame", "Avengers: Infinity War", "Black Panther", "Guardians of the Galaxy", "Spider-Man: Homecoming", "Spider-Man: No Way Home", "Thor", "Doctor Strange"],
            35: ["Captain America: The First Avenger", "Captain America: The Winter Soldier", "Captain America: Civil War", "Avengers: Age of Ultron", "Thor: Ragnarok", "Ant-Man", "Iron Man 2", "Iron Man 3", "Captain Marvel", "Spider-Man: Far From Home", "Deadpool & Wolverine", "Black Widow", "Guardians of the Galaxy Vol. 2", "Guardians of the Galaxy Vol. 3"],
            60: ["The Incredible Hulk", "Thor: The Dark World", "Ant-Man and the Wasp", "Shang-Chi and the Legend of the Ten Rings", "Eternals", "Doctor Strange in the Multiverse of Madness", "Thor: Love and Thunder", "Black Panther: Wakanda Forever"],
            85: ["Ant-Man and the Wasp: Quantumania"],
            100: ["The Marvels"],
        },
    ),
    # 45. Official Eon James Bond feature films (25)
    make_q(
        "broad-james-bond-film",
        "Name an official James Bond feature film produced by Eon Productions.",
        "Movies", "Action",
        ["https://www.007.com/the-films/"],
        {
            15: ["Goldfinger", "Casino Royale", "Skyfall", "Dr. No", "GoldenEye", "No Time to Die", "Spectre"],
            35: ["From Russia with Love", "Thunderball", "Live and Let Die", "Moonraker", "Diamonds Are Forever", "The Spy Who Loved Me", "Octopussy", "Quantum of Solace", "Die Another Day", "Tomorrow Never Dies"],
            60: ["You Only Live Twice", "On Her Majesty's Secret Service", "The Man with the Golden Gun", "For Your Eyes Only", "A View to a Kill", "The World Is Not Enough"],
            85: ["Licence to Kill"],
            100: ["The Living Daylights"],
        },
    ),
])

QUESTIONS.extend([
    # 46. Buyable properties on a standard US Monopoly board (28)
    make_q(
        "broad-monopoly-property",
        "Name a buyable property, railroad, or utility on a standard U.S. Monopoly board.",
        "Games", "Board games",
        ["https://www.hasbro.com/common/instruct/monins.pdf"],
        {
            15: ["Boardwalk", "Park Place", "Mediterranean Avenue", "Baltic Avenue", "Reading Railroad", "Electric Company", "Water Works"],
            35: ["Pennsylvania Railroad", "B. & O. Railroad", "Short Line", "Oriental Avenue", "Vermont Avenue", "Connecticut Avenue", "New York Avenue", "Illinois Avenue", "Kentucky Avenue", "Pennsylvania Avenue"],
            60: ["St. Charles Place", "States Avenue", "Virginia Avenue", "St. James Place", "Tennessee Avenue", "Indiana Avenue", "Atlantic Avenue", "Pacific Avenue", "North Carolina Avenue"],
            85: ["Marvin Gardens"],
            100: ["Ventnor Avenue"],
        },
    ),
    # 47. Presidents of the United States (all 45 distinct individuals)
    make_q(
        "broad-us-president",
        "Name a President of the United States.",
        "History", "United States",
        ["https://www.whitehouse.gov/about-the-white-house/presidents/"],
        {
            15: ["George Washington", "Abraham Lincoln", "Thomas Jefferson", "Theodore Roosevelt", "Franklin D. Roosevelt", "John F. Kennedy", "Barack Obama", "Donald Trump", "Joe Biden", "Ronald Reagan", "Bill Clinton", "George W. Bush"],
            35: ["John Adams", "James Madison", "Andrew Jackson", "Ulysses S. Grant", "Woodrow Wilson", "Harry S. Truman", "Dwight D. Eisenhower", "Lyndon B. Johnson", "Richard Nixon", "Gerald Ford", "Jimmy Carter", "George H. W. Bush", "Herbert Hoover"],
            60: ["James Monroe", "John Quincy Adams", "Martin Van Buren", "William Henry Harrison", "John Tyler", "James K. Polk", "Zachary Taylor", "James Buchanan", "Andrew Johnson", "Grover Cleveland", "William McKinley", "William Howard Taft", "Warren G. Harding", "Calvin Coolidge"],
            85: ["Millard Fillmore", "Franklin Pierce", "Rutherford B. Hayes", "James A. Garfield", "Benjamin Harrison"],
            100: ["Chester A. Arthur"],
        },
    ),
    # 48. Current official national currencies (ISO 4217 distinct names, 78)
    make_q(
        "broad-world-currency",
        "Name an official national currency currently used by a UN member state (e.g., Euro or Yen).",
        "General knowledge", "Economics",
        ["https://www.iso.org/iso-4217-currency-codes.html"],
        {
            15: ["Dollar", "Euro", "Yen", "Pound", ("Yuan", ["Renminbi"]), "Rupee", "Peso", "Franc", "Ruble", "Won"],
            35: ["Krone", "Krona", "Real", "Lira", "Rand", "Dirham", "Riyal", "Dinar", "Baht", "Dong", "Ringgit", "Rupiah", "Zloty", "Forint", "Koruna", "Shekel", "Sol", "Bolivar", "Naira", "Shilling", "Taka"],
            60: ["Quetzal", "Colón", "Lempira", "Córdoba", "Balboa", "Guaraní", "Boliviano", "Birr", "Cedi", "Kwacha", "Pula", "Kwanza", "Leu", "Lev", "Denar", "Lek", "Hryvnia", "Tenge", "Som", "Manat", "Lari", "Dram", "Kyat", "Kip", "Riel", "Afghani", "Rufiyaa", "Tugrik", "Kina", "Vatu", "Tala", "Gourde", "Florin", "Mark", "Rial", "Piso"],
            85: ["Nakfa", "Dalasi", "Leone", "Lilangeni", "Loti", "Metical", "Ouguiya", "Ariary", "Somoni", "Ngultrum", "Dobra"],
            100: ["Pa'anga"],
        },
    ),
    # 49. Official national languages of sovereign European states (42)
    make_q(
        "broad-european-language",
        "Name a language that has official national status in a sovereign European state.",
        "Languages", "European languages",
        ["https://european-union.europa.eu/principles-countries-history/languages_en", "https://www.coe.int/en/web/portal/46-members-states"],
        {
            15: ["English", "French", "German", "Spanish", "Italian", "Portuguese", "Dutch", "Russian", "Polish", "Greek", "Swedish"],
            35: ["Norwegian", "Danish", "Finnish", "Czech", "Hungarian", "Romanian", "Ukrainian", "Bulgarian", "Croatian", "Serbian", "Slovak", "Turkish", "Irish", "Icelandic", "Catalan"],
            60: ["Slovenian", "Bosnian", "Albanian", "Macedonian", "Estonian", "Latvian", "Lithuanian", "Belarusian", "Maltese", "Luxembourgish", "Georgian", "Armenian", "Azerbaijani", "Montenegrin"],
            85: ["Kazakh"],
            100: ["Romansh"],
        },
    ),
    # 50. Books of the standard 66-book Bible (66)
    make_q(
        "broad-bible-book",
        "Name a book of the Old or New Testament (standard 66-book canon).",
        "Literature", "Religious texts",
        ["https://www.britannica.com/topic/biblical-literature"],
        {
            15: ["Genesis", "Exodus", "Psalms", "Proverbs", "Matthew", "Mark", "Luke", "John", "Revelation", "Acts", "Romans"],
            35: ["Leviticus", "Numbers", "Deuteronomy", "Joshua", "Judges", "Ruth", "Job", "Isaiah", "Jeremiah", "Daniel", "Jonah", "Esther", "Ecclesiastes", "1 Corinthians", "2 Corinthians", "Galatians", "Ephesians", "Philippians", "Hebrews", "James"],
            60: ["1 Samuel", "2 Samuel", "1 Kings", "2 Kings", "1 Chronicles", "2 Chronicles", "Ezra", "Nehemiah", "Song of Solomon", "Lamentations", "Ezekiel", "Hosea", "Joel", "Amos", "Micah", "Malachi", "Colossians", "1 Thessalonians", "2 Thessalonians", "1 Timothy", "2 Timothy", "Titus", "1 Peter", "2 Peter", "1 John", "2 John", "3 John", "Jude"],
            85: ["Obadiah", "Nahum", "Habakkuk", "Zephaniah", "Haggai", "Zechariah"],
            100: ["Philemon"],
        },
    ),
])


def main() -> None:
    assert len(QUESTIONS) == 50, f"Expected 50 questions, got {len(QUESTIONS)}"
    for question in QUESTIONS:
        question["accessibility"] = ACCESSIBILITY_OVERRIDES.get(question["id"], "broad")
    out = ROOT / "broad-overhaul.json"
    out.write_text(json.dumps(QUESTIONS, indent=2, ensure_ascii=False) + "\n")
    total_answers = sum(len(q["answers"]) for q in QUESTIONS)
    pools = sorted(len(q["answers"]) for q in QUESTIONS)
    print(f"Wrote {len(QUESTIONS)} questions ({total_answers} canonical answers, min={pools[0]}, median={pools[len(pools)//2]}, max={pools[-1]}) to {out}")


if __name__ == "__main__":
    main()

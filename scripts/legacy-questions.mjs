const banks = {
  'Name a chemical element whose English name starts with H.': [
    'Hydrogen', 'Helium', 'Hafnium', 'Holmium', 'Hassium',
  ],
  'Name one of the twelve zodiac signs.': [
    'Leo', 'Aries', 'Gemini', 'Cancer', 'Virgo', 'Pisces', 'Taurus', 'Scorpio',
    'Libra', 'Capricorn', 'Aquarius', 'Sagittarius',
  ],
  'Name a standard chess piece other than the king.': [
    'Queen', 'Pawn', 'Knight|Horse', 'Rook|Castle', 'Bishop',
  ],
  'Name a planet in our solar system with at least one moon.': [
    'Earth', 'Mars', 'Jupiter', 'Saturn', 'Neptune', 'Uranus',
  ],
  'Name a month that has exactly 30 days.': [
    'April', 'June', 'September', 'November',
  ],
  'Name a sovereign state that shares a land border with mainland Spain.': [
    'Portugal', 'France', 'Andorra',
  ],
  'Name an official language of Switzerland.': [
    'German', 'French', 'Italian', 'Romansh|Rumantsch',
  ],
  'Name a Great Lake of North America.': [
    'Superior', 'Michigan', 'Ontario', 'Erie', 'Huron',
  ],
  'Name a chemical element whose modern symbol has just one letter.': [
    'Oxygen|O', 'Hydrogen|H', 'Carbon|C', 'Nitrogen|N', 'Sulfur|Sulphur|S',
    'Fluorine|F', 'Iodine|I', 'Potassium|K', 'Boron|B', 'Phosphorus|P',
    'Uranium|U', 'Tungsten|W|Wolfram', 'Vanadium|V', 'Yttrium|Y',
  ],
  'Name a member of ABBA by first name.': [
    'Björn|Bjorn', 'Benny', 'Agnetha', 'Anni-Frid|Frida',
  ],
  'Name a U.S. state that borders Mexico.': [
    'Texas', 'California', 'Arizona', 'New Mexico',
  ],
  'Name a host city of the 1896, 1900, 1904, 1908 or 1912 Summer Olympics.': [
    'Athens', 'Paris', 'London', 'St. Louis|Saint Louis', 'Stockholm',
  ],
  'Name one of the four Galilean moons of Jupiter.': [
    'Europa', 'Io', 'Ganymede', 'Callisto',
  ],
  'Name a primary or secondary color in the traditional red-yellow-blue color wheel.': [
    'Red', 'Blue', 'Yellow', 'Green', 'Orange', 'Purple|Violet',
  ],
  'Name a country that borders Bulgaria.': [
    'Greece', 'Romania', 'Türkiye|Turkey|Turkiye', 'Serbia', 'North Macedonia|Macedonia',
  ],
  'Name a dwarf planet recognized by the International Astronomical Union.': [
    'Pluto', 'Ceres', 'Eris', 'Makemake', 'Haumea',
  ],
  'Name one of the five permanent members of the UN Security Council.': [
    'United States|USA|US|United States of America', 'China|PRC|People\'s Republic of China',
    'Russia|Russian Federation', 'United Kingdom|UK|Britain|Great Britain', 'France',
  ],
  'Name one of the six standard volleyball positions by role.': [
    'Setter', 'Libero', 'Outside hitter|Left side hitter|Wing spiker',
    'Middle blocker|Middle hitter|Middle', 'Opposite hitter|Opposite|Right side hitter',
    'Defensive specialist|DS',
  ],
  'Name a value represented by a single letter in standard Roman numerals.': [
    '1|One|I', '5|Five|V', '10|Ten|X', '50|Fifty|L', '100|One hundred|C',
    '1000|1,000|One thousand|M', '500|Five hundred|D',
  ],
  'Name a European country that contains part of the Alps.': [
    'Switzerland', 'Austria', 'Italy', 'France', 'Germany', 'Slovenia',
    'Liechtenstein', 'Monaco',
  ],
  'Name a standard suit in a French-suited deck of playing cards.': [
    'Hearts|Heart', 'Spades|Spade', 'Diamonds|Diamond', 'Clubs|Club',
  ],
};

export const questions = Object.entries(banks).map(([prompt, answers]) => ({
  prompt,
  answers: answers.map((answer) => answer.split('|')),
}));

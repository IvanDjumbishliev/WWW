const periodicTable = 'https://iupac.org/what-we-do/periodic-table-of-elements/';
const nasaPlanets = 'https://science.nasa.gov/solar-system/planets/';
const nasaVoyager = 'https://science.nasa.gov/mission/voyager/fact-sheet/';

export const scienceQuestions = [
  ['noble-gases', 'Chemistry', 'Name a noble gas with an atomic number below 100.', 'Helium|He,Neon|Ne,Argon|Ar,Xenon|Xe,Krypton|Kr,Radon|Rn', periodicTable],
  ['alkali-metals', 'Chemistry', 'Name an alkali metal.', 'Lithium|Li,Sodium|Na,Potassium|K,Cesium|Caesium|Cs,Rubidium|Rb,Francium|Fr', periodicTable],
  ['alkaline-earth', 'Chemistry', 'Name an alkaline earth metal.', 'Calcium|Ca,Magnesium|Mg,Barium|Ba,Beryllium|Be,Radium|Ra,Strontium|Sr', periodicTable],
  ['halogens', 'Chemistry', 'Name a group 17 element with an atomic number below 100.', 'Chlorine|Cl,Fluorine|F,Iodine|I,Bromine|Br,Astatine|At', periodicTable],
  ['period-two', 'Chemistry', 'Name an element in the second row of the periodic table.', 'Carbon|C,Oxygen|O,Nitrogen|N,Lithium|Li,Neon|Ne,Fluorine|F,Boron|B,Beryllium|Be', periodicTable],
  ['period-three', 'Chemistry', 'Name an element in the third row of the periodic table.', 'Sodium|Na,Aluminium|Aluminum|Al,Silicon|Si,Chlorine|Cl,Magnesium|Mg,Sulfur|Sulphur|S,Argon|Ar,Phosphorus|P', periodicTable],
  ['terrestrial-planets', 'Astronomy', 'Name one of the four terrestrial planets in our solar system.', 'Earth,Mars,Venus,Mercury', nasaPlanets],
  ['ring-planets', 'Astronomy', 'Name a planet in our solar system with a ring system.', 'Saturn,Jupiter,Neptune,Uranus', 'https://science.nasa.gov/learn/basics-of-space-flight/chapter1-2/'],
  ['uranus-moons', 'Astronomy', 'Name one of the five major moons of Uranus.', 'Titania,Oberon,Miranda,Ariel,Umbriel', nasaVoyager],
  ['galilean-orbits', 'Astronomy', 'Name a Galilean moon whose orbit is farther from Jupiter than Europa’s.', 'Ganymede,Callisto', 'https://science.nasa.gov/jupiter/jupiter-moons/'],
  ['ice-giants', 'Astronomy', 'Name one of the two ice giants in our solar system.', 'Neptune,Uranus', nasaPlanets],
  ['un-languages', 'Languages', 'Name one of the official languages of the United Nations.', 'English,French,Spanish,Chinese|Mandarin,Russian,Arabic', 'https://ask.un.org/faq/14463'],
].map(([id, subcategory, prompt, answers, source]) => ({
  id, category: subcategory === 'Languages' ? 'Languages' : 'Science',
  subcategory, prompt, answers: answers.split(',').map((answer) => answer.split('|')), sources: [source],
}));

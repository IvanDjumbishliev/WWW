import { questions } from '../legacy-questions.mjs';
import { scienceQuestions } from '../science';
import { mathematicsQuestions } from '../mathematics';
import { normalizeAnswer } from '../../src/lib/scoring';

import type { CatalogQuestion } from './index';
const tiers = [15, 35, 60, 85];
const categories = [
  'Science', 'General knowledge', 'Games', 'Science', 'General knowledge', 'Geography',
  'Languages', 'Geography', 'Science', 'Music', 'Geography', 'Sports', 'Science',
  'Art', 'Geography', 'Science', 'History', 'Sports', 'General knowledge', 'Geography', 'Games',
];
const states = [
  'Alabama|AL', 'Alaska|AK', 'Arizona|AZ', 'Arkansas|AR', 'California|CA', 'Colorado|CO',
  'Connecticut|CT', 'Delaware|DE', 'Florida|FL', 'Georgia|GA', 'Hawaii|HI', 'Idaho|ID',
  'Illinois|IL', 'Indiana|IN', 'Iowa|IA', 'Kansas|KS', 'Kentucky|KY', 'Louisiana|LA',
  'Maine|ME', 'Maryland|MD', 'Massachusetts|MA', 'Michigan|MI', 'Minnesota|MN',
  'Mississippi|MS', 'Missouri|MO', 'Montana|MT', 'Nebraska|NE', 'Nevada|NV',
  'New Hampshire|NH', 'New Jersey|NJ', 'New Mexico|NM', 'New York|NY',
  'North Carolina|NC', 'North Dakota|ND', 'Ohio|OH', 'Oklahoma|OK', 'Oregon|OR',
  'Pennsylvania|PA', 'Rhode Island|RI', 'South Carolina|SC', 'South Dakota|SD',
  'Tennessee|TN', 'Texas|TX', 'Utah|UT', 'Vermont|VT', 'Virginia|VA',
  'Washington|WA', 'West Virginia|WV', 'Wisconsin|WI', 'Wyoming|WY',
].map((state) => state.split('|'));

const letters = [...'abcdefghijklmnopqrstuvwxyz'];
const stateQuestions = letters.flatMap((letter) => {
  const match = states.filter(([name]) => name.toLowerCase().includes(letter));
  return match.length >= 5 ? [{
    id: 'state-letter-' + letter,
    prompt: `Name a U.S. state that contains the letter ${letter.toUpperCase()}.`,
    category: 'Geography',
    subcategory: 'United States',
    sources: ['https://www.census.gov/library/reference/code-lists/ansi/ansi-codes-for-states.html'],
    answers: match,
  }] : [];
});

const references = [
  'https://iupac.org/what-we-do/periodic-table-of-elements/',
  'https://www.britannica.com/topic/zodiac',
  'https://handbook.fide.com/chapter/e012023',
  'https://science.nasa.gov/solar-system/planets/',
  'https://www.britannica.com/science/Gregorian-calendar',
  'https://github.com/mledoze/countries/blob/master/countries.json',
  'https://www.aboutswitzerland.eda.admin.ch/en/languages',
  'https://archive.epa.gov/emap/archive-emap/web/html/index-36.html',
  'https://iupac.org/what-we-do/periodic-table-of-elements/',
  'https://abbasite.com/story/',
  'https://www.britannica.com/place/United-States',
  'https://www.olympics.com/en/olympic-games',
  'https://science.nasa.gov/jupiter/jupiter-moons/',
  'https://www.britannica.com/art/color/Colour-theory',
  'https://github.com/mledoze/countries/blob/master/countries.json',
  'https://science.nasa.gov/solar-system/planets/',
  'https://main.un.org/securitycouncil/en/content/current-members',
  'https://es.volleyballworld.com/blogs/what-are-the-positions-and-roles-in-volleyball-x5886',
  'https://www.britannica.com/topic/Roman-numeral',
  'https://www.alpconv.org/en/home/convention/contracting-parties/',
  'https://www.britannica.com/topic/playing-card',
];

const mathReferences: Record<string, string> = {
  squares: 'A000290', cubes: 'A000578', triangular: 'A000217', 'two-digit-primes': 'A000040',
  'powers-of-two': 'A000079', factorials: 'A000142', fibonacci: 'A000045',
  abundant: 'A005101', 'deficient-odd': 'A005100', semiprimes: 'A001358',
  'highly-composite': 'A002182', lucas: 'A000032', harshad: 'A005349', 'square-free': 'A005117',
};

const starter = [
  ...questions.map((question, index) => ({
    ...question, id: 'original-' + (index + 1), category: categories[index],
    subcategory: categories[index], sources: [references[index]],
  })),
  ...stateQuestions,
  ...scienceQuestions,
  ...mathematicsQuestions.map((question) => ({ ...question, sources: ['https://oeis.org/' + mathReferences[question.id]] })),
];

const geographyStandouts = ['California', 'New York', 'Texas', 'Florida', 'Hawaii', 'Alaska', 'Washington'];

export const starterCatalog: CatalogQuestion[] = starter.map((item) => {
  const { answers: raw, ...question } = item;
  const ordered: string[][] = [...raw];
  if (question.id.startsWith('state-letter-')) {
    ordered.sort(([a], [b]) => Number(geographyStandouts.includes(b)) - Number(geographyStandouts.includes(a)));
  }
  if (question.id === 'original-18') {
    question.prompt = 'Name a specialized indoor volleyball player role described by Volleyball World.';
    ordered.push(['Serving specialist', 'Serve specialist']);
  }
  return {
    ...question, difficulty: 'mixed',
    answers: ordered.map(([canonical, ...alternatives], index) => ({
      canonical,
      aliases: [...new Map(alternatives.filter((alias) => normalizeAnswer(alias) !== normalizeAnswer(canonical))
        .map((alias) => [normalizeAnswer(alias), alias])).values()],
      points: index === ordered.length - 1 ? 100 : tiers[Math.round(3 * index / Math.max(1, ordered.length - 2))],
    })),
  };
});

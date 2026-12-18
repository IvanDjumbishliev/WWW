export const ACCESSIBILITY_LEVELS = ['broad', 'moderate', 'specialist'] as const;
export type Accessibility = (typeof ACCESSIBILITY_LEVELS)[number];

export type ClassifiableQuestion = {
  id?: string;
  questionId?: string;
  category: string;
  subcategory: string;
  prompt?: string;
  difficulty?: string;
  accessibility?: string | null;
};

const SPECIALIST_SUBCATEGORIES = new Set([
  'Mammal taxonomy',
  'Planetary moons',
  'Pokédex abilities',
  'Pokédex typing',
  'Nobel laureates',
  'Academy Awards',
  'Grammy Awards',
  'Olympic champions',
  'Ancient civilizations',
  'Country languages',
]);

const BROAD_IDS = new Set([
  // Starter broad general-knowledge prompts
  'original-1', 'original-2', 'original-3', 'original-4', 'original-5',
  'original-8', 'original-9', 'original-11', 'original-14', 'original-19',
  'original-20', 'original-21', 'un-languages',
  // Accessible supplement broad prompts
  'geo-eurozone', 'language-eu-official', 'geo-us-canada-border',
  'games-nintendo-system', 'games-zelda-title', 'food-pasta-shape',
  'food-sushi-form', 'food-culinary-herb', 'language-nato',
  'language-greek-letter', 'lit-shakespeare-play', 'astro-iau-constellation',
  'music-brass', 'music-percussion', 'music-woodwind',
  'myth-olympian', 'myth-norse-deity', 'animal-penguin', 'animal-seal',
  'pop-pixar-film', 'pop-ghibli-film',
]);

const SPECIALIST_IDS = new Set([
  'original-12', 'original-18', 'uranus-moons', 'galilean-orbits',
  'lit-oz-books', 'tech-space-telescope', 'astro-saturn-moon', 'chem-scientist-eponym',
  'abundant', 'deficient-odd', 'semiprimes', 'highly-composite',
  'lucas', 'harshad', 'square-free',
  'dex-gen-4', 'dex-gen-5', 'dex-gen-6', 'dex-gen-7', 'dex-gen-8', 'dex-gen-9',
  'dex-gen-1', 'dex-gen-2', 'dex-gen-3', 'dex-legendary', 'dex-mythical',
  // Narrow academic, franchise, and reference-list pools stay available in Expeditions.
  'broad-element-pre-1800', 'broad-human-bone', 'broad-si-unit', 'broad-geological-time',
  'broad-vitamin-mineral', 'broad-cat-breed', 'broad-akc-working-dog',
  'broad-pokemon-starts-m', 'broad-pokemon-starts-s', 'broad-mario-kart-8-racer',
  'broad-smash-ultimate-fighter', 'broad-winter-olympic-sport', 'broad-musical-tempo',
  'broad-musical-key', 'broad-art-movement', 'broad-tarot-major-arcana',
  'broad-oscar-animated-feature', 'broad-disney-animated-classic', 'broad-mcu-film',
  'broad-james-bond-film', 'broad-http-status-code', 'broad-legacy-gtld', 'broad-bible-book',
  'tech-android-dessert', 'tech-macos-california', 'astro-iau-constellation',
  'astro-saturn-moon', 'chem-scientist-eponym', 'chem-gas-room-temp', 'animal-penguin',
  'animal-seal', 'myth-olympian', 'myth-norse-deity', 'pop-pixar-film', 'pop-ghibli-film',
]);

const MODERATE_IDS = new Set([
  'broad-element-ium', 'broad-wild-cat', 'broad-canid-species', 'broad-crocodilian',
  'broad-oceanic-dolphin', 'broad-minecraft-mob', 'broad-summer-olympic-sport',
  'broad-nba-team', 'broad-nfl-team', 'broad-programming-language',
  'broad-string-instrument', 'broad-monopoly-property', 'broad-us-president',
  'broad-european-language', 'language-eu-official', 'games-nintendo-system',
  'games-zelda-title', 'games-smash-64-roster', 'food-pasta-shape', 'food-sushi-form',
  'food-culinary-herb', 'language-nato', 'language-greek-letter', 'lit-shakespeare-play',
  'lit-dickens-novel', 'music-brass', 'music-percussion', 'music-woodwind',
]);

const BROAD_REGION_IDS = new Set([
  'region-south-america', 'region-western-europe', 'region-northern-europe',
  'region-southern-europe', 'region-eastern-europe', 'region-caribbean',
  'region-central-america', 'region-northern-africa', 'region-eastern-asia',
  'region-south-eastern-asia', 'region-southern-asia', 'region-western-asia',
]);

export function isAccessibility(value: unknown): value is Accessibility {
  return value === 'broad' || value === 'moderate' || value === 'specialist';
}

/**
 * Classifies a question's accessibility independently of rarity or answer-pool size.
 * Editorial family overrides take precedence over stored metadata so existing databases
 * immediately use the revised general-play eligibility; remaining explicit metadata wins.
 */
export function classifyAccessibility(question: ClassifiableQuestion): Accessibility {
  const id = (question.id ?? question.questionId ?? '').trim();
  if (SPECIALIST_IDS.has(id)) return 'specialist';
  if (MODERATE_IDS.has(id)) return 'moderate';
  if (isAccessibility(question.accessibility)) return question.accessibility;

  if (id.startsWith('broad-') || BROAD_IDS.has(id) || BROAD_REGION_IDS.has(id)) return 'broad';
  if (SPECIALIST_SUBCATEGORIES.has(question.subcategory)) return 'specialist';

  if (question.subcategory === 'United States' && id.startsWith('state-letter-')) return 'broad';
  if (question.subcategory === 'Land borders') return 'moderate';
  if (question.subcategory === 'World regions') return 'moderate';
  if (question.subcategory === 'Olympic hosts') return 'moderate';
  if (question.subcategory === 'Pokédex traits') return 'moderate';
  if (question.subcategory === 'Pokédex generations') return 'moderate';
  if (question.subcategory === 'Number sequences') return 'moderate';

  if (question.difficulty === 'easy') return 'broad';
  if (question.difficulty === 'hard') return 'specialist';
  return 'moderate';
}

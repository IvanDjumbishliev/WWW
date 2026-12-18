import animals from './animals.json';
import astronomy from './astronomy.json';
import accessibleSupplement from './accessible-supplement.json';
import broadOverhaul from './broad-overhaul.json';
import games from './games.json';
import general from './general-knowledge.json';
import geography from './geography.json';
import history from './history.json';
import languages from './languages.json';
import literature from './literature.json';
import movies from './movies.json';
import music from './music.json';
import science from './science.json';
import sports from './sports.json';

import type { Accessibility } from '../../src/lib/accessibility';

export type CatalogQuestion = {
  id: string;
  prompt: string;
  category: string;
  subcategory: string;
  difficulty: string;
  accessibility?: Accessibility;
  sources: string[];
  answers: { canonical: string; aliases: string[]; points: number }[];
};

export const expandedCatalog: CatalogQuestion[] = [
  ...animals, ...astronomy, ...games, ...general, ...geography, ...history, ...languages,
  ...literature, ...movies, ...music, ...science, ...sports, ...accessibleSupplement,
  ...(broadOverhaul as CatalogQuestion[]),
];

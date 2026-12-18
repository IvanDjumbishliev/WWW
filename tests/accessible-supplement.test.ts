import { describe, expect, it } from 'vitest';
import questions from '../scripts/catalog/accessible-supplement.json';
import rarity from '../scripts/catalog/accessible-supplement-rarity.json';
import { currentAward } from '../scripts/catalog/scoring-edition';
import { expandedCatalog, type CatalogQuestion } from '../scripts/catalog';
import { starterCatalog } from '../scripts/catalog/starter';
import { validateCatalog } from '../scripts/catalog/validate';

const rarityByQuestion = rarity.questions as Record<string, Record<string, {
  points: number; reason: string; familiarityEstimate: string;
}>>;

describe('accessible question supplement', () => {
  it('adds exactly 30 distinct, sourced questions with broad answer pools', () => {
    expect(questions).toHaveLength(30);
    expect(new Set(questions.map(({ id }) => id)).size).toBe(30);
    for (const question of questions) {
      expect(question.answers.length, question.id).toBeGreaterThanOrEqual(10);
      expect(question.sources.every((source) => source.startsWith('https://')), question.id).toBe(true);
      expect(question.answers.filter(({ points }) => points === 100), question.id).toHaveLength(1);
      expect(validateCatalog([question as CatalogQuestion]), question.id).toEqual([]);
    }
  });

  it('gives every answer an explicit rarity rationale and exactly one Overdrive 100-point award', () => {
    for (const question of questions) {
      const editorial = rarityByQuestion[question.id];
      expect(Object.keys(editorial), question.id).toHaveLength(question.answers.length);
      for (const answer of question.answers) {
        const decision = editorial[answer.canonical as keyof typeof editorial];
        expect(decision.reason.length, `${question.id}/${answer.canonical}`).toBeGreaterThan(35);
        expect(decision.familiarityEstimate).toBeTruthy();
        expect(currentAward(question.id, answer.canonical, answer.points)).toBe(decision.points);
      }
      expect(question.answers.filter((answer) => currentAward(question.id, answer.canonical, answer.points) === 100), question.id).toHaveLength(1);
    }
  });

  it('does not duplicate existing question prompts or answer pools', () => {
    expect(validateCatalog([...starterCatalog, ...expandedCatalog])).toEqual([]);
  });
});

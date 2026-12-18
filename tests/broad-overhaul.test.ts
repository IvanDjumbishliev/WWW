import { describe, expect, it } from 'vitest';
import broadOverhaul from '../scripts/catalog/broad-overhaul.json';
import { expandedCatalog, type CatalogQuestion } from '../scripts/catalog';
import { starterCatalog } from '../scripts/catalog/starter';
import { validateCatalog } from '../scripts/catalog/validate';
import { classifyAccessibility } from '../src/lib/accessibility';
import { matchAnswer, normalize, normalizeAnswer } from '../src/lib/scoring';

const fullCatalog = [...starterCatalog, ...expandedCatalog];

describe('question philosophy overhaul', () => {
  it('keeps the existing 50 sourced, unique question pools validated and editorially classified', () => {
    const questions = broadOverhaul as CatalogQuestion[];
    expect(questions).toHaveLength(50);
    expect(new Set(questions.map(({ id }) => id)).size).toBe(50);
    expect(validateCatalog(fullCatalog)).toEqual([]);

    let poolsAtLeast20 = 0;
    for (const question of questions) {
      expect(['broad', 'moderate', 'specialist']).toContain(question.accessibility);
      expect(classifyAccessibility(question), question.id).toBe(question.accessibility);
      expect(question.sources.every((source) => source.startsWith('https://')), question.id).toBe(true);
      expect(question.answers.filter(({ points }) => points === 100), question.id).toHaveLength(1);
      if (question.answers.length >= 20) poolsAtLeast20++;
      const normalizedCanonicals = new Set(question.answers.map(({ canonical }) => normalize(canonical)));
      expect(normalizedCanonicals.size, question.id).toBe(question.answers.length);
    }
    expect(poolsAtLeast20).toBeGreaterThanOrEqual(45);
  });

  it('matches punctuation-sensitive programming languages unambiguously', () => {
    const prog = (broadOverhaul as CatalogQuestion[]).find(({ id }) => id === 'broad-programming-language')!;
    const answers = prog.answers.map((answer) => ({
      canonical: answer.canonical,
      normalized: normalize(answer.canonical),
      aliases: answer.aliases.map((alias) => ({ normalized: normalize(alias), precise: normalizeAnswer(alias) })),
    }));
    expect(matchAnswer('C', answers)).toMatchObject({ type: 'exact', answer: { canonical: 'C' } });
    expect(matchAnswer('C++', answers)).toMatchObject({ type: 'alias', answer: { canonical: 'C Plus Plus' } });
    expect(matchAnswer('C#', answers)).toMatchObject({ type: 'alias', answer: { canonical: 'C Sharp' } });
    expect(matchAnswer('F#', answers)).toMatchObject({ type: 'alias', answer: { canonical: 'F Sharp' } });
  });

  it('classifies existing question families into broad, moderate, and specialist independently of pool size', () => {
    const byId = new Map(fullCatalog.map((question) => [question.id, question]));
    expect(classifyAccessibility(byId.get('broad-landlocked-country')!)).toBe('broad');
    expect(classifyAccessibility(byId.get('dex-gen-1')!)).toBe('specialist');
    expect(classifyAccessibility(byId.get('border-deu')!)).toBe('moderate');
    expect(classifyAccessibility(byId.get('mammal-perissodactyla')!)).toBe('specialist');
    expect(classifyAccessibility(byId.get('nobel-physics-1900')!)).toBe('specialist');
    expect(classifyAccessibility(byId.get('dex-ability-sturdy')!)).toBe('specialist');
  });

  it('overrides stale broad metadata for niche franchise and academic families', () => {
    expect(classifyAccessibility({
      id: 'broad-mcu-film', category: 'Entertainment', subcategory: 'Films', accessibility: 'broad',
    })).toBe('specialist');
    expect(classifyAccessibility({
      id: 'broad-human-bone', category: 'Science', subcategory: 'Anatomy', accessibility: 'broad',
    })).toBe('specialist');
    expect(classifyAccessibility({
      id: 'broad-us-state-capital', category: 'Geography', subcategory: 'United States', accessibility: 'broad',
    })).toBe('broad');
  });
});

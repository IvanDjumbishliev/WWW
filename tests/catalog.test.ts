import { describe, expect, it } from 'vitest';
import { expandedCatalog } from '../scripts/catalog';
import { starterCatalog } from '../scripts/catalog/starter';
import { validateCatalog } from '../scripts/catalog/validate';

const catalog = [...starterCatalog, ...expandedCatalog];

describe('seed question catalog', () => {
  it('validates at least 500 classified, sourced, unique finite pools', () => {
    expect(catalog.length).toBeGreaterThanOrEqual(500);
    expect(validateCatalog(catalog)).toEqual([]);
  });

  it('detects missing references, duplicate prompts, alias collisions and invalid tiers', () => {
    const sample = structuredClone(expandedCatalog[0]);
    sample.sources = [];
    sample.answers[0].aliases.push(sample.answers[1].canonical);
    sample.answers[1].points = 27;
    sample.answers.at(-1)!.points = 85;
    const duplicate = { ...sample, id: sample.id + '-repeat' };
    const problems = validateCatalog([sample, duplicate]).join('\n');
    expect(problems).toMatch(/invalid verification references/);
    expect(problems).toMatch(/duplicate prompt/);
    expect(problems).toMatch(/conflicting canonical name or alias/);
    expect(problems).toMatch(/invalid rarity/);
    expect(problems).toMatch(/exactly one Uncharted/);
    expect(problems).toMatch(/same canonical answer pool/);
  });
});

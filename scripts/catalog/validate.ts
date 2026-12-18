import { isAccessibility } from '../../src/lib/accessibility';
import { normalize, normalizeAnswer, TIERS } from '../../src/lib/scoring';
import { type CatalogQuestion } from './index';

export function validateCatalog(catalog: CatalogQuestion[], version: 1 | 2 = 1) {
  const ids = new Set<string>();
  const prompts = new Set<string>();
  const signatures = new Map<string, string>();
  const problems: string[] = [];
  for (const question of catalog) {
    const fail = (message: string) => problems.push(`${question.id}: ${message}`);
    const prompt = normalize(question.prompt);
    if (!prompt || prompts.has(prompt)) fail('missing or duplicate prompt');
    if (!/^[a-z0-9][a-z0-9-]*$/.test(question.id) || ids.has(question.id)) fail('invalid or duplicate ID');
    if ((!question.category || !question.subcategory) || !['easy', 'mixed', 'hard'].includes(question.difficulty)) fail('invalid classification');
    if (question.accessibility !== undefined && !isAccessibility(question.accessibility)) fail('invalid accessibility level');
    ids.add(question.id);
    prompts.add(prompt);
    if (!question.sources.length || question.sources.some((source) => {
      try { return new URL(source).protocol !== 'https:'; } catch { return true; }
    })) fail('missing or invalid verification references');
    if (question.answers.length < 2) fail('fewer than two answers');
    if (question.answers.filter(({ points }) => points === 100).length !== 1) fail('expected exactly one Uncharted answer');
    const words = new Set<string>();
    const canonicals: string[] = [];
    let last = 0;
    for (const { canonical, points, aliases } of question.answers) {
      if (!points || !(version === 1 ? [15, 35, 60, 85, 100].includes(points) : Object.hasOwn(TIERS, points)) || points < last) fail('invalid rarity or out-of-order tier');
      last = points;
      canonicals.push(normalizeAnswer(canonical));
      for (const word of [canonical, ...aliases]) {
        const key = normalizeAnswer(word);
        if (!key || words.has(key)) fail(`empty or conflicting canonical name or alias: ${word}`);
        words.add(key);
      }
    }
    const signature = canonicals.sort().join('|');
    const duplicate = signatures.get(signature);
    if (duplicate) fail(`same canonical answer pool as ${duplicate}`);
    signatures.set(signature, question.id);
  }
  return problems;
}

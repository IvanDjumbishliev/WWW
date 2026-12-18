import { describe, expect, it } from 'vitest';
import { expandedCatalog } from '../scripts/catalog';
import { currentAward } from '../scripts/catalog/scoring-edition';
import rarityEditorial from '../scripts/catalog/rarity-overrides.json';
import legacyUncharted from '../scripts/catalog/legacy-uncharted.json';
import { matchAnswer, normalize } from '../src/lib/scoring';

function question(id: string) {
  const found = expandedCatalog.find((item) => item.id === id);
  if (!found) throw new Error(`Missing question ${id}`);
  return found;
}

function match(id: string, submission: string) {
  const result = matchAnswer(submission, question(id).answers.map((answer) => ({
    ...answer,
    normalized: normalize(answer.canonical),
    aliases: answer.aliases.map((alias) => ({ normalized: normalize(alias) })),
  })));
  return result.type === 'exact' || result.type === 'alias' ? result.answer : undefined;
}

describe('catalog corrections', () => {
  it('keeps editorial rarity overrides distinct from measured player frequencies', () => {
    const overrides = rarityEditorial.questions as Record<string, Record<string, {
      points: number; reason: string; familiarityEstimate: string;
    }>>;
    expect(rarityEditorial.calibration).toContain('not player-submission frequencies');
    for (const [id, entries] of Object.entries(overrides)) {
      const item = question(id);
      const expectedUncharted = Object.entries(entries).filter(([, value]) => value.points === 100).map(([name]) => name);
      expect(item.answers.filter(({ points }) => points === 100).map(({ canonical }) => canonical)).toEqual(expectedUncharted);
      const awarded = item.answers.map((answer) => ({
        canonical: answer.canonical,
        points: currentAward(id, answer.canonical, answer.points),
      }));
      expect(awarded.filter(({ points }) => points === 100).map(({ canonical }) => canonical))
        .toEqual(expectedUncharted);
      for (const [canonical, entry] of Object.entries(entries)) {
        expect(awarded.find((answer) => answer.canonical === canonical)?.points).toBe(entry.points);
        expect(entry.reason.length).toBeGreaterThan(10);
        expect(entry.familiarityEstimate).toBeTruthy();
      }
    }
    expect(currentAward('dex-gen-2', 'Tyranitar', 85)).toBe(10);
    expect(currentAward('dex-gen-2', 'Celebi', 100)).toBe(15);
    expect(currentAward('dex-gen-3', 'Deoxys', 100)).toBe(30);
    expect(currentAward('oscar-best-picture-1990', 'The Silence of the Lambs', 100)).toBe(15);
    expect(currentAward('nobel-physics-1920', 'Enrico Fermi', 85)).toBe(30);
  });

  it('preserves untouched compiler Uncharted selections by question ID until review', () => {
    expect(legacyUncharted.note).toContain('not popularity estimates');
    for (const [id, canonical] of Object.entries(legacyUncharted.questions)) {
      expect(question(id).answers.filter(({ points }) => points === 100).map(({ canonical: answer }) => answer))
        .toEqual([canonical]);
    }
  });

  it('uses the Countries classifications and rejects Vatican City in UN member questions', () => {
    const regionQuestions = expandedCatalog.filter(({ subcategory }) => subcategory === 'World regions');
    expect(regionQuestions.length).toBeGreaterThan(0);
    for (const { prompt, sources } of regionQuestions) {
      expect(prompt).toContain('in the Countries reference?');
      expect(sources).not.toContain('https://unstats.un.org/unsd/methodology/m49/');
    }

    for (const id of ['border-ita', 'region-southern-europe', 'country-language-italian']) {
      expect(match(id, 'Vatican City')).toBeUndefined();
      expect(match(id, 'VAT')).toBeUndefined();
      expect(question(id).answers.filter(({ points }) => points === 100).map(({ canonical }) => canonical))
        .toEqual(['San Marino']);
    }
  });

  it('matches the corrected Nobel name and the distributor’s short film title', () => {
    expect(match('nobel-medicine-2000', 'Satoshi Omura')?.canonical).toBe('Satoshi Ōmura');
    expect(match('nobel-medicine-2000', 'Ōmura')?.canonical).toBe('Satoshi Ōmura');
    expect(match('nobel-medicine-2000', 'Satoshi &#332;mura')).toBeUndefined();

    for (const id of ['oscar-best-picture-2010', 'oscar-directing-2010', 'oscar-cinematography-2010']) {
      expect(match(id, 'Birdman')?.canonical).toBe('Birdman or (The Unexpected Virtue of Ignorance)');
    }
  });

  it('matches reviewed transpositions only in their intended pool', () => {
    const typos = { Bulbasuar: 'Bulbasaur', Charmadner: 'Charmander', Pikahcu: 'Pikachu' };
    const catalogNames = new Set(expandedCatalog.flatMap(({ answers }) =>
      answers.map(({ canonical }) => normalize(canonical))));
    for (const [typo, canonical] of Object.entries(typos)) {
      expect(catalogNames.has(normalize(typo))).toBe(false);
      expect(match('dex-gen-1', canonical)?.canonical).toBe(canonical);
      expect(match('dex-gen-1', typo)?.canonical).toBe(canonical);
      expect(expandedCatalog.filter(({ id }) => match(id, typo)).map(({ id }) => id)).toEqual(['dex-gen-1']);
    }

    expect(match('dex-gen-1', 'Charizrad')).toBeUndefined();
    expect(match('dex-gen-1', 'Raichu')?.canonical).toBe('Raichu');
  });

  it('awards equal points for the two Nidoran species and requires a qualifier', () => {
    for (const id of ['dex-type-poison', 'dex-ability-poison-point', 'dex-ability-rivalry', 'dex-gen-1']) {
      expect(match(id, 'Nidoran')).toBeUndefined();
      expect(match(id, 'Nidoran mle')).toBeUndefined();
      const points = id === 'dex-gen-1' ? 30 : 10;
      const female = match(id, 'Nidoran F');
      const male = match(id, 'Nidoran♂');
      expect(female?.canonical).toBe('Nidoran♀');
      expect(male?.canonical).toBe('Nidoran♂');
      expect(currentAward(id, female!.canonical, female!.points)).toBe(points);
      expect(currentAward(id, male!.canonical, male!.points)).toBe(points);
    }
  });
});

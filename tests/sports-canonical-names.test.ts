import { describe, expect, it } from 'vitest';
import corrections from '../scripts/catalog/sports-name-corrections.json';
import { expandedCatalog } from '../scripts/catalog';
import { matchAnswer, normalize, normalizeAnswer } from '../src/lib/scoring';

const questions = new Map(expandedCatalog.map((question) => [question.id, question]));

describe('Olympic sports canonical-name corrections', () => {
  it('keeps every verified correction in the compiled sports catalog', () => {
    for (const [questionId, entries] of Object.entries(corrections.questions)) {
      const question = questions.get(questionId);
      expect(question, questionId).toBeDefined();
      expect(question!.sources.length).toBeGreaterThan(2);
      expect(question!.answers.filter(({ points }) => points === 100)).toHaveLength(1);
      for (const correction of Object.values(entries)) {
        const answer = question!.answers.find(({ canonical }) => canonical === correction.canonical);
        expect(answer, `${questionId}: ${correction.canonical}`).toBeDefined();
        expect(answer!.aliases).toEqual(correction.aliases);
        expect(question!.sources).toContain(correction.source);
      }
    }
  });

  it('matches accented and unaccented canonical spellings and registered names', () => {
    const fixtures = [
      ['olympic-gold-rowing-men-s-double-sculls', 'Iztok Čop', 'cop'],
      ['olympic-gold-rowing-men-s-double-sculls', 'Luka Špik', 'spik'],
      ['olympic-gold-rowing-men-s-double-sculls', 'Václav Kozák', 'kozak'],
      ['olympic-gold-gymnastics-men-s-pommelled-horse', 'Marius Urzică', 'urzica'],
      ['olympic-gold-boxing-men-s-flyweight', 'István Énekes', 'enekes'],
      ['olympic-gold-boxing-men-s-bantamweight', 'Pentti Hämäläinen', 'hamalainen'],
      ['olympic-gold-canoeing-women-s-kayak-singles-500-metres', 'Danuta Kozák', 'kozak'],
      ['olympic-gold-archery-men-s-individual', 'Sébastien Flûte', 'flute'],
      ['olympic-gold-rowing-women-s-single-sculls', 'Miroslava Topinková Knapková', 'Mirka Knapková'],
    ] as const;

    for (const [questionId, canonical, acceptedAlias] of fixtures) {
      const question = questions.get(questionId)!;
      const answers = question.answers.map((answer) => ({
        canonical: answer.canonical,
        normalized: normalize(answer.canonical),
        aliases: answer.aliases.map((alias) => ({ normalized: normalize(alias), precise: normalizeAnswer(alias) })),
      }));
      const accentless = canonical.normalize('NFKD').replace(/\p{M}/gu, '');
      expect(matchAnswer(canonical, answers).type).toBe('exact');
      expect(matchAnswer(accentless, answers).type).toBe('exact');
      expect(matchAnswer(acceptedAlias, answers).type).toBe('alias');
    }
  });
});

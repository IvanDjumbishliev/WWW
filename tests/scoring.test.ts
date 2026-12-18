import { describe, expect, it } from 'vitest';
import { matchAnswer, normalize, normalizeAnswer, TIERS, rarityFor } from '../src/lib/scoring';
import { AVATAR_IDS, AVATARS, DEFAULT_AVATAR, isAvatarId, resolveAvatar } from '../src/lib/avatars';
import { isKnownEnglishWordOrPhrase } from '../src/lib/english-word-guard';

describe('answer matching', () => {
  const answers = [
    { canonical: 'United Kingdom', normalized: 'unitedkingdom', aliases: [{ normalized: 'uk' }] },
    { canonical: 'São Paulo', normalized: 'saopaulo', aliases: [{ normalized: 'saopaulocity' }] },
  ];
  it('matches accents and capitalization, abbreviations, and exact aliases', () => {
    expect(normalize('  São   Paulo!  ')).toBe('saopaulo');
    expect(matchAnswer('UNITED KINGDOM', answers)).toEqual({ type: 'exact', answer: answers[0] });
    expect(matchAnswer('UK', answers)).toEqual({ type: 'alias', answer: answers[0] });
    expect(matchAnswer('U.K.', answers)).toEqual({ type: 'alias', answer: answers[0] });
    expect(matchAnswer('são paulo', answers)).toEqual({ type: 'exact', answer: answers[1] });
    expect(matchAnswer('sao paulo city', answers)).toEqual({ type: 'alias', answer: answers[1] });
    expect(matchAnswer('Nidoran female', [{ canonical: 'Nidoran♀', normalized: 'nidoranfemale', aliases: [] }]).type)
      .toBe('exact');
  });
  it('rejects unmatched and ambiguous alternatives', () => {
    expect(matchAnswer('Universal Kingdom', answers)).toEqual({ type: 'rejected' });
    expect(matchAnswer('???', answers)).toEqual({ type: 'rejected' });
    expect(matchAnswer('UK', [...answers, { canonical: 'Unknown', normalized: 'unknown', aliases: [{ normalized: 'uk' }] }]))
      .toEqual({ type: 'ambiguous' });
    expect(matchAnswer('UK', [...answers, { canonical: 'UK', normalized: 'uk', aliases: [] }]))
      .toEqual({ type: 'exact', answer: { canonical: 'UK', normalized: 'uk', aliases: [] } });
  });
  it('hints about conservative one-edit textual typos without scoring them', () => {
    for (const typo of ['saopualo', 'saopauloo', 'saopaul']) {
      expect(matchAnswer(typo, answers)).toEqual({ type: 'spelling_hint' });
    }
    expect(matchAnswer('Itlay', [{ canonical: 'Italy', normalized: 'italy', aliases: [] }]))
      .toEqual({ type: 'spelling_hint' });
    expect(matchAnswer('Chnia', [{ canonical: 'China', normalized: 'china', aliases: [] }]))
      .toEqual({ type: 'spelling_hint' });
    const withAlias = [{ canonical: 'United Kingdom', normalized: 'unitedkingdom', aliases: [{ normalized: 'greatbritain' }] }];
    expect(matchAnswer('greatbritai', withAlias)).toEqual({ type: 'spelling_hint' });
  });
  it('rejects multiple typos, short-name fuzziness, and ambiguous near matches', () => {
    expect(matchAnswer('saopau1x', answers)).toEqual({ type: 'rejected' });
    expect(matchAnswer('ul', answers)).toEqual({ type: 'rejected' });
    const ambiguous = [
      { canonical: 'Planet', normalized: 'planet', aliases: [] },
      { canonical: 'Planer', normalized: 'planer', aliases: [] },
    ];
    expect(matchAnswer('planel', ambiguous)).toEqual({ type: 'ambiguous' });
  });
  it('does not fuzz numeric answers or collapse meaningful punctuation', () => {
    const math = [
      { canonical: '-12', normalized: '12', aliases: [] },
      { canonical: '12', normalized: '12', aliases: [] },
      { canonical: '1/2', normalized: '12', aliases: [] },
      { canonical: 'C', normalized: 'c', aliases: [] },
      { canonical: 'C++', normalized: 'c', aliases: [] },
      { canonical: 'C#', normalized: 'c', aliases: [] },
    ];
    expect(matchAnswer('-12', math)).toEqual({ type: 'exact', answer: math[0] });
    expect(matchAnswer('12', math)).toEqual({ type: 'exact', answer: math[1] });
    expect(matchAnswer('1/2', math)).toEqual({ type: 'exact', answer: math[2] });
    expect(matchAnswer('-13', math)).toEqual({ type: 'rejected' });
    expect(matchAnswer('C++', math)).toEqual({ type: 'exact', answer: math[4] });
    expect(matchAnswer('C#', math)).toEqual({ type: 'exact', answer: math[5] });
    expect(matchAnswer('C', math)).toEqual({ type: 'exact', answer: math[3] });
  });
  it('does not let lossy normalization turn C into C++ or C#', () => {
    expect(matchAnswer('C', [{ canonical: 'C++', normalized: 'c', aliases: [] }])).toEqual({ type: 'rejected' });
    expect(matchAnswer('C', [{ canonical: 'C#', normalized: 'c', aliases: [] }])).toEqual({ type: 'rejected' });
    expect(matchAnswer('C++', [{ canonical: 'C++', normalized: 'c', aliases: [] }]).type).toBe('exact');
  });
  it('matches punctuation and numeric aliases using their precise registered forms', () => {
    const answers = [
      { canonical: 'World War II', normalized: 'worldwarii', aliases: [{ normalized: 'ww2', precise: 'ww2' }] },
      { canonical: 'Song', normalized: 'song', aliases: [{ normalized: 'acdc', precise: 'ac/dc' }] },
    ];
    expect(matchAnswer('WW2', answers)).toEqual({ type: 'alias', answer: answers[0] });
    expect(matchAnswer('AC/DC', answers)).toEqual({ type: 'alias', answer: answers[1] });
    expect(matchAnswer('ACDC', answers)).toEqual({ type: 'rejected' });
    expect(matchAnswer('AC/DC', [{ canonical: 'Song', normalized: 'song', aliases: [{ normalized: 'acdc' }] }]))
      .toEqual({ type: 'rejected' });
    expect(matchAnswer('WW2', [{ canonical: 'World War II', normalized: 'worldwarii', aliases: [{ normalized: 'ww2' }] }]).type)
      .toBe('alias');
    expect(matchAnswer('1 2', [{ canonical: '12', normalized: '12', aliases: [] }])).toEqual({ type: 'rejected' });
    expect(normalizeAnswer('1 2')).not.toBe(normalizeAnswer('12'));
  });
  it('gives conservative short-word spelling hints and rejects ambiguous suggestions', () => {
    for (const [typo, answer] of [['Jpan', 'Japan'], ['Itlay', 'Italy'], ['Chnia', 'China'], ['Frnace', 'France']]) {
      expect(matchAnswer(typo, [{ canonical: answer, normalized: normalize(answer), aliases: [] }]))
        .toEqual({ type: 'spelling_hint' });
    }
    const close = [
      { canonical: 'Japan', normalized: 'japan', aliases: [] },
      { canonical: 'Juan', normalized: 'juan', aliases: [] },
    ];
    expect(matchAnswer('Jpan', close)).toEqual({ type: 'ambiguous' });
  });

  it('auto-corrects clear one-edit typos in single-player while retaining the accepted canonical answer', () => {
    const options = { autoCorrect: true, isKnownWord: isKnownEnglishWordOrPhrase };
    for (const [typo, answer] of [
      ['Itlay', 'Italy'], ['Frnace', 'France'], ['Spagetti', 'Spaghetti'],
      ['Gitar', 'Guitar'], ['Crocodille', 'Crocodile'], ['Pinguin', 'Penguin'],
    ]) {
      expect(matchAnswer(typo, [{ canonical: answer, normalized: normalize(answer), aliases: [] }], options))
        .toMatchObject({ type: 'corrected', correctedTo: answer, answer: { canonical: answer } });
    }
  });

  it('permits a strict two-edit correction for a long misspelling', () => {
    expect(matchAnswer('Elefant', [{ canonical: 'Elephant', normalized: 'elephant', aliases: [] }], {
      autoCorrect: true, isKnownWord: isKnownEnglishWordOrPhrase,
    })).toMatchObject({ type: 'corrected', correctedTo: 'Elephant' });
  });

  it('corrects legitimate aliases but protects valid words and non-unique answers', () => {
    const options = { autoCorrect: true, isKnownWord: isKnownEnglishWordOrPhrase };
    const aliasAnswer = [{ canonical: 'African elephant', normalized: 'africanelephant',
      aliases: [{ normalized: 'elephant', precise: 'Elephant' }] }];
    expect(matchAnswer('Elefant', aliasAnswer, options))
      .toMatchObject({ type: 'corrected', correctedTo: 'Elephant', answer: aliasAnswer[0] });
    expect(matchAnswer('plane', [{ canonical: 'Planet', normalized: 'planet', aliases: [] }], options))
      .toEqual({ type: 'spelling_hint' });
    expect(matchAnswer('Unrelated', [{ canonical: 'Elephant', normalized: 'elephant', aliases: [] }], options))
      .toEqual({ type: 'rejected' });
    const ambiguous = [
      { canonical: 'Japan', normalized: 'japan', aliases: [] },
      { canonical: 'Juan', normalized: 'juan', aliases: [] },
    ];
    expect(matchAnswer('Jpan', ambiguous, options)).toEqual({ type: 'ambiguous' });
  });

  it('keeps exact aliases ahead of nearby fuzzy canonical answers', () => {
    const alias = { canonical: 'Canine', normalized: 'canine', aliases: [{ normalized: 'dog' }] };
    const nearCanonical = { canonical: 'Dogs', normalized: 'dogs', aliases: [] };
    expect(matchAnswer('Dog', [alias, nearCanonical], {
      autoCorrect: true, isKnownWord: isKnownEnglishWordOrPhrase,
    })).toEqual({ type: 'alias', answer: alias });
  });
});

it('maps current and historical scores to Pressure Party tiers', () => {
  expect(Object.values(TIERS).map(({ name }) => name)).toEqual([
    'Miss', 'Baseline', 'Decoy', 'Solid', 'Charged', 'Surge', 'Overdrive',
  ]);
  expect(rarityFor(15, 1).name).toBe('Baseline');
  expect(rarityFor(15, 2).name).toBe('Decoy');
  expect(rarityFor(35, 1).name).toBe('Solid');
});

describe('callsign avatars', () => {
  it('provides eight unique, complete avatars in the published order', () => {
    expect(AVATAR_IDS).toEqual(['volt', 'forge', 'pulse', 'apex', 'nova', 'aegis', 'cipher', 'prism']);
    expect(AVATARS.map(({ id }) => id)).toEqual(AVATAR_IDS);
    expect(new Set(AVATARS.map(({ id }) => id)).size).toBe(8);
    for (const avatar of AVATARS) {
      expect(avatar.label).toBeTruthy();
      expect(avatar.tagline).toBeTruthy();
      expect(avatar.accent).toMatch(/^#[0-9a-f]{6}$/i);
      expect(isAvatarId(avatar.id)).toBe(true);
      expect(resolveAvatar(avatar.id)).toBe(avatar.id);
    }
    expect(DEFAULT_AVATAR).toBe('volt');
  });

  it('falls back safely for old, missing and unknown values', () => {
    for (const value of ['Pip', 'Abysswyrm', 'unknown', '', null, undefined]) {
      expect(isAvatarId(value)).toBe(false);
      expect(resolveAvatar(value)).toBe('volt');
    }
    expect(isAvatarId(42)).toBe(false);
    expect(isAvatarId({})).toBe(false);
  });
});

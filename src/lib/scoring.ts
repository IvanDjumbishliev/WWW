export const TIERS = {
  0: { name: 'Miss', symbol: '⬛', color: '#f27480' },
  10: { name: 'Baseline', symbol: '⬜', color: '#b5c9c7' },
  15: { name: 'Decoy', symbol: '🟧', color: '#ffb28e' },
  30: { name: 'Solid', symbol: '🟦', color: '#65d9ff' },
  60: { name: 'Charged', symbol: '🟩', color: '#45e6af' },
  85: { name: 'Surge', symbol: '🟪', color: '#ac87ff' },
  100: { name: 'Overdrive', symbol: '🟨', color: '#ffd66b' },
} as const;

export type CurrentPoints = keyof typeof TIERS;
export type Points = CurrentPoints | 35;
export const SCORING_VERSION = 2;

export function rarityFor(points: Points, version = SCORING_VERSION) {
  if (points === 35) return TIERS[30];
  if (version === 1 && points === 15) return TIERS[10];
  return TIERS[points];
}

export function normalize(text: string) {
  return text.toLowerCase().replaceAll('♀', 'female').replaceAll('♂', 'male').normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

function editDistanceAtMostTwo(left: string, right: string): number {
  if (Math.abs(left.length - right.length) > 2) return 3;
  const rows = left.length + 1;
  const cols = right.length + 1;
  const distance = Array.from({ length: rows }, () => Array<number>(cols).fill(3));
  for (let i = 0; i < rows; i++) distance[i][0] = Math.min(i, 3);
  for (let j = 0; j < cols; j++) distance[0][j] = Math.min(j, 3);
  for (let i = 1; i < rows; i++) {
    for (let j = Math.max(1, i - 2); j <= Math.min(right.length, i + 2); j++) {
      const replace = distance[i - 1][j - 1] + Number(left[i - 1] !== right[j - 1]);
      distance[i][j] = Math.min(distance[i - 1][j] + 1, distance[i][j - 1] + 1, replace, 3);
      if (i > 1 && j > 1 && left[i - 1] === right[j - 2] && left[i - 2] === right[j - 1]) {
        distance[i][j] = Math.min(distance[i][j], distance[i - 2][j - 2] + 1);
      }
    }
  }
  return distance[left.length][right.length];
}

// Keep punctuation that can change the meaning of mathematical or technical answers.
export function normalizeAnswer(text: string) {
  return text.toLowerCase().replaceAll('♀', ' female').replaceAll('♂', ' male')
    .replace(/[−﹣－]/gu, '-').replace(/[⁄／]/gu, '/').normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/\s+/gu, ' ').trim();
}

export type MatchOutcome<T> =
  | { type: 'exact' | 'alias'; answer: T }
  | { type: 'corrected'; answer: T; correctedTo: string }
  | { type: 'spelling_hint' | 'ambiguous' | 'rejected' };

export type MatchOptions = {
  /** Enabled only for authoritative single-player submissions. */
  autoCorrect?: boolean;
  /** Protect valid words from being silently changed into another answer. */
  isKnownWord?: (value: string) => boolean;
};

export function matchAnswer<T extends { normalized: string; canonical?: string; aliases: { normalized: string; precise?: string | null }[] }>(
  submission: string, answers: T[], options: MatchOptions = {},
) : MatchOutcome<T> {
  const name = normalize(submission);
  if (!name) return { type: 'rejected' };

  const precise = normalizeAnswer(submission);
  const legacyInput = /^[\p{L}\p{N}.\s]+$/u.test(submission) &&
    !(/\p{N}/u.test(submission) && /\s/u.test(submission));
  const plainCanonical = (canonical?: string) => !!canonical && /^[\p{L}\s]+$/u.test(canonical);
  const aliasMatches = (alias: { normalized: string; precise?: string | null }) => alias.precise
    ? normalizeAnswer(alias.precise) === precise ||
      (legacyInput && !/\p{N}/u.test(alias.precise) && !/\p{N}/u.test(submission) &&
        normalizeAnswer(alias.precise).replaceAll('.', '') === precise.replaceAll('.', ''))
    : legacyInput && alias.normalized === name;
  const exactCanonical = answers.filter((answer) => answer.canonical && normalizeAnswer(answer.canonical) === precise);
  if (exactCanonical.length === 1) return { type: 'exact', answer: exactCanonical[0] };
  if (exactCanonical.length > 1) return { type: 'ambiguous' };

  // Legacy keys are lossy. Use them only when doing so cannot erase meaningful
  // punctuation or merge separate numeric tokens.
  if (legacyInput) {
    const exact = answers.filter((answer) => plainCanonical(answer.canonical) && answer.normalized === name);
    if (exact.length === 1) return { type: 'exact', answer: exact[0] };
    if (exact.length > 1) return { type: 'ambiguous' };
    const aliases = answers.filter((answer) => plainCanonical(answer.canonical) && answer.aliases.some(aliasMatches));
    if (aliases.length === 1) return { type: 'alias', answer: aliases[0] };
    if (aliases.length > 1) return { type: 'ambiguous' };
  }

  const preciseAliases = answers.filter((answer) => answer.aliases.some(aliasMatches));
  if (preciseAliases.length === 1) return { type: 'alias', answer: preciseAliases[0] };
  if (preciseAliases.length > 1) return { type: 'ambiguous' };

  // Never fuzzy-match numeric or punctuation-sensitive input.
  if (/\p{N}/u.test(submission) || /[^\p{L}\s]/u.test(submission) || name.length < 4) return { type: 'rejected' };
  const typoMatches = answers.flatMap((answer) => {
    const candidates = [
      ...(plainCanonical(answer.canonical) ? [{ text: answer.canonical!, canonical: true }] : []),
      ...answer.aliases.filter((alias) => /^[\p{L}\s]+$/u.test(alias.precise ?? alias.normalized))
        .map((alias) => ({ text: alias.precise ?? alias.normalized, canonical: false })),
    ].filter(({ text }) => /^\p{L}[\p{L}\s]*$/u.test(text.trim()));
    return candidates.flatMap((candidate) => {
      const normalized = normalize(candidate.text);
      if (normalized.length < 4 || name.length < 4) return [];
      const distance = editDistanceAtMostTwo(name, normalized);
      return distance <= 2 ? [{ answer, text: candidate.text, canonical: candidate.canonical, distance }] : [];
    });
  });
  if (!typoMatches.length) return { type: 'rejected' };
  const bestDistance = Math.min(...typoMatches.map(({ distance }) => distance));
  const bestMatches = typoMatches.filter(({ distance }) => distance === bestDistance);
  const matchedAnswers = [...new Set(bestMatches.map(({ answer }) => answer))];
  if (matchedAnswers.length > 1) return { type: 'ambiguous' };
  if (matchedAnswers.length !== 1) return { type: 'rejected' };

  const targetAnswer = matchedAnswers[0];
  const canonicalMatch = bestMatches.find(({ canonical }) => canonical);
  const correctedTo = canonicalMatch?.text ?? bestMatches[0].text.trim();
  if (!options.autoCorrect || options.isKnownWord?.(submission.trim())) return { type: 'spelling_hint' };
  if (bestDistance === 1 && normalize(correctedTo).length >= 5) {
    return { type: 'corrected', answer: targetAnswer, correctedTo };
  }
  if (bestDistance === 2 && normalize(correctedTo).length >= 8 && name.length >= 7) {
    return { type: 'corrected', answer: targetAnswer, correctedTo };
  }
  return { type: 'spelling_hint' };
}

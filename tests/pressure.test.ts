import { describe, expect, it, vi } from 'vitest';
import { canPassPressureAnswer, keepPressureDeadline, newPressureDeadline } from '../src/lib/pressure';
import { matchAnswer } from '../src/lib/scoring';

describe('Pressure Party fuse timing', () => {
  it('starts a 10–30 second hidden fuse using server time', () => {
    let clock = 50_000;
    const now = () => clock;
    const chooseDuration = vi.fn((min: number) => min);
    expect(newPressureDeadline(now(), chooseDuration)).toBe(60_000);
    expect(chooseDuration).toHaveBeenCalledWith(10_000, 30_001);

    clock += 1_000;
    expect(newPressureDeadline(now(), (min, max) => max - 1)).toBe(81_000);
  });

  it('keeps the shared deadline when at least eight seconds remain and extends shorter time to eight seconds', () => {
    let clock = 100_000;
    const now = () => clock;
    const deadline = now() + 20_000;
    expect(keepPressureDeadline(deadline, now())).toBe(deadline);

    clock = deadline - 8_000;
    expect(keepPressureDeadline(deadline, now())).toBe(deadline);
    clock = deadline - 7_999;
    expect(keepPressureDeadline(deadline, now())).toBe(now() + 8_000);
  });
});

describe('Pressure Party answer acceptance', () => {
  const answers = [
    { canonical: 'Italy', normalized: 'italy', aliases: [{ normalized: 'italianrepublic' }] },
    { canonical: 'China', normalized: 'china', aliases: [] },
  ];

  it('passes only exact or unique alias matches, never uncertain spelling hints', () => {
    expect(canPassPressureAnswer(matchAnswer('Italy', answers))).toBe(true);
    expect(canPassPressureAnswer(matchAnswer('Italian Republic', answers))).toBe(true);
    expect(canPassPressureAnswer(matchAnswer('AC/DC', [
      { canonical: 'Track', normalized: 'track', aliases: [{ normalized: 'acdc', precise: 'ac/dc' }] },
    ]))).toBe(true);
    expect(canPassPressureAnswer(matchAnswer('Itlay', answers))).toBe(false);
    const singlePlayerStyleCorrection = matchAnswer('Itlay', answers, { autoCorrect: true });
    expect(singlePlayerStyleCorrection.type).toBe('corrected');
    expect(canPassPressureAnswer(singlePlayerStyleCorrection)).toBe(false);
    expect(canPassPressureAnswer(matchAnswer('Chnia', answers))).toBe(false);
    expect(canPassPressureAnswer(matchAnswer('Not a place', answers))).toBe(false);
  });
});

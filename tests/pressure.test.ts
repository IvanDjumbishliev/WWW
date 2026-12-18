import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../src/app/api/pressure/route';
import { GET } from '../src/app/api/pressure/stream/route';
import { sameSite } from '../src/lib/auth';
import { canPassPressureAnswer, keepPressureDeadline, newPressureDeadline, pressure } from '../src/lib/pressure';
import { matchAnswer, rarityFor } from '../src/lib/scoring';

const { cookie, db, tx } = vi.hoisted(() => {
  const tx = {
    $queryRaw: vi.fn(),
    pressureRoom: { update: vi.fn(), createMany: vi.fn() },
    pressureMatch: { create: vi.fn() },
  };
  const db = {
    $transaction: (run: (client: typeof tx) => unknown) => run(tx),
    $queryRaw: vi.fn(),
    player: { findUnique: vi.fn(), create: vi.fn() },
  };
  return { cookie: vi.fn(), db, tx };
});

vi.mock('next/headers', () => ({ cookies: async () => ({ get: cookie }) }));
vi.mock('../src/lib/db', () => ({ db }));

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('sameSite', () => {
  const request = (headers: HeadersInit) => new Request('http://internal/api/pressure', { headers });

  it('accepts the request origin and requests without an Origin header', () => {
    expect(sameSite(request({ origin: 'http://internal' }))).toBe(true);
    expect(sameSite(request({}))).toBe(true);
  });

  it('normalizes the configured origin while enforcing the scheme, host and port', () => {
    vi.stubEnv('APP_URL', 'https://party.example/');
    expect(sameSite(request({ origin: 'https://party.example' }))).toBe(true);
    expect(sameSite(request({ origin: 'http://party.example' }))).toBe(false);
    expect(sameSite(request({ origin: 'https://other.example' }))).toBe(false);
    expect(sameSite(request({ origin: 'https://party.example:8080' }))).toBe(false);
  });

  it('rejects cross-site requests even with an allowed origin', () => {
    vi.stubEnv('APP_URL', 'https://party.example/');
    expect(sameSite(request({ origin: 'https://party.example', 'sec-fetch-site': 'cross-site' }))).toBe(false);
  });

  it('rejects foreign origins when APP_URL is invalid or absent', () => {
    vi.stubEnv('APP_URL', 'invalid');
    expect(sameSite(request({ origin: 'https://other.example' }))).toBe(false);
    vi.stubEnv('APP_URL', undefined);
    expect(sameSite(request({ origin: 'https://other.example' }))).toBe(false);
  });
});

describe('Pressure Party room updates', () => {
  const code = 'ABC234';
  const now = 100_000;
  function loadRoom(overrides: Record<string, unknown> = {}) {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const state = {
      phase: 'lobby', host: 'host', revision: 7,
      players: [{ id: 'host', name: 'Host', seen: now, lives: 3, ready: false, avatar: 'volt', meter: 0 }],
      ...overrides,
    };
    tx.$queryRaw.mockResolvedValueOnce([{ state, expiresAt: new Date(now + 60_000) }]);
  }

  it('starts a new room at revision one', async () => {
    tx.$queryRaw.mockResolvedValueOnce([{ avatar: 'volt' }]);
    tx.pressureRoom.createMany.mockResolvedValueOnce({ count: 1 });
    const room = await pressure('host', { action: 'create', name: 'Host' });
    expect(room.revision).toBe(1);
    expect(tx.pressureRoom.createMany.mock.calls[0][0].data.state.revision).toBe(1);
  });

  it('leaves idle legacy rooms at revision zero until a real change', async () => {
    loadRoom({ revision: undefined });
    expect((await pressure('host', { action: 'heartbeat', code })).revision).toBe(0);
    expect(tx.pressureRoom.update).not.toHaveBeenCalled();
    loadRoom({ revision: undefined });
    expect((await pressure('host', { action: 'ready', code })).revision).toBe(1);
    expect(tx.pressureRoom.update.mock.calls[0][0].data.state.revision).toBe(1);
  });

  it('preserves revision history across rematches', async () => {
    loadRoom({ phase: 'finished' });
    expect(await pressure('host', { action: 'rematch', code })).toMatchObject({ revision: 8, phase: 'lobby' });
  });

  it('rejects leave after a match starts', async () => {
    loadRoom({ phase: 'match', deadline: now + 500, holder: 'host', turn: 'turn' });
    await expect(pressure('host', { action: 'leave', code })).rejects.toMatchObject({
      status: 409, message: 'Cannot leave while a match is in progress.',
    });
  });

  it('finishes an expired turn with a missing holder', async () => {
    loadRoom({ phase: 'match', deadline: now, holder: 'missing' });
    const room = await pressure('host', { action: 'heartbeat', code });
    expect(room).toMatchObject({ phase: 'finished', revision: 8, players: [{ winner: true }] });
  });
});

describe('Pressure Party sessions', () => {
  const streamUrl = 'http://internal/api/pressure/stream?code=ABC234';
  const post = (action: string) => POST(new Request('http://internal/api/pressure', {
    method: 'POST', body: JSON.stringify({ action, code: 'ABC234', name: 'Host' }),
  }));

  it('rejects malformed guest cookies before looking up or creating a player', async () => {
    cookie.mockReturnValue({ value: '-'.repeat(36) });
    expect((await post('ready')).status).toBe(403);
    expect(db.player.findUnique).not.toHaveBeenCalled();
    expect(db.player.create).not.toHaveBeenCalled();
  });

  it.each(['create', 'join'])('limits %s before allocating a guest', async (action) => {
    db.$queryRaw.mockResolvedValueOnce([]);
    expect((await post(action)).status).toBe(429);
    expect(db.player.create).not.toHaveBeenCalled();
  });

  it('ends the stream with a named event for a missing session', async () => {
    const response = await GET(new Request(streamUrl));
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/event-stream');
    expect(response.headers.get('cache-control')).toBe('no-cache, no-transform');
    expect(await response.text()).toBe('event: unavailable\ndata: Session expired\n\n');
  });

  it('returns a temporary error when the session lookup fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    cookie.mockReturnValue({ value: crypto.randomUUID() });
    db.player.findUnique.mockRejectedValueOnce(new Error('offline'));
    const response = await GET(new Request(streamUrl));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'Pressure Party is temporarily unavailable.' });
  });

  it('closes an already aborted request without polling', async () => {
    cookie.mockReturnValue({ value: crypto.randomUUID() });
    db.player.findUnique.mockResolvedValueOnce({ id: 'host' });
    const response = await GET(new Request(streamUrl, { signal: AbortSignal.abort() }));
    expect(await response.text()).toBe('');
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });

  it('closes on disconnect even when a pending heartbeat later reports a missing room', async () => {
    cookie.mockReturnValue({ value: crypto.randomUUID() });
    db.player.findUnique.mockResolvedValueOnce({ id: 'host' });
    const pending = Promise.withResolvers<never[]>();
    tx.$queryRaw.mockReturnValueOnce(pending.promise);
    const controller = new AbortController();
    const response = await GET(new Request(streamUrl, { signal: controller.signal }));
    expect(tx.$queryRaw).toHaveBeenCalledOnce();
    controller.abort();
    expect(await response.text()).toBe('');
    pending.resolve([]);
    await new Promise<void>((resolve) => setImmediate(resolve));
  });
});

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


describe('Pressure Party score integration', () => {
  it('uses the current tier for accepted answers and preserves legacy score mappings', () => {
    const answer = { canonical: 'Italy', normalized: 'italy', aliases: [], points: 60 as const };
    const result = matchAnswer('Italy', [answer]);
    expect(canPassPressureAnswer(result)).toBe(true);
    if (canPassPressureAnswer(result)) expect(rarityFor(result.answer.points).name).toBe('Charged');
    expect(rarityFor(35).name).toBe('Solid');
  });
});

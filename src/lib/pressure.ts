import { randomInt, randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { isAvatarId, resolveAvatar, type AvatarId } from './avatars';
import { db } from './db';
import { matchAnswer, rarityFor, type MatchOutcome, type Points } from './scoring';

export class PressureError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

const ACTIVE_WINDOW = 30_000;
const ROOM_DURATION = 3_600_000;
const MAX_LIVES = 5;
const REWARD = 180;
const FUSE_MIN = 10_000;
const FUSE_MAX = 30_000;
const PASS_MIN_REMAINING = 8_000;

export function newPressureDeadline(now: number, random: (min: number, max: number) => number = randomInt) {
  return now + random(FUSE_MIN, FUSE_MAX + 1);
}

export function keepPressureDeadline(deadline: number, now: number) {
  return Math.max(deadline, now + PASS_MIN_REMAINING);
}

export function canPassPressureAnswer<T>(result: MatchOutcome<T>): result is { type: 'exact' | 'alias'; answer: T } {
  return result.type === 'exact' || result.type === 'alias';
}

export type LastAction =
  | { seq: number; type: 'start'; actor: string }
  | { seq: number; type: 'pass'; actor: string; answer: string; points: number; tier: string; lifeGained: boolean }
  | { seq: number; type: 'blast'; actor: string; eliminated: boolean }
  | { seq: number; type: 'win'; actor: string };

export interface PlayerView {
  id: number;
  name: string;
  avatar: AvatarId;
  isHost: boolean;
  ready: boolean;
  lives: number;
  meter: number;
  online: boolean;
  you: boolean;
  holding: boolean;
  winner: boolean;
}

export interface RoomView {
  code: string;
  revision: number;
  phase: 'lobby' | 'match' | 'finished';
  host: boolean;
  players: PlayerView[];
  prompt: string;
  category: string;
  answerCount: number;
  used: string[];
  event: string;
  yourTurn: boolean;
  turn?: string;
  passCount: number;
  matchPasses: number;
  lastAction: LastAction | null;
}

export type Command =
  | { action: 'create'; name: string; avatar?: AvatarId }
  | { action: 'join'; name: string; code: string; avatar?: AvatarId }
  | { action: 'avatar'; code: string; avatar: AvatarId }
  | { action: 'ready' | 'start' | 'heartbeat' | 'rematch' | 'leave'; code: string }
  | { action: 'answer'; code: string; answer: string; turn: string };

type Participant = {
  id: string;
  name: string;
  avatar: AvatarId;
  ready: boolean;
  lives: number;
  meter: number;
  seen: number;
};

type State = {
  revision: number;
  phase: RoomView['phase'];
  host: string;
  players: Participant[];
  holder: string | null;
  deadline: number | null;
  version: string | null;
  prompt: string;
  category: string;
  answerCount: number;
  used: string[];
  winner: string | null;
  event: string;
  turn?: string;
  passCount: number;
  matchPasses: number;
  seq: number;
  lastAction: LastAction | null;
};

function readState(raw: unknown): State {
  type StoredPlayer = Omit<Participant, 'avatar'> & { avatar?: string; character?: string };
  const state = raw as Omit<State, 'players'> & { players: StoredPlayer[] };
  return {
    ...state,
    revision: state.revision ?? 0,
    players: state.players.map(({ character, ...entry }) => ({
      ...entry, avatar: resolveAvatar(entry.avatar ?? character),
    })),
    category: state.category ?? '',
    answerCount: state.answerCount ?? 0,
    passCount: state.passCount ?? 0,
    matchPasses: state.matchPasses ?? 0,
    seq: state.seq ?? 0,
    lastAction: state.lastAction ?? null,
  };
}

function participant(id: string, name: string, seen: number, avatar: AvatarId): Participant {
  return { id, name, avatar, ready: false, lives: 3, meter: 0, seen };
}

function lobby(host: string, players: Participant[], revision = 1, seq = 0): State {
  return {
    phase: 'lobby', host, players, revision, seq,
    holder: null, deadline: null, version: null, winner: null,
    prompt: '', category: '', answerCount: 0, used: [], event: '',
    passCount: 0, matchPasses: 0, lastAction: null,
  };
}

async function newQuestion(tx: Prisma.TransactionClient, state: State, now: number) {
  type Question = { id: string; prompt: string; category: string; accessibility: string; answerCount: number };
  const [version] = await tx.$queryRaw<Question[]>`
    SELECT v.*, (SELECT COUNT(*)::int FROM "Answer" a WHERE a."versionId" = v.id) AS "answerCount"
    FROM (
      SELECT DISTINCT ON (q.id) v.id, v.prompt, q.category, q.accessibility
      FROM "QuestionVersion" v
      JOIN "Question" q ON q.id = v."questionId"
      WHERE q.published
      ORDER BY q.id, v.revision DESC
    ) v
    ORDER BY (v.accessibility <> 'specialist') DESC, (v.id IS DISTINCT FROM ${state.version}) DESC, random()
    LIMIT 1
  `;
  if (!version) throw new PressureError('There are no questions available.', 503);
  state.version = version.id;
  state.prompt = version.prompt;
  state.category = version.category;
  state.answerCount = version.answerCount;
  state.passCount = 0;
  state.deadline = newPressureDeadline(now);
  state.used = [];
  state.turn = randomUUID();
}

function nextHolder(state: State) {
  const index = state.players.findIndex(({ id }) => id === state.holder);
  for (let offset = 1; offset <= state.players.length; offset++) {
    const next = state.players[(index + offset) % state.players.length];
    if (next.lives > 0) return next.id;
  }
  return null;
}

function view(code: string, state: State, player: string, now: number): RoomView {
  return {
    code,
    revision: state.revision,
    phase: state.phase,
    host: state.players.length > 0 && state.host === player,
    players: state.players.map(({ name, id, ready, lives, meter, seen, avatar }, index) => ({
      name,
      avatar,
      id: index,
      isHost: id === state.host,
      ready,
      lives,
      meter,
      online: now - seen < ACTIVE_WINDOW,
      you: id === player,
      holding: id === state.holder,
      winner: id === state.winner,
    })),
    prompt: state.prompt,
    category: state.category,
    answerCount: state.answerCount,
    used: state.used,
    event: state.event,
    yourTurn: state.holder === player,
    turn: state.phase === 'match' ? state.turn : undefined,
    passCount: state.passCount,
    matchPasses: state.matchPasses,
    lastAction: state.lastAction,
  };
}

async function finishMatch(tx: Prisma.TransactionClient, code: string, state: State, winner?: Participant) {
  state.phase = 'finished';
  state.winner = winner?.id ?? null;
  state.holder = null;
  state.deadline = null;
  state.event = winner ? `${winner.name} wins Pressure Party!` : 'Match ended.';
  state.seq++;
  state.lastAction = winner ? { seq: state.seq, type: 'win', actor: winner.name } : null;
  if (winner) {
    await tx.pressureMatch.create({
      data: {
        roomCode: code,
        winnerId: winner.id,
        players: state.players.map(({ id }) => id),
      },
    });
  }
}

async function playerAvatar(tx: Prisma.TransactionClient, player: string, avatar?: AvatarId): Promise<AvatarId> {
  const [record] = await tx.$queryRaw<{ avatar: string }[]>`
    SELECT avatar FROM "Player" WHERE id = ${player} FOR KEY SHARE
  `;
  if (!record) throw new PressureError('Player unavailable.', 404);
  if (!isAvatarId(avatar)) return resolveAvatar(record.avatar);
  await tx.player.update({ where: { id: player }, data: { avatar } });
  return avatar;
}

async function step(tx: Prisma.TransactionClient, code: string, state: State, now: number) {
  if (!state.players.some(({ id, seen }) => id === state.host && now - seen < ACTIVE_WINDOW)) {
    const connected = state.players.find(({ seen }) => now - seen < ACTIVE_WINDOW);
    if (connected) state.host = connected.id;
  }
  if (state.phase !== 'match' || state.deadline === null || now < state.deadline) return;
  const holder = state.players.find(({ id }) => id === state.holder);
  if (!holder) {
    const remaining = state.players.filter(({ lives }) => lives > 0);
    await finishMatch(tx, code, state, remaining[0]);
    return;
  }
  holder.lives = Math.max(0, holder.lives - 1);
  state.event = `${holder.name} lost a life to the pressure.`;
  const remaining = state.players.filter(({ lives }) => lives > 0);
  if (remaining.length <= 1) {
    await finishMatch(tx, code, state, remaining[0]);
    return;
  }
  state.lastAction = { seq: ++state.seq, type: 'blast', actor: holder.name, eliminated: holder.lives === 0 };
  state.holder = nextHolder(state);
  await newQuestion(tx, state, now);
}

export async function pressure(player: string, command: Command): Promise<RoomView> {
  if (command.action === 'create') {
    return db.$transaction(async (tx) => {
      const avatar = await playerAvatar(tx, player, command.avatar);
      const now = Date.now();
      const state = lobby(player, [participant(player, command.name, now, avatar)]);
      const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('');
        const inserted = await tx.pressureRoom.createMany({
          data: { code, state: { ...state }, expiresAt: new Date(now + ROOM_DURATION) },
          skipDuplicates: true,
        });
        if (inserted.count) return view(code, state, player, now);
      }
      throw new PressureError('Could not generate a room code.', 503);
    });
  }
  const code = command.code;
  if (!code) throw new PressureError('Enter a room code.');
  return db.$transaction(async (tx) => {
    const [row] = await tx.$queryRaw<{ state: unknown; expiresAt: Date }[]>`
      SELECT state, "expiresAt" FROM "PressureRoom" WHERE code = ${code} FOR UPDATE
    `;
    const now = Date.now();
    if (!row || row.expiresAt.getTime() <= now) throw new PressureError('Room expired or unavailable.', 404);
    let state = readState(row.state);
    const before = JSON.stringify(state);
    let member = state.players.find(({ id }) => id === player);
    if (command.action === 'join') {
      if (!member && (state.phase !== 'lobby' || state.players.length >= 12)) {
        throw new PressureError('This room is unavailable to new players.', 409);
      }
      const avatar = await playerAvatar(tx, player, command.avatar);
      if (member) member.avatar = avatar;
      else {
        member = participant(player, command.name, now, avatar);
        state.players.push(member);
      }
    }
    if (!member) throw new PressureError('Join this room first.', 403);
    if (command.action !== 'heartbeat' || now - member.seen >= 8_000) member.seen = now;
    await step(tx, code, state, now);
    if (state.phase === 'match' && !state.turn) state.turn = randomUUID();
    let failure = '';
    if (command.action === 'avatar') {
      member.avatar = await playerAvatar(tx, player, command.avatar);
    }
    if (command.action === 'ready' && state.phase === 'lobby') member.ready = !member.ready;
    if (command.action === 'start' && state.phase === 'lobby' && state.host === player) {
      const connected = state.players.filter(({ seen }) => now - seen < ACTIVE_WINDOW);
      if (connected.length < 2 || connected.some(({ ready }) => !ready)) {
        failure = 'At least two connected players must be ready.';
      } else {
        state.players = connected;
        state.phase = 'match';
        state.holder = connected[randomInt(connected.length)].id;
        state.matchPasses = 0;
        state.event = 'Pressure core armed. Pass it fast!';
        state.lastAction = { seq: ++state.seq, type: 'start', actor: member.name };
        await newQuestion(tx, state, now);
      }
    }
    if (command.action === 'rematch' && state.phase === 'finished' && state.host === player) {
      const players = state.players.map(({ id, name, seen, avatar }) => participant(id, name, seen, avatar));
      state = lobby(state.host, players, state.revision, state.seq);
    }
    if (command.action === 'answer') {
      if (state.phase !== 'match' || state.holder !== player || !state.version || state.turn !== command.turn) {
        failure = 'Wait for your turn.';
      } else {
        const answers = await tx.answer.findMany({ where: { versionId: state.version }, include: { aliases: true } });
        const matched = matchAnswer(command.answer, answers);
        if (!canPassPressureAnswer(matched)) failure = 'That answer was not recognized.';
        else if (state.used.includes(matched.answer.canonical)) failure = 'That answer has already been used.';
        else {
          state.used.push(matched.answer.canonical);
          state.passCount++;
          state.matchPasses++;
          state.event = `${member.name} passed the pressure with ${matched.answer.canonical}.`;
          let lifeGained = false;
          if (matched.answer.points >= 60 && member.lives < MAX_LIVES) {
            member.meter += matched.answer.points;
            if (member.meter >= REWARD) {
              member.meter -= REWARD;
              member.lives++;
              lifeGained = true;
            }
          }
          state.lastAction = {
            seq: ++state.seq, type: 'pass', actor: member.name,
            answer: matched.answer.canonical, points: matched.answer.points,
            tier: rarityFor(matched.answer.points as Points).name, lifeGained,
          };
          state.holder = nextHolder(state);
          if (state.used.length === answers.length) await newQuestion(tx, state, now);
          else {
            state.deadline = keepPressureDeadline(state.deadline!, now);
            state.turn = randomUUID();
          }
        }
      }
    }
    if (command.action === 'leave' && state.phase === 'match') {
      failure = 'Cannot leave while a match is in progress.';
    } else if (command.action === 'leave') {
      state.players = state.players.filter(({ id }) => id !== player);
      if (!state.players.length) {
        await tx.pressureRoom.delete({ where: { code } });
        return { data: view(code, lobby(player, [], state.revision + 1), player, now), failure };
      }
      if (state.host === player) {
        state.host = (state.players.find(({ seen }) => now - seen < ACTIVE_WINDOW) ?? state.players[0]).id;
      }
    }
    if (JSON.stringify(state) !== before) {
      state.revision = (state.revision ?? 0) + 1;
      await tx.pressureRoom.update({
        where: { code },
        data: { state: { ...state }, expiresAt: new Date(now + ROOM_DURATION) },
      });
    }
    return { data: view(code, state, player, now), failure };
  }).then(({ data, failure }) => {
    if (failure) throw new PressureError(failure, 409);
    return data;
  });
}

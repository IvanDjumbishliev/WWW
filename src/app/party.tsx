'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { useReducedMotion } from 'motion/react';
import {
  AVATARS,
  DEFAULT_AVATAR,
  isAvatarId,
  type AvatarId,
} from '../lib/avatars';
import {
  applyAudio,
  defaultAudio,
  passCueForPoints,
  playCue,
  prepareAudio,
  type AudioSettings,
} from '../lib/audio';
import type { Command, PlayerView, RoomView } from '../lib/pressure';
import { AvatarEmblem } from './avatar-emblem';
import { PressureCore } from './pressure-core';

const ROOM_STORAGE_KEY = 'pressure-party-room';
const AVATAR_STORAGE_KEY = 'pressure-party-avatar';
const MUTED_STORAGE_KEY = 'pressure-party-muted';
const ROOM_CODE_PATTERN = /^[A-Z2-9]{6}$/;
const MAX_LIVES = 5;
const REWARD_MAX = 180;

function readStorage(storage: 'local' | 'session', key: string): string | null {
  try {
    return (storage === 'local' ? window.localStorage : window.sessionStorage).getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(storage: 'local' | 'session', key: string, value: string): void {
  try {
    (storage === 'local' ? window.localStorage : window.sessionStorage).setItem(key, value);
  } catch {
    // Ignore storage write errors in restricted browsing modes.
  }
}

function removeStorage(storage: 'local' | 'session', key: string): void {
  try {
    (storage === 'local' ? window.localStorage : window.sessionStorage).removeItem(key);
  } catch {
    // Ignore storage removal errors in restricted browsing modes.
  }
}

function clearRoomQueryParam(): void {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('room')) {
      url.searchParams.delete('room');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  } catch {
    // Ignore history API errors in restricted browsing modes.
  }
}

const AVATAR_LOOKUP = Object.fromEntries(AVATARS.map((item) => [item.id, item])) as Record<
  AvatarId,
  (typeof AVATARS)[number]
>;

function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="15"
        fill="#111622"
        stroke="rgba(255,255,255,0.16)"
        strokeWidth="1.5"
      />
      <circle
        cx="32"
        cy="32"
        r="21"
        stroke="#ff7a1a"
        strokeWidth="3.2"
        strokeDasharray="28 6"
        strokeLinecap="round"
      />
      <path d="M35.2 15.5L21.5 33.4H30.8L28.6 48.5L42.5 30.2H33.2L35.2 15.5Z" fill="#f7c948" />
    </svg>
  );
}

function SoundIcon({ muted }: { muted: boolean }) {
  return muted ? (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5L6 9H2v6h4l5 4V5z" />
      <line x1="22" y1="9" x2="16" y2="15" />
      <line x1="16" y1="9" x2="22" y2="15" />
    </svg>
  ) : (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5L6 9H2v6h4l5 4V5z" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function LinkIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function LeaveIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

function LifePips({ lives, compact = false }: { lives: number; compact?: boolean }) {
  return (
    <div
      className="flex items-center gap-1"
      aria-label={`${lives} of ${MAX_LIVES} lives`}
      title={`${lives} / ${MAX_LIVES} lives`}
    >
      {Array.from({ length: MAX_LIVES }, (_, index) => {
        const filled = index < lives;
        const critical = lives === 1 && index === 0;
        const color = filled
          ? critical
            ? '#ff3b5c'
            : lives >= 4
              ? '#22d39b'
              : '#ff7a1a'
          : 'rgba(255,255,255,0.12)';
        return (
          <svg
            key={index}
            width={compact ? 13 : 15}
            height={compact ? 14 : 16}
            viewBox="0 0 16 18"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M8 1.2L14.4 3.8V8.8C14.4 12.6 11.7 15.4 8 16.8C4.3 15.4 1.6 12.6 1.6 8.8V3.8L8 1.2Z"
              fill={filled ? color : 'rgba(255,255,255,0.03)'}
              fillOpacity={filled ? 0.9 : 1}
              stroke={filled ? color : 'rgba(255,255,255,0.16)'}
              strokeWidth="1.2"
            />
          </svg>
        );
      })}
    </div>
  );
}

function EmblemRadioPicker({
  value,
  onChange,
  disabled = false,
  compact = false,
}: {
  value: AvatarId;
  onChange: (next: AvatarId) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeMeta = AVATAR_LOOKUP[value];

  const getRenderedColumns = (): number => {
    const buttons = buttonRefs.current.filter((el): el is HTMLButtonElement => el !== null);
    if (buttons.length < 2) return 1;
    const firstTop = buttons[0].getBoundingClientRect().top;
    let firstRowCount = 0;
    for (const button of buttons) {
      if (Math.abs(button.getBoundingClientRect().top - firstTop) <= 4) {
        firstRowCount += 1;
      } else {
        break;
      }
    }
    if (firstRowCount >= buttons.length) {
      // Single-row layout (e.g. 1x8 desktop compact picker): wrap vertically via -1/+1.
      return 1;
    }
    return Math.max(1, firstRowCount);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % AVATARS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + AVATARS.length) % AVATARS.length;
    else if (event.key === 'ArrowDown') {
      const cols = getRenderedColumns();
      nextIndex = (index + cols) % AVATARS.length;
    } else if (event.key === 'ArrowUp') {
      const cols = getRenderedColumns();
      nextIndex = (index - cols + AVATARS.length) % AVATARS.length;
    } else return;

    event.preventDefault();
    const nextAvatar = AVATARS[nextIndex];
    onChange(nextAvatar.id);
    buttonRefs.current[nextIndex]?.focus();
  };

  if (compact) {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="micro-label text-[#9da9bd]">Callsign Emblem</span>
          <span className="text-xs text-[#9da9bd]">
            <strong className="font-semibold text-white">{activeMeta.label}</strong>
            <span className="hidden sm:inline"> · {activeMeta.tagline}</span>
          </span>
        </div>
        <div
          role="radiogroup"
          aria-label="Change your callsign emblem"
          className="grid grid-cols-4 gap-1.5 sm:grid-cols-8"
        >
          {AVATARS.map((item, index) => {
            const selected = item.id === value;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  buttonRefs.current[index] = el;
                }}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={`${item.label} — ${item.tagline}`}
                tabIndex={selected ? 0 : -1}
                disabled={disabled}
                onClick={() => onChange(item.id)}
                onKeyDown={(event) => handleKeyDown(event, index)}
                className={`group flex flex-col items-center justify-center rounded-xl border px-1.5 py-2 transition ${
                  selected
                    ? 'border-[#ff7a1a]/70 bg-white/[0.08] shadow-[0_0_20px_-6px_rgba(255,122,26,0.5)]'
                    : 'border-white/[0.08] bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.05]'
                }`}
              >
                <AvatarEmblem avatar={item.id} size="sm" active={selected} decorative />
                <span
                  className={`mt-1 text-[10px] font-semibold tracking-wide ${
                    selected ? 'text-white' : 'text-[#9da9bd]'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="micro-label text-[#9da9bd]">Callsign Emblem</span>
        <span
          className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium"
          style={{
            borderColor: `${activeMeta.accent}55`,
            backgroundColor: `${activeMeta.accent}18`,
            color: activeMeta.accent,
          }}
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: activeMeta.accent }}
          />
          {activeMeta.label} · {activeMeta.tagline}
        </span>
      </div>

      <div
        role="radiogroup"
        aria-label="Choose your callsign emblem"
        className="grid grid-cols-4 gap-2"
      >
        {AVATARS.map((item, index) => {
          const selected = item.id === value;
          return (
            <button
              key={item.id}
              ref={(el) => {
                buttonRefs.current[index] = el;
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${item.label} — ${item.tagline}`}
              tabIndex={selected ? 0 : -1}
              disabled={disabled}
              onClick={() => onChange(item.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={`group flex flex-col items-center justify-center rounded-xl border px-2 py-2.5 transition ${
                selected
                  ? 'bg-white/[0.08]'
                  : 'border-white/[0.08] bg-[#0b0e16]/80 hover:border-white/20 hover:bg-white/[0.04]'
              }`}
              style={
                selected
                  ? {
                      borderColor: `${item.accent}aa`,
                      boxShadow: `inset 0 1px 0 rgba(255,255,255,0.12), 0 0 22px -8px ${item.accent}88`,
                    }
                  : undefined
              }
            >
              <AvatarEmblem avatar={item.id} size="md" active={selected} decorative />
              <span
                className={`mt-1.5 text-xs font-semibold ${
                  selected ? 'text-white' : 'text-[#9da9bd] group-hover:text-white'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function OverdriveMeter({ meter, lives }: { meter: number; lives: number }) {
  const clamped = Math.max(0, Math.min(REWARD_MAX, meter));
  const maxed = lives >= MAX_LIVES;
  const cells = [0, 1, 2];

  return (
    <div className="chamber-panel rounded-2xl p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="micro-label text-[#9da9bd]">Overdrive Charge</span>
          {maxed && (
            <span className="micro-label rounded-full border border-[#22d39b]/40 bg-[#22d39b]/15 px-2 py-0.5 text-[#22d39b]">
              MAX 5 LIVES
            </span>
          )}
        </div>
        <span className="telemetry-num text-xs font-bold text-white">
          {clamped}
          <span className="text-[var(--text-dim)]"> / {REWARD_MAX}</span>
        </span>
      </div>

      <div
        role="meter"
        aria-label="Overdrive extra-life charge"
        aria-valuemin={0}
        aria-valuemax={REWARD_MAX}
        aria-valuenow={clamped}
        aria-valuetext={maxed ? 'Maximum 5 lives reached' : `${clamped} of ${REWARD_MAX} points toward extra life`}
        className="mt-2.5 grid grid-cols-3 gap-2"
      >
        {cells.map((cell) => {
          const cellStart = cell * 60;
          const fillPct = Math.max(0, Math.min(100, ((clamped - cellStart) / 60) * 100));
          const full = fillPct >= 100;
          return (
            <div
              key={cell}
              className="relative h-3 overflow-hidden rounded-full border border-white/10 bg-[#07090f]"
            >
              <div
                className="h-full rounded-full transition-[width] duration-300 ease-out"
                style={{
                  width: `${maxed ? 100 : fillPct}%`,
                  background: maxed
                    ? 'linear-gradient(90deg, #16a37f 0%, #22d39b 100%)'
                    : full
                      ? 'linear-gradient(90deg, #22d39b 0%, #f7c948 100%)'
                      : 'linear-gradient(90deg, #ff7a1a 0%, #f7c948 100%)',
                  boxShadow:
                    fillPct > 0 || maxed
                      ? `0 0 12px ${maxed || full ? 'rgba(34,211,155,0.55)' : 'rgba(255,122,26,0.5)'}`
                      : undefined,
                }}
              />
            </div>
          );
        })}
      </div>

      <p className="mt-2 text-xs text-[var(--text-dim)]">
        Max 5 lives · 60+ pt rare answers charge +1 life
      </p>
    </div>
  );
}

function findNextUpId(players: PlayerView[]): number | null {
  const holderIndex = players.findIndex((p) => p.holding);
  if (holderIndex < 0) return null;
  for (let offset = 1; offset <= players.length; offset++) {
    const candidate = players[(holderIndex + offset) % players.length];
    if (candidate.lives > 0 && !candidate.holding) return candidate.id;
  }
  return null;
}

function rankStandings(players: PlayerView[]): Array<{ player: PlayerView; rankLabel: string }> {
  const sorted = [...players].sort((a, b) => {
    if (a.winner !== b.winner) return a.winner ? -1 : 1;
    if (a.lives !== b.lives) return b.lives - a.lives;
    return a.id - b.id;
  });

  const placementNumbers: number[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const current = sorted[i];
    const prev = sorted[i - 1];
    if (i > 0 && current.winner === prev.winner && current.lives === prev.lives) {
      placementNumbers.push(placementNumbers[i - 1]);
    } else {
      placementNumbers.push(i + 1);
    }
  }

  return sorted.map((player, index) => {
    const place = placementNumbers[index];
    const isTied = placementNumbers.filter((entry) => entry === place).length > 1;
    if (player.winner) {
      return { player, rankLabel: '#1' };
    }
    return { player, rankLabel: isTied ? `T#${place}` : `#${place}` };
  });
}

export function Party() {
  const reducedMotion = useReducedMotion() ?? false;

  const [audio, setAudio] = useState<AudioSettings>(defaultAudio);
  const [avatar, setAvatar] = useState<AvatarId>(DEFAULT_AVATAR);
  const [pendingAvatar, setPendingAvatar] = useState<AvatarId | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [invitedCode, setInvitedCode] = useState(false);
  const [answer, setAnswer] = useState('');
  const [room, setRoom] = useState<RoomView>();
  const [watch, setWatch] = useState('');
  const [error, setError] = useState('');
  const [answerError, setAnswerError] = useState('');
  const [rejectShake, setRejectShake] = useState(0);
  const [copiedKind, setCopiedKind] = useState<'link' | 'code' | null>(null);
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);
  const [connected, setConnected] = useState(false);

  const sendingRef = useRef(false);
  const avatarSendingRef = useRef(false);
  const desiredAvatarRef = useRef<AvatarId | null>(null);
  const sessionEpochRef = useRef(0);
  const latestCodeRef = useRef('');
  const latestRevisionRef = useRef(-1);
  const activePhaseRef = useRef<RoomView['phase'] | undefined>(undefined);
  const activeTurnRef = useRef<string | undefined>(undefined);
  const activeYourTurnRef = useRef(false);
  const answerInputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<AudioSettings>(audio);
  const prevRoomRef = useRef<RoomView | undefined>(undefined);
  const lastSeenSeqRef = useRef(-1);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lifeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const turnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    audioRef.current = audio;
    applyAudio(audio);
  }, [audio]);

  // Restore saved avatar, mute preference, active session room, or URL invite code.
  useEffect(() => {
    const savedAvatar = readStorage('local', AVATAR_STORAGE_KEY);
    const savedMuted = readStorage('local', MUTED_STORAGE_KEY);
    const rawInvited =
      new URLSearchParams(window.location.search).get('room')?.trim().toUpperCase() ?? '';
    const invited = ROOM_CODE_PATTERN.test(rawInvited) ? rawInvited : '';
    const rawSavedRoom = readStorage('session', ROOM_STORAGE_KEY)?.trim().toUpperCase() ?? '';
    const savedRoom = ROOM_CODE_PATTERN.test(rawSavedRoom) ? rawSavedRoom : '';

    queueMicrotask(() => {
      if (isAvatarId(savedAvatar)) setAvatar(savedAvatar);
      if (savedMuted === 'true') {
        setAudio((current) => ({ ...current, muted: true }));
      }
      if (savedRoom && (!invited || savedRoom === invited)) {
        setWatch(savedRoom);
        if (invited) clearRoomQueryParam();
        return;
      }
      if (invited) {
        setCode(invited);
        setInvitedCode(true);
      }
    });
  }, []);

  // Cleanup any transient timers on unmount.
  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (lifeTimerRef.current) clearTimeout(lifeTimerRef.current);
      if (turnTimerRef.current) clearTimeout(turnTimerRef.current);
    };
  }, []);

  const clearRoomSession = useCallback((message = '') => {
    sessionEpochRef.current += 1;
    sendingRef.current = false;
    avatarSendingRef.current = false;
    latestCodeRef.current = '';
    latestRevisionRef.current = -1;
    lastSeenSeqRef.current = -1;
    activePhaseRef.current = undefined;
    activeTurnRef.current = undefined;
    activeYourTurnRef.current = false;
    desiredAvatarRef.current = null;
    removeStorage('session', ROOM_STORAGE_KEY);
    setPending(false);
    setPendingAvatar(null);
    setConnected(false);
    setWatch('');
    setRoom(undefined);
    setInvitedCode(false);
    setAnswer('');
    setAnswerError('');
    setRejectShake(0);
    setError(message);
  }, []);

  const ingestRoom = useCallback((nextRoom: RoomView) => {
    const isSameCode = latestCodeRef.current === nextRoom.code;
    if (isSameCode) {
      if (typeof nextRoom.revision === 'number' && nextRoom.revision < latestRevisionRef.current) {
        return;
      }
      if (activeTurnRef.current !== nextRoom.turn || activePhaseRef.current !== nextRoom.phase) {
        setAnswer('');
        setAnswerError('');
        setRejectShake(0);
      }
    } else {
      latestCodeRef.current = nextRoom.code;
      latestRevisionRef.current = -1;
      setAnswer('');
      setAnswerError('');
      setRejectShake(0);
    }

    if (typeof nextRoom.revision === 'number') {
      latestRevisionRef.current = nextRoom.revision;
    }
    activePhaseRef.current = nextRoom.phase;
    activeTurnRef.current = nextRoom.turn;
    activeYourTurnRef.current = nextRoom.phase === 'match' && nextRoom.yourTurn;

    setRoom(nextRoom);

    const self = nextRoom.players.find((player) => player.you);
    if (self && !avatarSendingRef.current) {
      setAvatar(self.avatar);
      writeStorage('local', AVATAR_STORAGE_KEY, self.avatar);
    }
  }, []);

  // Live SSE room subscription.
  useEffect(() => {
    if (!watch) return;
    const epoch = sessionEpochRef.current;
    const stream = new EventSource(`/api/pressure/stream?code=${encodeURIComponent(watch)}`);
    stream.onopen = () => {
      if (epoch !== sessionEpochRef.current) return;
      setConnected(true);
    };
    stream.onmessage = (event) => {
      if (epoch !== sessionEpochRef.current) return;
      setConnected(true);
      try {
        const nextRoom = JSON.parse(event.data) as RoomView;
        ingestRoom(nextRoom);
      } catch {
        // Ignore malformed frame.
      }
    };
    stream.onerror = () => {
      if (epoch !== sessionEpochRef.current) return;
      setConnected(false);
      const closedState =
        typeof EventSource !== 'undefined' && typeof EventSource.CLOSED === 'number'
          ? EventSource.CLOSED
          : 2;
      if (stream.readyState === closedState) {
        stream.close();
        clearRoomSession('Connection to the chamber was closed. Rejoin or create a new chamber.');
      }
    };
    stream.addEventListener('unavailable', () => {
      if (epoch !== sessionEpochRef.current) return;
      stream.close();
      clearRoomSession('That chamber has expired or is no longer available.');
    });
    return () => stream.close();
  }, [watch, ingestRoom, clearRoomSession]);

  // Procedural audio choreography synced to server telemetry & turn transitions.
  useEffect(() => {
    const previous = prevRoomRef.current;
    const settings = audioRef.current;

    if (room) {
      const action = room.lastAction;
      const isSameRoom = previous?.code === room.code;

      if (!isSameRoom) {
        // Initialize sequence baseline on first room snapshot so stale history does not fire.
        lastSeenSeqRef.current = action?.seq ?? 0;
      } else if (action && action.seq > lastSeenSeqRef.current) {
        lastSeenSeqRef.current = Math.max(lastSeenSeqRef.current, action.seq);
        if (action.type === 'start') {
          playCue('start', settings);
        } else if (action.type === 'pass') {
          playCue(passCueForPoints(action.points), settings);
          if (action.lifeGained) {
            if (lifeTimerRef.current) clearTimeout(lifeTimerRef.current);
            lifeTimerRef.current = setTimeout(() => {
              playCue('lifeGain', audioRef.current);
            }, 220);
          }
        } else if (action.type === 'blast') {
          playCue('blast', settings);
        } else if (action.type === 'win') {
          playCue('victory', settings);
        }
      }

      if (
        isSameRoom &&
        room.phase === 'match' &&
        room.yourTurn &&
        (previous?.turn !== room.turn || !previous?.yourTurn)
      ) {
        const delay = action?.type === 'start' ? 240 : 60;
        if (turnTimerRef.current) clearTimeout(turnTimerRef.current);
        turnTimerRef.current = setTimeout(() => {
          playCue('yourTurn', audioRef.current);
        }, delay);
      }
    } else {
      lastSeenSeqRef.current = -1;
    }

    prevRoomRef.current = room;
  }, [room]);

  // Auto-focus #party-answer immediately whenever the player's turn arrives.
  const isYourTurn = room?.phase === 'match' && room.yourTurn;
  const activeTurnId = room?.turn;
  useEffect(() => {
    if (!isYourTurn) return;
    const frame = requestAnimationFrame(() => {
      answerInputRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [isYourTurn, activeTurnId]);

  const toggleMuted = () => {
    setAudio((current) => {
      const next = { ...current, muted: !current.muted };
      prepareAudio(next);
      writeStorage('local', MUTED_STORAGE_KEY, String(next.muted));
      return next;
    });
  };

  const selectAvatarLocally = (next: AvatarId) => {
    prepareAudio(audioRef.current);
    setAvatar(next);
    writeStorage('local', AVATAR_STORAGE_KEY, next);
  };

  const showCopyFeedback = (kind: 'link' | 'code', message: string) => {
    setCopiedKind(kind);
    setNotice(message);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopiedKind(null);
      setNotice('');
    }, 2400);
  };

  const copyRoomText = (kind: 'link' | 'code', roomCode: string) => {
    const text =
      kind === 'link' ? `${window.location.origin}/?room=${roomCode}` : roomCode;
    const successMessage =
      kind === 'link' ? 'Invite link copied to clipboard.' : `Room code ${roomCode} copied.`;
    const fallbackMessage =
      kind === 'link' ? `Share invite: ${text}` : `Share room code ${roomCode}.`;

    void Promise.resolve()
      .then(() => navigator.clipboard.writeText(text))
      .then(() => showCopyFeedback(kind, successMessage))
      .catch(() => showCopyFeedback(kind, fallbackMessage));
  };

  const dispatchCommand = async (command: Command) => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    const requestEpoch = sessionEpochRef.current;
    const submittedTurn = command.action === 'answer' ? command.turn : undefined;
    prepareAudio(audioRef.current);
    setPending(true);
    if (command.action === 'answer') setAnswerError('');
    else setError('');

    try {
      const response = await fetch('/api/pressure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(command),
      });
      const payload = (await response.json().catch(() => ({}))) as RoomView & { error?: string };
      if (requestEpoch !== sessionEpochRef.current) return;
      if (!response.ok) {
        throw new Error(payload.error || 'Unable to complete action.');
      }
      if (command.action === 'leave') {
        const stillInRoom =
          Array.isArray(payload.players) && payload.players.some((player) => player.you);
        if (!stillInRoom) {
          clearRoomSession('');
          return;
        }
        ingestRoom(payload);
        setWatch(payload.code);
        writeStorage('session', ROOM_STORAGE_KEY, payload.code);
        setError('Cannot leave while a match is in progress.');
        return;
      }
      ingestRoom(payload);
      setWatch(payload.code);
      writeStorage('session', ROOM_STORAGE_KEY, payload.code);
      if (command.action === 'create' || command.action === 'join') {
        clearRoomQueryParam();
        setInvitedCode(false);
      }
      if (
        command.action === 'answer' &&
        (activeTurnRef.current === submittedTurn || activeTurnRef.current === payload.turn)
      ) {
        setAnswer('');
        setAnswerError('');
        setRejectShake(0);
      }
    } catch (reason) {
      if (requestEpoch !== sessionEpochRef.current) return;
      const message = reason instanceof Error ? reason.message : 'Connection lost.';
      if (command.action === 'answer') {
        if (
          activePhaseRef.current === 'match' &&
          activeYourTurnRef.current &&
          activeTurnRef.current === submittedTurn
        ) {
          playCue('reject', audioRef.current);
          setAnswerError(message);
          setRejectShake((count) => count + 1);
          requestAnimationFrame(() => {
            if (
              requestEpoch === sessionEpochRef.current &&
              activePhaseRef.current === 'match' &&
              activeYourTurnRef.current &&
              activeTurnRef.current === submittedTurn
            ) {
              answerInputRef.current?.focus();
              answerInputRef.current?.select();
            }
          });
        }
      } else {
        setError(message);
      }
    } finally {
      if (requestEpoch === sessionEpochRef.current) {
        sendingRef.current = false;
        setPending(false);
      }
    }
  };

  const syncLiveAvatar = async (roomCode: string) => {
    if (avatarSendingRef.current) return;
    avatarSendingRef.current = true;
    const startEpoch = sessionEpochRef.current;
    try {
      while (desiredAvatarRef.current !== null) {
        const targetAvatar = desiredAvatarRef.current;
        desiredAvatarRef.current = null;
        const requestEpoch = sessionEpochRef.current;
        const targetCode = latestCodeRef.current || roomCode;
        if (!targetCode) break;

        try {
          const response = await fetch('/api/pressure', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'avatar', code: targetCode, avatar: targetAvatar }),
          });
          const payload = (await response.json().catch(() => ({}))) as RoomView & {
            error?: string;
          };
          if (requestEpoch !== sessionEpochRef.current) return;
          if (!response.ok) {
            throw new Error(payload.error || 'Unable to update emblem.');
          }
          ingestRoom(payload);
        } catch (reason) {
          if (requestEpoch !== sessionEpochRef.current) return;
          const message = reason instanceof Error ? reason.message : 'Unable to update emblem.';
          setError(message);
        }
      }
    } finally {
      if (startEpoch === sessionEpochRef.current) {
        avatarSendingRef.current = false;
        setPendingAvatar(null);
      }
    }
  };

  const handleCreate = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    void dispatchCommand({ action: 'create', name: trimmed, avatar });
  };

  const handleJoin = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    const normalizedCode = code.trim().toUpperCase();
    if (!trimmed || normalizedCode.length !== 6) return;
    void dispatchCommand({ action: 'join', name: trimmed, code: normalizedCode, avatar });
  };

  const handleLiveAvatarChange = (next: AvatarId) => {
    selectAvatarLocally(next);
    if (!room) return;
    setPendingAvatar(next);
    desiredAvatarRef.current = next;
    void syncLiveAvatar(room.code);
  };

  const handleAnswerSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!room || !room.turn || !answer.trim()) return;
    void dispatchCommand({
      action: 'answer',
      code: room.code,
      answer: answer.trim(),
      turn: room.turn,
    });
  };

  const cancelReconnect = () => {
    clearRoomSession('');
  };

  const you = room?.players.find((player) => player.you) ?? null;
  const holder = room?.players.find((player) => player.holding) ?? null;
  const winner = room?.players.find((player) => player.winner) ?? null;
  const connectedPlayers = room?.players.filter((player) => player.online) ?? [];
  const connectedReadyCount = connectedPlayers.filter((player) => player.ready).length;
  const aliveCount = room?.players.filter((player) => player.lives > 0).length ?? 0;
  const nextUpId = room ? findNextUpId(room.players) : null;
  const canStart =
    Boolean(room?.host) &&
    connectedPlayers.length >= 2 &&
    connectedPlayers.every((player) => player.ready);

  const startHint = !room
    ? ''
    : connectedPlayers.length < 2
      ? 'Need at least 2 connected contenders to ignite the core.'
      : !connectedPlayers.every((player) => player.ready)
        ? `Waiting on ${connectedPlayers
            .filter((player) => !player.ready)
            .map((player) => player.name)
            .join(', ')} to arm up.`
        : 'All contenders armed — ready to ignite.';

  const latestUsedAnswer =
    room?.lastAction?.type === 'pass'
      ? room.lastAction.answer
      : room?.used.length
        ? room.used[room.used.length - 1]
        : null;

  const finalStandings = room ? rankStandings(room.players) : [];
  const answerShakeClass =
    rejectShake > 0 && !reducedMotion
      ? rejectShake % 2 === 1
        ? 'answer-shake-a'
        : 'answer-shake-b'
      : '';

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[1140px] flex-col px-3 py-3 sm:px-6 sm:py-6">
      {/* Top Studio Header / Telemetry Bar */}
      <header className="chamber-surface mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 sm:mb-6 sm:px-5 sm:py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5">
            <BrandMark size={30} />
            <div className="leading-none">
              <span className="block font-[var(--font-display)] text-sm font-bold tracking-tight text-white sm:text-base">
                PRESSURE PARTY
              </span>
              {!room && (
                <span className="micro-label text-[10px] text-[var(--text-dim)]">
                  CONTAINMENT ARENA
                </span>
              )}
            </div>
          </div>

          {room && (
            <div className="flex flex-wrap items-center gap-1.5 border-l border-white/10 pl-3">
              <div className="chamber-inset flex items-center gap-2 rounded-lg px-2.5 py-1">
                <span className="micro-label text-[10px] text-[var(--text-dim)]">CHAMBER</span>
                <span className="telemetry-num text-sm font-bold tracking-[0.14em] text-[#ff7a1a]">
                  {room.code}
                </span>
              </div>

              <button
                type="button"
                className="alloy-btn-ghost"
                onClick={() => copyRoomText('link', room.code)}
                aria-label="Copy invite link"
              >
                {copiedKind === 'link' ? (
                  <>
                    <CheckIcon />
                    <span className="text-[#22d39b]">Link Copied</span>
                  </>
                ) : (
                  <>
                    <LinkIcon />
                    <span className="hidden sm:inline">Copy Invite Link</span>
                    <span className="sm:hidden">Invite</span>
                  </>
                )}
              </button>

              <button
                type="button"
                className="alloy-btn-ghost"
                onClick={() => copyRoomText('code', room.code)}
                aria-label="Copy room code"
              >
                {copiedKind === 'code' ? (
                  <>
                    <CheckIcon />
                    <span className="text-[#22d39b]">Code Copied</span>
                  </>
                ) : (
                  <>
                    <CopyIcon />
                    <span className="hidden sm:inline">Copy Code</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {room && (
            <span
              className={`micro-label inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] ${
                connected
                  ? 'border-[#22d39b]/35 bg-[#22d39b]/10 text-[#22d39b]'
                  : 'border-[#f7c948]/40 bg-[#f7c948]/10 text-[#f7c948]'
              }`}
              role="status"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  connected ? 'animate-live-dot bg-[#22d39b]' : 'bg-[#f7c948]'
                }`}
              />
              {connected ? 'LIVE' : 'RECONNECTING'}
            </span>
          )}

          <button
            type="button"
            className="alloy-btn-ghost"
            aria-label={audio.muted ? 'Unmute game audio' : 'Mute game audio'}
            aria-pressed={audio.muted}
            onClick={toggleMuted}
          >
            <SoundIcon muted={audio.muted} />
            <span className="hidden sm:inline">{audio.muted ? 'Muted' : 'Sound On'}</span>
          </button>

          {room && room.phase !== 'match' && (
            <button
              type="button"
              className="alloy-btn-ghost hover:border-[#ff3b5c]/40 hover:text-[#ff738b]"
              disabled={pending}
              onClick={() => void dispatchCommand({ action: 'leave', code: room.code })}
            >
              <LeaveIcon />
              <span>Leave</span>
            </button>
          )}
        </div>
      </header>

      {/* Screen-reader & subtle visual copy confirmation */}
      <div className="sr-only" aria-live="polite" role="status">
        {notice}
      </div>

      {/* Global Alert Banner */}
      {error && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[#ff3b5c]/45 bg-[#ff3b5c]/12 px-4 py-3 text-sm font-medium text-[#ff99ab]"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError('')}
            className="micro-label rounded-md px-2 py-1 text-[#ff99ab] hover:bg-white/10"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Session Reconnect Banner */}
      {watch && (!room || !connected) && (
        <div
          role="status"
          className="chamber-panel mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border-[#f7c948]/35 px-4 py-3"
        >
          <div className="flex items-center gap-2.5 text-sm text-[#f7c948]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#f7c948]" />
            <span>
              Reconnecting to chamber <strong className="telemetry-num">{watch}</strong>…
            </span>
          </div>
          <button type="button" className="alloy-btn-ghost" onClick={cancelReconnect}>
            {room ? 'Disconnect / Exit' : 'Cancel'}
          </button>
        </div>
      )}

      {/* ==================== ENTRY SCREEN ==================== */}
      {!room && !watch && (
        <section className="grid flex-1 items-start gap-5 lg:grid-cols-[1.04fr_0.96fr] lg:gap-6">
          {/* Left Hero & Rules Column */}
          <div className="chamber-surface flex flex-col justify-between gap-6 rounded-3xl p-5 sm:p-8">
            <div>
              <span className="micro-label inline-flex items-center gap-2 rounded-full border border-[#ff7a1a]/35 bg-[#ff7a1a]/12 px-3 py-1 text-[#ff9b52]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#ff7a1a]" />
                MULTIPLAYER HOT-POTATO TRIVIA
              </span>
              <h1 className="mt-4 text-3xl font-bold leading-[1.06] text-white sm:text-5xl">
                Pass the pressure.
                <br />
                <span className="bg-gradient-to-r from-[#f7c948] via-[#ff7a1a] to-[#ff3b5c] bg-clip-text text-transparent">
                  Beat the hidden fuse.
                </span>
              </h1>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#9da9bd] sm:text-base">
                Lock in exact unused answers to hurl the core to the next contender. Go rare to charge Overdrive cells and survive the final breach.
              </p>
            </div>

            <div className="flex justify-center py-1">
              <PressureCore mode="entry" selectedAvatar={avatar} />
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              <div className="chamber-inset rounded-2xl p-3.5">
                <span className="micro-label text-[#ff7a1a]">01 · HIDDEN FUSE</span>
                <p className="mt-1.5 text-xs font-semibold text-white">Hidden 10–30s Fuse</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-dim)]">
                  No countdown clock. Detonates unpredictably on whoever holds the core.
                </p>
              </div>
              <div className="chamber-inset rounded-2xl p-3.5">
                <span className="micro-label text-[#38bdf8]">02 · EXACT MATCH</span>
                <p className="mt-1.5 text-xs font-semibold text-white">Exact Unused Answers Pass</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-dim)]">
                  Canonical answers or aliases pass immediately. Repeats are locked out.
                </p>
              </div>
              <div className="chamber-inset rounded-2xl p-3.5">
                <span className="micro-label text-[#22d39b]">03 · OVERDRIVE</span>
                <p className="mt-1.5 text-xs font-semibold text-white">60+ Pt Rare Answers Charge Extra Lives</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-dim)]">
                  Hit 180 charge points to restore +1 life, up to 5 lives max.
                </p>
              </div>
            </div>
          </div>

          {/* Right Contender Setup Deck */}
          <div className="chamber-surface flex flex-col gap-5 rounded-3xl p-5 sm:p-7">
            <div>
              <span className="micro-label text-[#9da9bd]">CONTENDER SETUP</span>
              <h2 className="mt-1 text-xl font-bold text-white sm:text-2xl">
                Arm Your Callsign
              </h2>
            </div>

            {/* Display Name */}
            <div className="space-y-1.5">
              <label htmlFor="party-name" className="micro-label block text-[#9da9bd]">
                Display Name
              </label>
              <input
                id="party-name"
                className="alloy-input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={24}
                autoComplete="nickname"
                placeholder="Enter your arena name"
                required
              />
            </div>

            {/* 8-Emblem Callsign Picker */}
            <EmblemRadioPicker value={avatar} onChange={selectAvatarLocally} disabled={pending} />

            {/* Create Chamber CTA */}
            <div className="pt-1">
              <button
                type="button"
                className="alloy-btn-primary w-full py-3.5 text-base"
                disabled={!name.trim() || pending}
                onClick={handleCreate}
              >
                {pending ? 'Opening Chamber…' : 'Create Chamber'}
              </button>
              {!name.trim() && (
                <p className="mt-1.5 text-center text-xs text-[var(--text-dim)]">
                  Enter a display name above to create or join a chamber.
                </p>
              )}
            </div>

            {/* Divider */}
            <div className="relative flex items-center py-0.5">
              <div className="flex-1 border-t border-white/10" />
              <span className="micro-label px-3 text-[10px] text-[var(--text-dim)]">
                OR JOIN EXISTING CHAMBER
              </span>
              <div className="flex-1 border-t border-white/10" />
            </div>

            {/* Join Existing Chamber Card */}
            <form
              onSubmit={handleJoin}
              className={`rounded-2xl border p-4 transition ${
                invitedCode
                  ? 'border-[#ff7a1a]/65 bg-[#ff7a1a]/[0.08] shadow-[0_0_32px_-12px_rgba(255,122,26,0.45)]'
                  : 'border-white/[0.08] bg-[#0a0d14]/70'
              }`}
            >
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <label htmlFor="party-code" className="micro-label text-[#9da9bd]">
                  6-Character Room Code
                </label>
                {invitedCode && (
                  <span className="micro-label rounded-full border border-[#ff7a1a]/50 bg-[#ff7a1a]/20 px-2.5 py-0.5 text-[10px] text-[#ff9b52]">
                    INVITE LINK DETECTED
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  id="party-code"
                  className="alloy-input telemetry-num text-center text-lg font-bold tracking-[0.22em] uppercase sm:flex-1 sm:text-left"
                  value={code}
                  onChange={(event) => {
                    const next = event.target.value.toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6);
                    setCode(next);
                  }}
                  maxLength={6}
                  spellCheck={false}
                  autoCapitalize="characters"
                  placeholder="ABCDEF"
                />
                <button
                  type="submit"
                  className={invitedCode ? 'alloy-btn-primary sm:min-w-[146px]' : 'alloy-btn sm:min-w-[146px]'}
                  disabled={!name.trim() || code.length !== 6 || pending}
                >
                  Join Chamber
                </button>
              </div>
            </form>
          </div>
        </section>
      )}

      {/* ==================== LOBBY SCREEN ==================== */}
      {room && room.phase === 'lobby' && (
        <section className="grid flex-1 items-start gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
          {/* Left Readiness Core & Action Console */}
          <div className="chamber-surface flex flex-col items-center gap-5 rounded-3xl p-5 sm:p-6">
            <PressureCore
              mode="lobby"
              readyCount={connectedReadyCount}
              totalPlayers={connectedPlayers.length}
            />

            <div className="w-full space-y-3">
              <button
                type="button"
                className={you?.ready ? 'alloy-btn w-full py-3.5' : 'alloy-btn-emerald w-full py-3.5'}
                disabled={pending}
                onClick={() => void dispatchCommand({ action: 'ready', code: room.code })}
              >
                {you?.ready ? 'Stand Down (Unready)' : 'Ready Up'}
              </button>

              {room.host && (
                <div className="space-y-2">
                  <button
                    type="button"
                    className="alloy-btn-primary w-full py-3.5 text-base"
                    disabled={!canStart || pending}
                    aria-describedby="lobby-start-hint"
                    onClick={() => void dispatchCommand({ action: 'start', code: room.code })}
                  >
                    Start Match
                  </button>
                  <p
                    id="lobby-start-hint"
                    className={`wrap-safe text-center text-xs ${
                      canStart ? 'text-[#22d39b]' : 'text-[#9da9bd]'
                    }`}
                  >
                    {startHint}
                  </p>
                </div>
              )}

              {!room.host && (
                <p className="text-center text-xs text-[#9da9bd]">
                  {you?.ready
                    ? 'Armed and locked. Waiting for host to ignite the chamber.'
                    : 'Press Ready Up when you are set for the match.'}
                </p>
              )}
            </div>
          </div>

          {/* Right Contender Roster & Live Emblem Switcher */}
          <div className="flex flex-col gap-5">
            <div className="chamber-surface rounded-3xl p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="micro-label text-[#9da9bd]">CONTENDER ROSTER</span>
                  <h1 className="mt-0.5 text-xl font-bold text-white sm:text-2xl">
                    Chamber {room.code}
                  </h1>
                </div>
                <span className="micro-label rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[#9da9bd]">
                  {room.players.length} / 12 CONTENDERS
                </span>
              </div>

              <ol className="grid gap-3 sm:grid-cols-2">
                {room.players.map((player) => (
                  <li
                    key={player.id}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 transition ${
                      player.ready
                        ? 'border-[#22d39b]/35 bg-[#22d39b]/[0.05]'
                        : 'border-white/[0.08] bg-[#0b0f17]/80'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <AvatarEmblem
                        avatar={player.avatar}
                        size="md"
                        active={player.ready}
                        eliminated={!player.online}
                        decorative
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="wrap-safe font-semibold text-white">
                            {player.name}
                          </span>
                          {player.you && (
                            <span className="micro-label rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-white">
                              YOU
                            </span>
                          )}
                          {player.isHost && (
                            <span className="micro-label rounded bg-[#f7c948]/18 px-1.5 py-0.5 text-[10px] text-[#f7c948]">
                              HOST
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-[var(--text-dim)]">
                          {AVATAR_LOOKUP[player.avatar].label}
                          {!player.online && ' · Offline'}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`micro-label shrink-0 rounded-full border px-2.5 py-1 text-[10px] ${
                        !player.online
                          ? 'border-white/10 bg-white/5 text-[var(--text-dim)]'
                          : player.ready
                            ? 'border-[#22d39b]/45 bg-[#22d39b]/15 text-[#22d39b]'
                            : 'border-white/10 bg-white/[0.04] text-[#9da9bd]'
                      }`}
                    >
                      {!player.online ? 'OFFLINE' : player.ready ? 'READY' : 'STANDBY'}
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Live Emblem Switcher Strip */}
            <div className="chamber-panel rounded-3xl p-4 sm:p-5">
              <EmblemRadioPicker
                value={pendingAvatar ?? you?.avatar ?? avatar}
                onChange={handleLiveAvatarChange}
                compact
              />
            </div>
          </div>
        </section>
      )}

      {/* ==================== LIVE MATCH SCREEN ==================== */}
      {room && room.phase === 'match' && (
        <section className="grid flex-1 items-start gap-4 min-[920px]:grid-cols-[minmax(0,1fr)_324px] min-[920px]:gap-5">
          {/* Main Arena Stage */}
          <div className="flex min-w-0 flex-col gap-4">
            {/* Turn Alert Banner + Core + Prompt */}
            <div
              className={`chamber-surface rounded-3xl p-4 transition-shadow sm:p-6 ${
                room.yourTurn ? 'turn-alert-frame' : ''
              }`}
            >
              {/* Turn Banner */}
              <div
                className={`mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 ${
                  room.yourTurn
                    ? 'border-[#ff3b5c]/55 bg-gradient-to-r from-[#ff3b5c]/20 via-[#ff7a1a]/15 to-transparent'
                    : you?.lives === 0
                      ? 'border-white/10 bg-white/[0.03]'
                      : 'border-white/10 bg-[#0b0e16]/80'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      room.yourTurn
                        ? 'animate-live-dot bg-[#ff3b5c] shadow-[0_0_12px_#ff3b5c]'
                        : 'bg-[#ff7a1a]'
                    }`}
                  />
                  <span
                    className={`micro-label wrap-safe text-xs ${
                      room.yourTurn ? 'text-[#ff9aaa]' : 'text-[#9da9bd]'
                    }`}
                  >
                    {room.yourTurn
                      ? 'YOUR TURN — PASS THE CORE!'
                      : holder
                        ? `${holder.name} HOLDS THE CORE`
                        : 'CORE ARMED'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="micro-label rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] text-[#9da9bd]">
                    MATCH PASSES: {room.matchPasses}
                  </span>
                </div>
              </div>

              {/* Core + Prompt Split on Desktop, Compact Stack on Mobile */}
              <div className="grid items-center gap-4 sm:grid-cols-[224px_minmax(0,1fr)] sm:gap-6">
                <div className="flex justify-center">
                  <PressureCore
                    mode="match"
                    passCount={room.passCount}
                    holder={holder}
                    yourTurn={room.yourTurn}
                    lastAction={room.lastAction}
                    compact
                  />
                </div>

                <div className="min-w-0 space-y-3.5">
                  {/* Category & Answer Pool Telemetry */}
                  <div className="flex flex-wrap items-center gap-2">
                    {room.category && (
                      <span className="micro-label rounded-full border border-[#ff7a1a]/35 bg-[#ff7a1a]/12 px-2.5 py-1 text-[11px] text-[#ff9b52]">
                        {room.category}
                      </span>
                    )}
                    <span className="micro-label rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-[#9da9bd]">
                      {room.used.length} / {room.answerCount} USED
                    </span>
                  </div>

                  {/* Prompt Headline */}
                  <h2 className="wrap-safe text-xl font-bold leading-snug text-white sm:text-2xl lg:text-[1.75rem]">
                    {room.prompt}
                  </h2>

                  {/* Latest Event Telemetry Callout */}
                  <p
                    role="status"
                    aria-live="polite"
                    className="chamber-inset wrap-safe rounded-xl px-3.5 py-2.5 text-sm text-[#cbd5e1]"
                  >
                    {room.event || (room.yourTurn ? 'Your turn — lock in a valid unused answer!' : 'Standing by for the next pass…')}
                  </p>
                </div>
              </div>

              {/* Answer Console */}
              <div className="mt-4 border-t border-white/[0.08] pt-4">
                {room.yourTurn ? (
                  <form
                    onSubmit={handleAnswerSubmit}
                    className={`space-y-2.5 ${answerShakeClass}`}
                  >
                    <label htmlFor="party-answer" className="micro-label block text-[#ff9b52]">
                      Your Answer — Exact Unused Match
                    </label>
                    <div className="flex flex-col gap-2.5 sm:flex-row">
                      <input
                        id="party-answer"
                        ref={answerInputRef}
                        className={`alloy-input flex-1 text-base ${
                          answerError ? 'border-[#ff3b5c]/75 focus:border-[#ff3b5c]' : ''
                        }`}
                        value={answer}
                        maxLength={160}
                        autoComplete="off"
                        autoCorrect="off"
                        spellCheck={false}
                        placeholder="Type an exact unused answer and press Enter…"
                        onChange={(event) => {
                          setAnswer(event.target.value);
                          if (answerError) setAnswerError('');
                        }}
                        disabled={!connected}
                        required
                      />
                      <button
                        type="submit"
                        className="alloy-btn-primary py-3 sm:min-w-[164px]"
                        disabled={!connected || !answer.trim() || pending}
                      >
                        {pending ? 'Verifying…' : 'Pass Pressure'}
                      </button>
                    </div>
                    {answerError && (
                      <p
                        role="alert"
                        className="wrap-safe flex items-center gap-2 rounded-xl border border-[#ff3b5c]/45 bg-[#ff3b5c]/12 px-3 py-2 text-xs font-semibold text-[#ff99ab]"
                      >
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#ff3b5c]" />
                        {answerError}
                      </p>
                    )}
                  </form>
                ) : you?.lives === 0 ? (
                  <div className="chamber-inset flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3">
                    <div>
                      <span className="micro-label text-[#ff738b]">ELIMINATED · SPECTATOR MODE</span>
                      <p className="mt-0.5 text-sm text-[#9da9bd]">
                        You’re out of lives — watch the remaining {aliveCount} contenders battle for the chamber.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="chamber-inset flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3">
                    <span className="wrap-safe text-sm text-[#9da9bd]">
                      Stand by — <strong className="wrap-safe text-white">{holder?.name ?? 'Contender'}</strong> is on the clock. Be ready when the core rotates.
                    </span>
                    <span className="micro-label text-[10px] text-[var(--text-dim)]">
                      FUSE HIDDEN
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Overdrive Charge Meter */}
            <OverdriveMeter meter={you?.meter ?? 0} lives={you?.lives ?? 0} />

            {/* Used Answers Tray */}
            <div className="chamber-panel rounded-2xl p-3.5 sm:p-4">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="micro-label text-[#9da9bd]">Used Answers</span>
                <span className="micro-label text-[11px] text-[var(--text-dim)]">
                  {room.used.length} LOCKED
                </span>
              </div>

              {room.used.length === 0 ? (
                <p className="rounded-xl border border-dashed border-white/10 px-3 py-2.5 text-xs text-[var(--text-dim)]">
                  No answers locked in yet — the first valid answer starts the chain.
                </p>
              ) : (
                <ul className="flex flex-wrap gap-1.5" aria-label="Already used answers">
                  {room.used.map((item) => {
                    const isLatest = item === latestUsedAnswer;
                    return (
                      <li
                        key={item}
                        className={`wrap-safe max-w-full rounded-lg border px-2.5 py-1 text-xs font-medium ${
                          isLatest
                            ? 'border-[#ff7a1a]/55 bg-[#ff7a1a]/18 text-[#ffd5b5] shadow-[0_0_16px_-6px_rgba(255,122,26,0.65)]'
                            : 'border-white/[0.08] bg-white/[0.04] text-[#cbd5e1]'
                        }`}
                      >
                        {item}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Right Turn-Order Contender Rail */}
          <aside className="chamber-surface rounded-3xl p-4 sm:p-5">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <span className="micro-label text-[#9da9bd]">Turn Order</span>
              <span className="micro-label rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] text-[#22d39b]">
                {aliveCount} / {room.players.length} ALIVE
              </span>
            </div>

            <ol className="space-y-2.5">
              {room.players.map((player, index) => {
                const eliminated = player.lives === 0;
                const isNext = player.id === nextUpId;
                const meterPct = Math.min(100, Math.round((player.meter / REWARD_MAX) * 100));

                return (
                  <li
                    key={player.id}
                    className={`rounded-2xl border p-3 transition ${
                      player.holding
                        ? 'border-[#ff7a1a]/70 bg-[#ff7a1a]/[0.1] shadow-[0_0_24px_-10px_rgba(255,122,26,0.55)]'
                        : eliminated
                          ? 'border-white/[0.05] bg-[#080a0f]/75'
                          : 'border-white/[0.08] bg-[#0c1019]/85'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="telemetry-num text-[11px] font-semibold text-[var(--text-dim)]">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <AvatarEmblem
                          avatar={player.avatar}
                          size="sm"
                          active={player.holding}
                          eliminated={eliminated}
                          decorative
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1">
                            <span
                              className={`wrap-safe text-sm font-semibold ${
                                eliminated ? 'text-[var(--text-dim)] line-through' : 'text-white'
                              }`}
                            >
                              {player.name}
                            </span>
                            {player.you && (
                              <span className="micro-label rounded bg-white/10 px-1.5 py-0.5 text-[9px] text-white">
                                YOU
                              </span>
                            )}
                            {player.isHost && (
                              <span className="micro-label rounded bg-[#f7c948]/15 px-1.5 py-0.5 text-[9px] text-[#f7c948]">
                                HOST
                              </span>
                            )}
                          </div>
                          {!player.online && (
                            <span className="micro-label text-[9px] text-[#ff738b]">OFFLINE</span>
                          )}
                        </div>
                      </div>

                      {player.holding && (
                        <span className="micro-label inline-flex shrink-0 items-center gap-1 rounded-full border border-[#ff7a1a]/60 bg-[#ff7a1a]/20 px-2 py-0.5 text-[9px] text-[#ffb074]">
                          <span className="animate-live-dot h-1.5 w-1.5 rounded-full bg-[#ff7a1a]" />
                          HOLDING
                        </span>
                      )}
                      {!player.holding && isNext && (
                        <span className="micro-label shrink-0 rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[9px] text-[#9da9bd]">
                          NEXT
                        </span>
                      )}
                      {eliminated && (
                        <span className="micro-label shrink-0 rounded-full border border-[#ff3b5c]/35 bg-[#ff3b5c]/12 px-2 py-0.5 text-[9px] text-[#ff94a6]">
                          ELIMINATED
                        </span>
                      )}
                    </div>

                    {/* Lives & Mini Overdrive Charge Bar */}
                    <div className="mt-2.5 flex items-center justify-between gap-2 pl-6">
                      <LifePips lives={player.lives} compact />
                      {!eliminated && (
                        <span className="telemetry-num text-[10px] text-[var(--text-dim)]">
                          {player.lives >= MAX_LIVES ? 'MAX' : `${player.meter}/${REWARD_MAX}`}
                        </span>
                      )}
                    </div>

                    {!eliminated && player.lives < MAX_LIVES && (
                      <div className="mt-1.5 pl-6">
                        <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#ff7a1a] to-[#f7c948] transition-[width] duration-300"
                            style={{ width: `${meterPct}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </aside>
        </section>
      )}

      {/* ==================== VICTORY / POST-MATCH SCREEN ==================== */}
      {room && room.phase === 'finished' && (
        <section className="flex flex-1 flex-col gap-5">
          {/* Winner Showcase */}
          <div className="chamber-surface relative overflow-hidden rounded-3xl p-6 text-center sm:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-[#f7c948]/14 via-[#ff7a1a]/6 to-transparent"
            />
            <div className="relative flex flex-col items-center">
              <span className="micro-label rounded-full border border-[#f7c948]/45 bg-[#f7c948]/15 px-3 py-1 text-[#f7c948]">
                CHAMBER CHAMPION
              </span>

              <div className="my-4">
                <PressureCore
                  mode="finished"
                  winner={winner}
                  passCount={room.matchPasses}
                  lastAction={room.lastAction}
                />
              </div>

              <h1 className="wrap-safe text-2xl font-bold text-white sm:text-4xl">
                {winner ? `${winner.name} Wins Pressure Party!` : 'Match Complete'}
              </h1>
              <p role="status" className="wrap-safe mt-2 max-w-md text-sm text-[#9da9bd]">
                {room.event}
              </p>

              {/* Match Telemetry Summary */}
              <div className="mt-6 grid w-full max-w-xl grid-cols-3 gap-2.5 sm:gap-3.5">
                <div className="chamber-inset rounded-2xl p-3">
                  <span className="micro-label text-[10px] text-[var(--text-dim)]">TOTAL PASSES</span>
                  <p className="telemetry-num mt-1 text-2xl font-bold text-[#ff7a1a]">
                    {room.matchPasses}
                  </p>
                </div>
                <div className="chamber-inset rounded-2xl p-3">
                  <span className="micro-label text-[10px] text-[var(--text-dim)]">SURVIVING LIVES</span>
                  <p className="telemetry-num mt-1 text-2xl font-bold text-[#22d39b]">
                    {winner?.lives ?? 0}
                  </p>
                </div>
                <div className="chamber-inset rounded-2xl p-3">
                  <span className="micro-label text-[10px] text-[var(--text-dim)]">CONTENDERS</span>
                  <p className="telemetry-num mt-1 text-2xl font-bold text-white">
                    {room.players.length}
                  </p>
                </div>
              </div>

              {/* Action Controls */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {room.host ? (
                  <button
                    type="button"
                    className="alloy-btn-primary min-w-[180px] py-3 text-base"
                    disabled={pending}
                    onClick={() => void dispatchCommand({ action: 'rematch', code: room.code })}
                  >
                    Rematch
                  </button>
                ) : (
                  <span className="micro-label rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-[#9da9bd]">
                    Waiting for host to launch rematch…
                  </span>
                )}

                <button
                  type="button"
                  className="alloy-btn py-3"
                  disabled={pending}
                  onClick={() => void dispatchCommand({ action: 'leave', code: room.code })}
                >
                  Leave Room
                </button>
              </div>
            </div>
          </div>

          {/* Final Standings + Emblem Switcher */}
          <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="chamber-panel rounded-3xl p-5">
              <span className="micro-label text-[#9da9bd]">FINAL STANDINGS</span>
              <ol className="mt-3 space-y-2.5">
                {finalStandings.map(({ player, rankLabel }) => (
                  <li
                    key={player.id}
                    className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 ${
                      player.winner
                        ? 'border-[#f7c948]/50 bg-[#f7c948]/[0.08]'
                        : 'border-white/[0.07] bg-[#0b0e16]/80'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`telemetry-num w-9 shrink-0 text-sm font-bold ${
                          player.winner ? 'text-[#f7c948]' : 'text-[var(--text-dim)]'
                        }`}
                      >
                        {rankLabel}
                      </span>
                      <AvatarEmblem
                        avatar={player.avatar}
                        size="sm"
                        active={player.winner}
                        eliminated={player.lives === 0}
                        decorative
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="wrap-safe font-semibold text-white">{player.name}</span>
                          {player.winner && (
                            <span className="micro-label rounded bg-[#f7c948]/20 px-1.5 py-0.5 text-[10px] text-[#f7c948]">
                              WINNER
                            </span>
                          )}
                          {player.you && (
                            <span className="micro-label rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-white">
                              YOU
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-[var(--text-dim)]">
                          {AVATAR_LOOKUP[player.avatar].label}
                        </span>
                      </div>
                    </div>

                    <LifePips lives={player.lives} compact />
                  </li>
                ))}
              </ol>
            </div>

            <div className="chamber-panel rounded-3xl p-5">
              <EmblemRadioPicker
                value={pendingAvatar ?? you?.avatar ?? avatar}
                onChange={handleLiveAvatarChange}
                compact
              />
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

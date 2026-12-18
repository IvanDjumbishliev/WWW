'use client';

import { useId } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AVATARS, DEFAULT_AVATAR, type AvatarId } from '../lib/avatars';
import type { LastAction, PlayerView } from '../lib/pressure';
import { AvatarEmblem } from './avatar-emblem';

export interface PressureCoreProps {
  mode: 'entry' | 'lobby' | 'match' | 'finished';
  readyCount?: number;
  totalPlayers?: number;
  passCount?: number;
  holder?: PlayerView | null;
  winner?: PlayerView | null;
  selectedAvatar?: AvatarId;
  yourTurn?: boolean;
  lastAction?: LastAction | null;
  compact?: boolean;
}

const AVATAR_META = Object.fromEntries(AVATARS.map((item) => [item.id, item])) as Record<
  AvatarId,
  (typeof AVATARS)[number]
>;

interface TierVisual {
  label: string;
  color: string;
  bg: string;
  border: string;
}

function tierVisual(points: number, tierName: string): TierVisual {
  if (points >= 100) {
    return {
      label: 'OVERDRIVE',
      color: '#f7c948',
      bg: 'rgba(247, 201, 72, 0.16)',
      border: 'rgba(247, 201, 72, 0.55)',
    };
  }
  if (points >= 85) {
    return {
      label: 'SURGE',
      color: '#a78bfa',
      bg: 'rgba(167, 139, 250, 0.16)',
      border: 'rgba(167, 139, 250, 0.55)',
    };
  }
  if (points >= 60) {
    return {
      label: 'CHARGED',
      color: '#22d39b',
      bg: 'rgba(34, 211, 155, 0.16)',
      border: 'rgba(34, 211, 155, 0.55)',
    };
  }
  if (points >= 30) {
    return {
      label: 'SOLID',
      color: '#38bdf8',
      bg: 'rgba(56, 189, 248, 0.15)',
      border: 'rgba(56, 189, 248, 0.45)',
    };
  }
  if (points >= 15) {
    return {
      label: 'DECOY',
      color: '#ff9f6e',
      bg: 'rgba(255, 159, 110, 0.15)',
      border: 'rgba(255, 159, 110, 0.45)',
    };
  }
  return {
    label: tierName ? tierName.toUpperCase() : 'BASELINE',
    color: '#cbd5e1',
    bg: 'rgba(203, 213, 225, 0.12)',
    border: 'rgba(203, 213, 225, 0.35)',
  };
}

// Precomputed deterministic tick coordinates around (130, 130) to keep SSR/CSR hydration exact.
const TICKS = Array.from({ length: 36 }, (_, i) => {
  const angle = (i * 10 * Math.PI) / 180;
  const major = i % 3 === 0;
  const rInner = major ? 105 : 109.5;
  const rOuter = 116;
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    key: i,
    major,
    x1: round(130 + Math.cos(angle) * rInner),
    y1: round(130 + Math.sin(angle) * rInner),
    x2: round(130 + Math.cos(angle) * rOuter),
    y2: round(130 + Math.sin(angle) * rOuter),
  };
});

export function PressureCore({
  mode,
  readyCount = 0,
  totalPlayers = 0,
  passCount = 0,
  holder = null,
  winner = null,
  selectedAvatar = DEFAULT_AVATAR,
  yourTurn = false,
  lastAction = null,
  compact = false,
}: PressureCoreProps) {
  const uid = useId();
  const reducedMotion = useReducedMotion() ?? false;

  // Smooth clamped thermal intensity purely from public passCount (never hidden fuse time).
  const heat = mode === 'match' ? Math.min(passCount, 12) / 12 : mode === 'finished' ? 0.55 : 0.15;
  const outerDuration = mode === 'match' ? 22 - heat * 15 : 26;
  const innerDuration = mode === 'match' ? 14 - heat * 9.5 : 18;

  const isAlert = mode === 'match' && yourTurn;
  const isFinished = mode === 'finished';
  const isLobby = mode === 'lobby';
  const isEntry = mode === 'entry';

  const coreAccent = isFinished
    ? '#f7c948'
    : isAlert
      ? '#ff3b5c'
      : isLobby && totalPlayers >= 2 && readyCount === totalPlayers
        ? '#22d39b'
        : heat > 0.65
          ? '#ff4d3d'
          : '#ff7a1a';

  const secondaryAccent = isFinished
    ? '#ff7a1a'
    : isAlert
      ? '#ff7a1a'
      : isLobby
        ? '#22d39b'
        : '#f7c948';

  const readyRatio = totalPlayers > 0 ? Math.min(1, readyCount / totalPlayers) : 0;
  const lobbyRadius = 92;
  const lobbyCircumference = 2 * Math.PI * lobbyRadius;
  const lobbyDashOffset = lobbyCircumference * (1 - readyRatio);

  const isBlast = lastAction?.type === 'blast';
  const passTier = lastAction?.type === 'pass' ? tierVisual(lastAction.points, lastAction.tier) : null;
  const impulseColor = isBlast
    ? '#ff3b5c'
    : lastAction?.type === 'win'
      ? '#f7c948'
      : passTier?.color ?? '#ff7a1a';

  const entryMeta = AVATAR_META[selectedAvatar];
  const diameterClass = compact ? 'w-[184px] h-[184px] sm:w-[228px] sm:h-[228px]' : 'w-[224px] h-[224px] sm:w-[260px] sm:h-[260px]';

  return (
    <motion.div
      key={isBlast && lastAction ? `blast-${lastAction.seq}` : 'chamber-steady'}
      animate={
        isBlast && !reducedMotion
          ? { x: [0, -8, 7, -5, 4, -2, 0], y: [0, 3, -3, 2, -1, 0] }
          : { x: 0, y: 0 }
      }
      transition={{ duration: 0.48, ease: 'easeOut' }}
      className="relative flex flex-col items-center justify-center select-none"
    >
      {/* Floating Telemetry Impulses (keyed on lastAction.seq) */}
      <div className="pointer-events-none absolute -top-3 z-20 flex flex-col items-center gap-1.5">
        <AnimatePresence mode="popLayout">
          {mode === 'match' && lastAction?.type === 'pass' && passTier && (
            <motion.div
              key={`pass-badge-${lastAction.seq}`}
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.86 }}
              animate={
                reducedMotion
                  ? { opacity: [1, 1, 0] }
                  : { opacity: [0, 1, 1, 0], y: [12, -2, -6, -16], scale: [0.86, 1.04, 1, 0.96] }
              }
              transition={{ duration: 2.3, times: [0, 0.14, 0.78, 1], ease: 'easeOut' }}
              className="micro-label rounded-full px-3 py-1 shadow-lg backdrop-blur-md"
              style={{
                color: passTier.color,
                backgroundColor: passTier.bg,
                border: `1px solid ${passTier.border}`,
                boxShadow: `0 0 24px ${passTier.color}33`,
              }}
            >
              {passTier.label} +{lastAction.points}
            </motion.div>
          )}

          {mode === 'match' && lastAction?.type === 'pass' && lastAction.lifeGained && (
            <motion.div
              key={`life-badge-${lastAction.seq}`}
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8, scale: 0.82 }}
              animate={
                reducedMotion
                  ? { opacity: [1, 1, 0] }
                  : { opacity: [0, 1, 1, 0], y: [8, -4, -8, -18], scale: [0.82, 1.08, 1, 0.95] }
              }
              transition={{ duration: 2.7, times: [0, 0.14, 0.8, 1], ease: 'easeOut' }}
              className="micro-label rounded-full border border-[#22d39b]/60 bg-[#22d39b]/20 px-3 py-1 text-[#22d39b] shadow-[0_0_24px_rgba(34,211,155,0.4)] backdrop-blur-md"
            >
              +1 LIFE CHARGED
            </motion.div>
          )}

          {mode === 'match' && lastAction?.type === 'blast' && (
            <motion.div
              key={`blast-badge-${lastAction.seq}`}
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10, scale: 0.88 }}
              animate={
                reducedMotion
                  ? { opacity: [1, 1, 0] }
                  : { opacity: [0, 1, 1, 0], y: [10, 0, -4, -14], scale: [0.88, 1.05, 1, 0.96] }
              }
              transition={{ duration: 2.5, times: [0, 0.14, 0.8, 1], ease: 'easeOut' }}
              className="micro-label rounded-full border border-[#ff3b5c]/60 bg-[#ff3b5c]/20 px-3 py-1 text-[#ff738b] shadow-[0_0_28px_rgba(255,59,92,0.45)] backdrop-blur-md"
            >
              BREACH · {lastAction.actor} {lastAction.eliminated ? 'ELIMINATED' : '-1 LIFE'}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Main Containment Chamber */}
      <div className={`relative flex items-center justify-center ${diameterClass}`}>
        {/* Ambient plasma glow halo */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-4 rounded-full blur-2xl"
          animate={
            reducedMotion
              ? { opacity: isAlert ? 0.36 : 0.22 + heat * 0.2 }
              : {
                  opacity: isAlert
                    ? [0.28, 0.54, 0.28]
                    : [0.16 + heat * 0.16, 0.3 + heat * 0.24, 0.16 + heat * 0.16],
                  scale: isAlert ? [0.95, 1.08, 0.95] : [0.96, 1.04, 0.96],
                }
          }
          transition={
            reducedMotion
              ? { duration: 0 }
              : {
                  duration: isAlert ? 1.15 : Math.max(1.4, 3.2 - heat * 1.6),
                  repeat: Infinity,
                  ease: 'easeInOut',
                }
          }
          style={{
            background: `radial-gradient(circle, ${coreAccent}66 0%, ${secondaryAccent}22 52%, transparent 74%)`,
          }}
        />

        {/* Expanding Shockwave / Breach Flash Ring */}
        <AnimatePresence>
          {lastAction && (lastAction.type === 'pass' || lastAction.type === 'blast' || lastAction.type === 'win') && (
            <motion.div
              key={`shockwave-${lastAction.seq}`}
              aria-hidden="true"
              initial={reducedMotion ? { opacity: 0.45 } : { opacity: 0.95, scale: 0.68 }}
              animate={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: isBlast ? 1.24 : 1.18 }}
              transition={{ duration: isBlast ? 0.72 : 0.85, ease: 'easeOut' }}
              className="pointer-events-none absolute inset-2 rounded-full"
              style={{
                border: `${isBlast ? 3 : 2}px solid ${impulseColor}`,
                boxShadow: `0 0 32px ${impulseColor}88, inset 0 0 24px ${impulseColor}55`,
              }}
            />
          )}
        </AnimatePresence>

        {/* Precision SVG Containment Assembly */}
        <svg
          viewBox="0 0 260 260"
          fill="none"
          aria-hidden="true"
          className="h-full w-full overflow-visible"
        >
          <defs>
            <radialGradient id={`${uid}-chamber`} cx="50%" cy="45%" r="54%">
              <stop offset="0%" stopColor="#1b2334" />
              <stop offset="68%" stopColor="#101520" />
              <stop offset="100%" stopColor="#090c12" />
            </radialGradient>
            <linearGradient id={`${uid}-arc`} x1="20" y1="20" x2="240" y2="240" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={secondaryAccent} />
              <stop offset="55%" stopColor={coreAccent} />
              <stop offset="100%" stopColor={isAlert ? '#ff3b5c' : coreAccent} stopOpacity="0.25" />
            </linearGradient>
            <linearGradient id={`${uid}-crown`} x1="130" y1="16" x2="130" y2="244" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fff4c2" />
              <stop offset="45%" stopColor="#f7c948" />
              <stop offset="100%" stopColor="#ff7a1a" />
            </linearGradient>
          </defs>

          {/* Outer machined alloy bezel */}
          <circle
            cx="130"
            cy="130"
            r="122"
            stroke={isAlert ? 'rgba(255,59,92,0.45)' : 'rgba(255,255,255,0.09)'}
            strokeWidth={isAlert ? '1.8' : '1'}
          />

          {/* High-alert tactical corner brackets when yourTurn */}
          {isAlert && (
            <g stroke="#ff3b5c" strokeWidth="2.4" strokeLinecap="round">
              <path d="M22 44V26C22 23.8 23.8 22 26 22H44" />
              <path d="M216 22H234C236.2 22 238 23.8 238 26V44" />
              <path d="M22 216V234C22 236.2 23.8 238 26 238H44" />
              <path d="M216 238H234C236.2 238 238 236.2 238 234V216" />
            </g>
          )}

          {/* 36 Calibration Tick Marks */}
          <g>
            {TICKS.map((tick) => (
              <line
                key={tick.key}
                x1={tick.x1}
                y1={tick.y1}
                x2={tick.x2}
                y2={tick.y2}
                stroke={
                  tick.major
                    ? isAlert
                      ? '#ff3b5c'
                      : isFinished
                        ? '#f7c948'
                        : 'rgba(255,255,255,0.28)'
                    : 'rgba(255,255,255,0.1)'
                }
                strokeWidth={tick.major ? '1.6' : '1'}
                strokeLinecap="round"
              />
            ))}
          </g>

          {/* Rotating Outer Segmented Containment Ring */}
          <motion.g
            style={{ transformBox: 'view-box', transformOrigin: '130px 130px' }}
            animate={reducedMotion ? undefined : { rotate: 360 }}
            transition={{ duration: outerDuration, repeat: Infinity, ease: 'linear' }}
          >
            <circle
              cx="130"
              cy="130"
              r="98"
              stroke={`url(#${uid}-arc)`}
              strokeWidth={isAlert ? '3.4' : '2.6'}
              strokeDasharray={isFinished ? '44 14 14 14' : '64 26 24 26'}
              strokeLinecap="round"
            />
          </motion.g>

          {/* Lobby Synchronized Ready-Ring */}
          {isLobby && (
            <g transform="rotate(-90 130 130)">
              <circle
                cx="130"
                cy="130"
                r={lobbyRadius}
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="5"
              />
              <motion.circle
                cx="130"
                cy="130"
                r={lobbyRadius}
                stroke={readyRatio === 1 && totalPlayers >= 2 ? '#22d39b' : '#ff7a1a'}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={lobbyCircumference}
                initial={false}
                animate={{ strokeDashoffset: lobbyDashOffset }}
                transition={{ duration: reducedMotion ? 0.01 : 0.45, ease: 'easeOut' }}
              />
            </g>
          )}

          {/* Counter-Rotating Inner Kinetic Ring (Entry / Match / Finished) */}
          {!isLobby && (
            <motion.g
              style={{ transformBox: 'view-box', transformOrigin: '130px 130px' }}
              animate={reducedMotion ? undefined : { rotate: -360 }}
              transition={{ duration: innerDuration, repeat: Infinity, ease: 'linear' }}
            >
              <circle
                cx="130"
                cy="130"
                r="86"
                stroke={isFinished ? `url(#${uid}-crown)` : coreAccent}
                strokeOpacity={isFinished ? 0.92 : 0.45 + heat * 0.45}
                strokeWidth={isFinished ? '3' : '2'}
                strokeDasharray={isFinished ? '18 8' : '32 18 10 18'}
                strokeLinecap="round"
              />
            </motion.g>
          )}

          {/* Victory Golden Crown Halo Spikes */}
          {isFinished && (
            <motion.g
              style={{ transformBox: 'view-box', transformOrigin: '130px 130px' }}
              animate={reducedMotion ? undefined : { rotate: 360 }}
              transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
            >
              {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                <path
                  key={deg}
                  d="M130 17L134 29H126L130 17Z"
                  fill={`url(#${uid}-crown)`}
                  fillOpacity="0.88"
                  transform={`rotate(${deg} 130 130)`}
                />
              ))}
            </motion.g>
          )}

          {/* Inner Chamber Core Plate */}
          <circle
            cx="130"
            cy="130"
            r="75"
            fill={`url(#${uid}-chamber)`}
            stroke={isAlert ? 'rgba(255, 59, 92, 0.55)' : isFinished ? 'rgba(247, 201, 72, 0.55)' : 'rgba(255,255,255,0.12)'}
            strokeWidth="1.4"
          />
          <circle
            cx="130"
            cy="130"
            r="68"
            stroke="rgba(255,255,255,0.05)"
            strokeWidth="1"
          />
        </svg>

        {/* Center Telemetry Readout & Emblem */}
        <div className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
          {isEntry && (
            <>
              <AvatarEmblem avatar={selectedAvatar} size={compact ? 'md' : 'lg'} active decorative />
              <span className="micro-label mt-2 text-[#ff7a1a]">{entryMeta.label}</span>
              <span className="mt-0.5 max-w-[116px] text-[11px] leading-tight text-[#9da9bd]">
                {entryMeta.tagline}
              </span>
            </>
          )}

          {isLobby && (
            <>
              <span className="micro-label text-[#9da9bd]">CHAMBER</span>
              <span className="telemetry-num mt-1 text-3xl font-bold tracking-tight text-white">
                {readyCount}
                <span className="text-[var(--text-dim)]"> / </span>
                {totalPlayers}
              </span>
              <span
                className={`micro-label mt-1.5 rounded-full px-2.5 py-0.5 ${
                  totalPlayers >= 2 && readyCount === totalPlayers
                    ? 'bg-[#22d39b]/15 text-[#22d39b]'
                    : 'bg-white/5 text-[#ff7a1a]'
                }`}
              >
                {readyCount} / {totalPlayers} ARMED
              </span>
            </>
          )}

          {mode === 'match' && (
            <>
              {holder ? (
                <motion.div
                  key={`holder-${holder.id}-${holder.avatar}`}
                  initial={reducedMotion ? false : { scale: 0.85, opacity: 0.4 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.22, ease: 'easeOut' }}
                  className="flex flex-col items-center"
                >
                  <AvatarEmblem avatar={holder.avatar} size={compact ? 'md' : 'lg'} active decorative />
                  <span className="mt-1.5 max-w-[118px] truncate text-xs font-bold tracking-tight text-white sm:text-sm">
                    {holder.you ? 'YOU HOLD IT' : holder.name}
                  </span>
                </motion.div>
              ) : (
                <span className="micro-label text-[#9da9bd]">CORE ARMED</span>
              )}
              <span
                className={`micro-label mt-1.5 rounded-full px-2.5 py-0.5 ${
                  isAlert
                    ? 'border border-[#ff3b5c]/50 bg-[#ff3b5c]/15 text-[#ff738b]'
                    : 'border border-white/10 bg-white/5 text-[#f7c948]'
                }`}
              >
                CHAIN: {passCount}
              </span>
            </>
          )}

          {isFinished && (
            <>
              {winner && <AvatarEmblem avatar={winner.avatar} size={compact ? 'md' : 'lg'} active decorative />}
              <span className="micro-label mt-2 text-[#f7c948]">CHAMPION</span>
              <span className="mt-0.5 max-w-[122px] truncate text-sm font-bold text-white">
                {winner ? winner.name : 'MATCH OVER'}
              </span>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}

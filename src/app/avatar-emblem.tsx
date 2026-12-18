'use client';

import { useId } from 'react';
import { AVATARS, type AvatarId } from '../lib/avatars';

export type EmblemSize = 'sm' | 'md' | 'lg' | 'xl';

const SIZE_PX: Record<EmblemSize, number> = {
  sm: 30,
  md: 40,
  lg: 56,
  xl: 76,
};

const AVATAR_MAP = Object.fromEntries(AVATARS.map((entry) => [entry.id, entry])) as Record<
  AvatarId,
  (typeof AVATARS)[number]
>;

export interface AvatarEmblemProps {
  avatar: AvatarId;
  size?: EmblemSize;
  active?: boolean;
  eliminated?: boolean;
  decorative?: boolean;
  className?: string;
}

function EmblemGlyph({ avatar, accent }: { avatar: AvatarId; accent: string }) {
  switch (avatar) {
    case 'volt':
      return (
        <g>
          <path
            d="M21.8 9.2L12.6 21.4H19.4L18 30.8L27.4 18.4H20.6L21.8 9.2Z"
            fill={accent}
          />
          <path
            d="M20.8 12.2L15.4 19.8H20.2L19.4 26.8L24.7 19.9H19.9L20.8 12.2Z"
            fill="#fff8e8"
            fillOpacity="0.88"
          />
        </g>
      );
    case 'forge':
      return (
        <g>
          <path
            d="M11 14.5H29L26.5 19.5H13.5L11 14.5Z"
            fill={accent}
          />
          <path
            d="M14.5 21H25.5L27.8 27.5H12.2L14.5 21Z"
            fill={accent}
            fillOpacity="0.82"
          />
          <path d="M20 10L24 14H16L20 10Z" fill="#fff6de" fillOpacity="0.92" />
          <rect x="16.5" y="23" width="7" height="2.4" rx="1.2" fill="#0d111a" />
        </g>
      );
    case 'pulse':
      return (
        <g>
          <circle cx="20" cy="20" r="8.6" stroke={accent} strokeWidth="1.6" strokeOpacity="0.55" />
          <path
            d="M10.2 20H14.6L16.8 14.4L20.2 25.6L22.8 17.6L24.8 20H29.8"
            stroke="#eafff7"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="20" cy="20" r="2" fill={accent} />
        </g>
      );
    case 'apex':
      return (
        <g>
          <path
            d="M10.5 26.5L13 14.5L17.4 19.2L20 11.2L22.6 19.2L27 14.5L29.5 26.5H10.5Z"
            fill={accent}
          />
          <path
            d="M14.2 24.4H25.8L24.8 20.6L21.9 22.2L20 16.4L18.1 22.2L15.2 20.6L14.2 24.4Z"
            fill="#fff9e0"
            fillOpacity="0.82"
          />
          <rect x="12.5" y="28" width="15" height="2" rx="1" fill={accent} fillOpacity="0.7" />
        </g>
      );
    case 'nova':
      return (
        <g>
          <path
            d="M20 9L22.6 17.4L31 20L22.6 22.6L20 31L17.4 22.6L9 20L17.4 17.4L20 9Z"
            fill={accent}
          />
          <path
            d="M13.6 13.6L17.8 16.8M26.4 13.6L22.2 16.8M13.6 26.4L17.8 23.2M26.4 26.4L22.2 23.2"
            stroke="#ffd7ec"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="20" cy="20" r="3" fill="#fff3fa" />
        </g>
      );
    case 'aegis':
      return (
        <g>
          <path
            d="M20 9.6L28.8 13.2V20.4C28.8 25.4 25.1 29.1 20 31C14.9 29.1 11.2 25.4 11.2 20.4V13.2L20 9.6Z"
            fill={accent}
            fillOpacity="0.24"
            stroke={accent}
            strokeWidth="1.8"
          />
          <path
            d="M20 12.6L25.8 15.1V20.1C25.8 23.5 23.3 26.2 20 27.6V12.6Z"
            fill={accent}
            fillOpacity="0.75"
          />
          <path d="M20 12.6L14.2 15.1V20.1C14.2 23.5 16.7 26.2 20 27.6V12.6Z" fill="#e6f7ff" fillOpacity="0.9" />
        </g>
      );
    case 'cipher':
      return (
        <g>
          <rect
            x="12.5"
            y="12.5"
            width="15"
            height="15"
            rx="3"
            transform="rotate(45 20 20)"
            stroke={accent}
            strokeWidth="1.8"
            fill={accent}
            fillOpacity="0.16"
          />
          <circle cx="20" cy="20" r="3.6" fill="#f3eeff" />
          <path
            d="M20 9.2V13.4M20 26.6V30.8M9.2 20H13.4M26.6 20H30.8"
            stroke={accent}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </g>
      );
    case 'prism':
      return (
        <g>
          <path
            d="M20 10.2L29.5 27.2H10.5L20 10.2Z"
            fill={accent}
            fillOpacity="0.22"
            stroke={accent}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M20 13.8L25.8 25.2H20V13.8Z" fill={accent} fillOpacity="0.88" />
          <path d="M20 13.8L14.2 25.2H20V13.8Z" fill="#e6fffb" fillOpacity="0.92" />
          <path d="M8.5 21.5L14.8 19.6M25.2 19.6L31.5 22.8" stroke="#f7c948" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      );
  }
}

export function AvatarEmblem({
  avatar,
  size = 'md',
  active = false,
  eliminated = false,
  decorative = false,
  className = '',
}: AvatarEmblemProps) {
  const uid = useId();
  const meta = AVATAR_MAP[avatar];
  const px = SIZE_PX[size];
  const accent = eliminated ? '#64748b' : meta.accent;

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center select-none ${className}`}
      style={{
        width: px,
        height: px,
        filter: active && !eliminated ? `drop-shadow(0 0 ${Math.round(px * 0.24)}px ${accent}66)` : undefined,
      }}
      aria-hidden={decorative ? true : undefined}
    >
      <svg
        width={px}
        height={px}
        viewBox="0 0 40 40"
        fill="none"
        role={decorative ? undefined : 'img'}
        aria-label={decorative ? undefined : `${meta.label} emblem`}
        className={eliminated ? 'opacity-45 grayscale' : undefined}
      >
        <defs>
          <linearGradient id={`${uid}-plate`} x1="4" y1="3" x2="36" y2="37" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1e2738" />
            <stop offset="55%" stopColor="#121722" />
            <stop offset="100%" stopColor="#090c12" />
          </linearGradient>
          <radialGradient id={`${uid}-tint`} cx="50%" cy="32%" r="65%">
            <stop offset="0%" stopColor={accent} stopOpacity={active ? '0.36' : '0.2'} />
            <stop offset="100%" stopColor={accent} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Chamfered hexagonal alloy plate */}
        <path
          d="M20 2.2L34.8 10.7V29.3L20 37.8L5.2 29.3V10.7L20 2.2Z"
          fill={`url(#${uid}-plate)`}
          stroke={active ? accent : 'rgba(255,255,255,0.16)'}
          strokeWidth={active ? '1.8' : '1.2'}
        />
        <path
          d="M20 4.4L32.8 11.8V28.2L20 35.6L7.2 28.2V11.8L20 4.4Z"
          fill={`url(#${uid}-tint)`}
          stroke={accent}
          strokeOpacity={active ? '0.68' : '0.28'}
          strokeWidth="0.9"
        />
        {/* Corner precision alignment ticks */}
        <path
          d="M20 4.4V6.8M20 33.2V35.6"
          stroke={accent}
          strokeOpacity={active ? '0.9' : '0.45'}
          strokeWidth="1.1"
          strokeLinecap="round"
        />

        <EmblemGlyph avatar={avatar} accent={accent} />
      </svg>
    </span>
  );
}

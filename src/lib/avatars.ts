export const AVATAR_IDS = ['volt', 'forge', 'pulse', 'apex', 'nova', 'aegis', 'cipher', 'prism'] as const;
export type AvatarId = (typeof AVATAR_IDS)[number];
export const DEFAULT_AVATAR: AvatarId = 'volt';

export const AVATARS: readonly { id: AvatarId; label: string; accent: string; tagline: string }[] = [
  { id: 'volt', label: 'Volt', accent: '#ff7a1a', tagline: 'High-voltage arc striker' },
  { id: 'forge', label: 'Forge', accent: '#f59e0b', tagline: 'Heavy thermal containment' },
  { id: 'pulse', label: 'Pulse', accent: '#22d39b', tagline: 'Precision telemetry lock' },
  { id: 'apex', label: 'Apex', accent: '#f7c948', tagline: 'Overdrive crown vector' },
  { id: 'nova', label: 'Nova', accent: '#ec4899', tagline: 'Supercritical flare core' },
  { id: 'aegis', label: 'Aegis', accent: '#38bdf8', tagline: 'Reinforced blast shield' },
  { id: 'cipher', label: 'Cipher', accent: '#a78bfa', tagline: 'Zero-latency signal key' },
  { id: 'prism', label: 'Prism', accent: '#2dd4bf', tagline: 'Refracted plasma beam' },
];

export function isAvatarId(value: unknown): value is AvatarId {
  return typeof value === 'string' && (AVATAR_IDS as readonly string[]).includes(value);
}

export function resolveAvatar(value?: string | null): AvatarId {
  return isAvatarId(value) ? value : DEFAULT_AVATAR;
}

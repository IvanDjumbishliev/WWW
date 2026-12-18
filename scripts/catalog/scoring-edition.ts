import editorial from './overthought.json';
import rarityEditorial from './rarity-overrides.json';
import accessibleRarity from './accessible-supplement-rarity.json';
import { normalize } from '../../src/lib/scoring';

const picks: Record<string, Record<string, string>> = editorial;
const rarityOverrides = rarityEditorial.questions as Record<string, Record<string, { points: number; reason: string }>>;
const accessibleOverrides = accessibleRarity.questions as Record<string, Record<string, { points: number; reason: string }>>;

export function currentAward(question: string, canonical: string, legacy: number) {
  const override = accessibleOverrides[question]?.[canonical]
    ?? rarityOverrides[question]?.[canonical]
    ?? rarityOverrides[question]?.[normalize(canonical)];
  if (override) return override.points;
  if (legacy !== 100 && picks[question]?.[normalize(canonical)]) return 15;
  if (legacy === 15) return 10;
  if (legacy === 35) return 30;
  return legacy;
}

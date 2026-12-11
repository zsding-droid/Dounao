/**
 * Gate de soft launch déterministe : même visiteur → même cohorte, sans cookie supplémentaire.
 * En production, Firebase Remote Config peut remplacer ces valeurs ; le défaut reste 100 %.
 */
export type RolloutFeature = 'aiGeneration' | 'duels' | 'publicAds';

const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
const DEFAULT_PERCENT = 100;

export function rolloutPercent(): number {
  const raw = Number(env.VITE_SOFT_LAUNCH_PERCENT ?? DEFAULT_PERCENT);
  if (!Number.isFinite(raw)) return DEFAULT_PERCENT;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

function bucket(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 100;
}

function visitorId(): string {
  const key = 'dounao.rollout.id';
  let id = sessionStorage.getItem(key);
  if (!id) {
    id = `v-${Math.random().toString(36).slice(2, 12)}`;
    sessionStorage.setItem(key, id);
  }
  return id;
}

export function isFeatureEnabled(feature: RolloutFeature, uid?: string | null): boolean {
  const percent = rolloutPercent();
  if (percent >= 100) return true;
  if (percent <= 0) return false;
  return bucket(`${feature}:${uid || visitorId()}`) < percent;
}

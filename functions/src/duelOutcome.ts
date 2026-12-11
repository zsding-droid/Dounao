/** Règle de départage commune au client et au serveur : score, puis rapidité, puis égalité. */
export type ComparableResult = {
  uid: string;
  score: number;
  durationMs: number;
};

export type DuelDecision = {
  winnerId: string | null;
  outcome: 'win' | 'draw';
};

export function decideDuel(
  first: ComparableResult | null,
  second: ComparableResult | null,
): DuelDecision {
  if (!first || !second) throw new Error('Les deux scores sont requis.');
  if (first.score !== second.score) {
    return { winnerId: first.score > second.score ? first.uid : second.uid, outcome: 'win' };
  }
  if (first.durationMs !== second.durationMs) {
    return { winnerId: first.durationMs < second.durationMs ? first.uid : second.uid, outcome: 'win' };
  }
  return { winnerId: null, outcome: 'draw' };
}

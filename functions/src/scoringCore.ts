/**
 * Moteur de score commun client/serveur.
 * Un template ne fournit qu'une politique : comment trouver la bonne réponse,
 * quelle base de temps utiliser, et s'il y a une bonus de série.
 */
export type ScoringPolicy = {
  match: 'optionIndex' | 'sequence' | 'grid' | 'action';
  timeBasis: 'question' | 'game' | 'reflex';
  streak: boolean;
  style: 'standard' | 'sudoku' | 'reflex';
};

export type ScoringInput = {
  roundId: string;
  value: unknown;
  responseMs?: number;
};

export type CoreScore = {
  score: number;
  correct: number;
  total: number;
  maxScore: number;
};

type Dict = Record<string, unknown>;

function asObject(value: unknown, label: string): Dict {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${label} invalide.`);
  return value as Dict;
}

function asNumber(value: unknown, label: string): number {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number)) throw new Error(`${label} invalide.`);
  return number;
}

function sameValues(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function timeBonus(seconds: number, responseMs: number | undefined, perSec: number): number {
  if (!responseMs || perSec <= 0) return 0;
  return Math.max(0, seconds - responseMs / 1000) * perSec;
}

function isCorrect(
  policy: ScoringPolicy,
  round: Dict,
  answer: ScoringInput | undefined,
  limitOrSize: number,
): boolean {
  if (!answer) return false;
  if (policy.match === 'optionIndex') return answer.value === round.correctOptionIndex;
  if (policy.match === 'sequence') {
    return Array.isArray(answer.value) && sameValues(answer.value, round.correct);
  }
  if (policy.match === 'grid') {
    const size = Math.round(limitOrSize); // pour le style grid, ce paramètre est la taille
    const expected = Array.isArray(round.solution)
      ? (round.solution as unknown[]).slice(0, size).map((row) => Array.isArray(row) ? row.slice(0, size) : row)
      : null;
    return sameValues(answer.value, expected);
  }
  if (policy.match === 'action') {
    return answer.value === round.correctAction && (answer.responseMs ?? Infinity) <= limitOrSize;
  }
  return false;
}

/** Calcule un score à partir d'une définition et de réponses déjà normalisées. */
export function scoreDefinition(
  definition: unknown,
  rawAnswers: ScoringInput[],
  policy: ScoringPolicy,
): CoreScore {
  const game = asObject(definition, 'Définition');
  const scoring = asObject(game.scoring, 'Barème');
  const config = asObject(game.config, 'Configuration');
  const meta = asObject(game.meta, 'Métadonnées');
  const rounds = Array.isArray(game.rounds) ? game.rounds.map((round) => asObject(round, 'Manche')) : [];
  if (!rounds.length || rounds.length > 64) throw new Error('Nombre de manches invalide.');

  const correctPoints = asNumber(scoring.correctPoints, 'Points par bonne réponse');
  const streakBonus = asNumber(scoring.streakBonus, 'Bonus de série');
  const bonusPerSec = asNumber(scoring.timeBonusPerSec, 'Bonus de temps');

  const questionSec = policy.timeBasis === 'question'
    ? asNumber(config.timePerQuestionSec, 'Temps par question')
    : 0;
  const durationSec = policy.timeBasis === 'game'
    ? asNumber(meta.durationSec, 'Durée du jeu')
    : 0;
  const reflexMs = policy.timeBasis === 'reflex'
    ? asNumber(config.maxResponseMs, 'Limite de réponse')
    : 0;
  const gridSize = policy.match === 'grid' ? asNumber(config.size, 'Taille de grille') : 0;

  let correct = 0;
  let streak = 0;
  let maxStreak = 0;
  let bonus = 0;

  for (const round of rounds) {
    const answer = rawAnswers.find((item) => item.roundId === round.id);
    const limit = policy.match === 'grid' ? gridSize : reflexMs;
    if (isCorrect(policy, round, answer, limit)) {
      correct += 1;
      if (policy.streak) {
        streak += 1;
        maxStreak = Math.max(maxStreak, streak);
      }
      if (policy.style === 'reflex') {
        bonus += ((reflexMs - (answer?.responseMs ?? 0)) / 1000) * bonusPerSec;
      } else if (policy.style !== 'sudoku') {
        bonus += timeBonus(policy.timeBasis === 'question' ? questionSec : durationSec, answer?.responseMs, bonusPerSec);
      }
    } else if (policy.streak) {
      streak = 0;
    }
  }

  if (policy.style === 'sudoku') {
    bonus = rawAnswers.reduce((sum, answer) => sum + timeBonus(durationSec, answer.responseMs, bonusPerSec), 0);
  }

  const timeBudget = policy.style === 'reflex'
    ? rounds.length * (reflexMs / 1000)
    : policy.style === 'sudoku'
      ? durationSec
      : policy.timeBasis === 'question'
        ? rounds.length * questionSec
        : rounds.length * durationSec;
  const maxScore = Math.round(rounds.length * correctPoints + rounds.length * streakBonus + timeBudget * bonusPerSec);
  const styleBonus = policy.streak ? maxStreak * streakBonus : 0;

  return {
    score: Math.max(0, Math.min(Math.round(correct * correctPoints + styleBonus + bonus), maxScore)),
    correct,
    total: rounds.length,
    maxScore,
  };
}

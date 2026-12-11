/**
 * Validation serveur d'une définition publiée. Le calcul est délégué au moteur
 * partagé `scoringCore` avec la politique du template issue du manifeste généré.
 */
import { scoreDefinition, type ScoringInput } from './scoringCore';
import { templateScoring } from './templateManifest';

export type ServerAnswer = {
  roundId: string;
  value: unknown;
  responseMs: number;
};

export type ServerScore = {
  score: number;
  correct: number;
  total: number;
  maxScore: number;
};

type Dict = Record<string, unknown>;

type StoredGame = Dict & {
  templateId: string;
  meta: Dict;
  config: Dict;
  scoring: Dict;
  rounds: Dict[];
};

function asObject(value: unknown, label: string): Dict {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${label} invalide.`);
  return value as Dict;
}

function asStoredGame(value: unknown): StoredGame {
  const game = asObject(value, 'Définition');
  const rounds = Array.isArray(game.rounds) ? game.rounds : [];
  if (!rounds.length || rounds.length > 64) throw new Error('Nombre de manches invalide.');
  return {
    ...game,
    templateId: typeof game.templateId === 'string' ? game.templateId : '',
    meta: asObject(game.meta, 'Métadonnées'),
    config: asObject(game.config, 'Configuration'),
    scoring: asObject(game.scoring, 'Barème'),
    rounds: rounds.map((round) => asObject(round, 'Manche')),
  };
}

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (typeof value === 'string') return value.slice(0, 64);
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'boolean') return value;
  if (Array.isArray(value) && depth < 2) {
    return value.slice(0, 64).map((item) => sanitizeValue(item, depth + 1));
  }
  return null;
}

/** Les temps de réponse sont recalculés depuis la durée serveur, jamais crus du client. */
export function normalizeAnswers(
  definition: unknown,
  rawAnswers: unknown,
  durationMs: number,
): ServerAnswer[] {
  const game = asStoredGame(definition);
  if (!Number.isFinite(durationMs) || durationMs < 500 || durationMs > 65_000) {
    throw new Error('Durée de session impossible.');
  }
  const validIds = new Set(game.rounds.map((round) => String(round.id)));
  const source = Array.isArray(rawAnswers) ? rawAnswers.slice(0, 64) : [];
  const answers = source
    .filter((item): item is Dict => Boolean(item) && typeof item === 'object' && !Array.isArray(item))
    .filter((item) => typeof item.roundId === 'string' && validIds.has(item.roundId))
    .map((item) => ({
      roundId: item.roundId as string,
      value: sanitizeValue(item.value),
      responseMs: 0,
    }));
  if (!answers.length) throw new Error('Aucune réponse exploitable.');
  const responseMs = Math.round(durationMs / answers.length);
  return answers.map((answer) => ({ ...answer, responseMs }));
}

/** Recalcule le score avec la même politique que le client. */
export function scoreStoredGame(definition: unknown, answers: ServerAnswer[]): ServerScore {
  const game = asStoredGame(definition);
  return scoreDefinition(game, answers as ScoringInput[], templateScoring(game.templateId));
}

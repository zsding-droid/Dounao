import type { GameAnswer, ScoreResult } from '../game/base';
import type { GameDefinition } from '../game/schema';
import { perfectAnswer } from '../game/manifest';
import { scoreGame } from '../game/service';

export type PlaytestReport = {
  ok: boolean;
  runs: number;
  correct: number;
  total: number;
  score: number;
  maxScore: number;
  issues: string[];
};

export function perfectAnswers(game: GameDefinition, run: number): GameAnswer[] {
  const definition = game as unknown as {
    config: Record<string, number>;
    rounds: Array<Record<string, unknown> & { id: string }>;
  };

  return definition.rounds.map((round) => ({
    ...perfectAnswer(game.templateId, {
      round,
      config: definition.config,
      run,
    }),
    roundId: round.id,
  }));
}

/**
 * Joue 3 fois la définition avec les réponses parfaites.
 * Un jeu est accepté seulement si un bot peut le terminer avec un score borné.
 */
export function playtest(game: GameDefinition, runs = 3): PlaytestReport {
  const issues: string[] = [];

  if (game.meta.durationSec > 60) issues.push('Durée supérieure à 60 secondes.');
  if (game.rounds.length < 1) issues.push('Aucune manche.');
  if (/TODO|Lorem ipsum|placeholder|\{\{[^}]+\}\}/i.test(JSON.stringify(game))) {
    issues.push('Texte incomplet ou placeholder détecté.');
  }

  let last: ScoreResult | null = null;
  for (let index = 0; index < runs; index += 1) {
    try {
      const result = scoreGame(game, perfectAnswers(game, index));
      last = result;
      if (result.correct !== result.total) {
        issues.push(`Tour ${index + 1} : ${result.correct}/${result.total} bonnes réponses avec la solution connue.`);
      }
      if (result.score <= 0) issues.push(`Tour ${index + 1} : score nul.`);
      if (result.score > result.maxScore) issues.push(`Tour ${index + 1} : score au-dessus du maximum.`);
      if (result.maxScore <= 0) issues.push('Score maximum nul.');
    } catch (error) {
      issues.push(`Tour ${index + 1} : ${error instanceof Error ? error.message : 'erreur inconnue'}`);
    }
  }

  return {
    ok: issues.length === 0,
    runs,
    correct: last?.correct ?? 0,
    total: last?.total ?? game.rounds.length,
    score: last?.score ?? 0,
    maxScore: last?.maxScore ?? 0,
    issues,
  };
}

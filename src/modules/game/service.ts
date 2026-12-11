import type { GameAnswer, ScoreResult } from './base';
import { parseGameDefinition, validateGameDefinition, type GameDefinition } from './schema';
import { seedGames } from './seeds';
import { getTemplate } from './templateRegistry';

export { parseGameDefinition, validateGameDefinition, seedGames };
export type { GameDefinition };

export function scoreGame(game: GameDefinition, answers: GameAnswer[]): ScoreResult {
  return getTemplate(game.templateId).score(game, answers);
}

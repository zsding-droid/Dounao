export type { Category, GameAnswer, ScoreResult, TemplateId } from './base';

import type { ZodTypeAny } from 'zod';
import type { GameAnswer, ScoreResult } from './base';
import type { TemplateDescriptor } from './manifest';

/** Un moteur = manifeste + schéma Zod + fonction de score. Rien d'autre. */
export type TemplateModule = TemplateDescriptor & {
  definitionSchema: ZodTypeAny;
  score: (game: any, answers: GameAnswer[]) => ScoreResult;
};

import { z } from 'zod';
import {
  baseRoundSchema,
  baseShape,
  TEMPLATE_CATEGORY,
  type GameAnswer,
  type ScoreResult,
} from '../base';
import { getTemplateDescriptor } from '../manifest';
import { scoreDefinition } from '../../../../functions/src/scoringCore';

const descriptor = getTemplateDescriptor('LOGIC');

const configSchema = z.object({
  timePerQuestionSec: z.number().int().min(5).max(20),
  optionCount: z.number().int().min(3).max(6),
}).strict();

const roundSchema = baseRoundSchema.extend({
  question: z.string().trim().min(5).max(300),
  options: z.array(z.string().trim().min(1).max(120)).min(3).max(6),
  correctOptionIndex: z.number().int().min(0).max(5),
  explanation: z.string().trim().min(5).max(300),
}).strict();

export const logicDefinitionSchema = z.object({
  ...baseShape,
  templateId: z.literal('LOGIC'),
  config: configSchema,
  rounds: z.array(roundSchema).min(1).max(30),
}).superRefine((game, ctx) => {
  if (game.meta.category !== TEMPLATE_CATEGORY.LOGIC) {
    ctx.addIssue({ code: 'custom', path: ['meta', 'category'], message: 'La catégorie doit être logic.' });
  }
  if (game.rounds.length * game.config.timePerQuestionSec > game.meta.durationSec) {
    ctx.addIssue({ code: 'custom', path: ['meta', 'durationSec'], message: 'Durée estimée supérieure à durationSec.' });
  }
  for (const [index, round] of game.rounds.entries()) {
    if (round.options.length !== game.config.optionCount) {
      ctx.addIssue({ code: 'custom', path: ['rounds', index, 'options'], message: 'Nombre d’options incorrect.' });
    }
    if (new Set(round.options).size !== round.options.length) {
      ctx.addIssue({ code: 'custom', path: ['rounds', index, 'options'], message: 'Options dupliquées.' });
    }
    if (round.correctOptionIndex >= round.options.length) {
      ctx.addIssue({ code: 'custom', path: ['rounds', index, 'correctOptionIndex'], message: 'Index hors limites.' });
    }
  }
});

export function scoreLogic(game: any, answers: GameAnswer[]): ScoreResult {
  return scoreDefinition(logicDefinitionSchema.parse(game), answers, descriptor.scoring);
}

export const logicTemplate = {
  ...descriptor,
  definitionSchema: logicDefinitionSchema,
  score: scoreLogic,
};

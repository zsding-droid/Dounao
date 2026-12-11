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

const descriptor = getTemplateDescriptor('MATH');

const configSchema = z.object({
  operations: z.array(z.enum(['+', '-', '×', '÷'])).min(1).max(4),
  timePerQuestionSec: z.number().int().min(5).max(20),
  optionCount: z.number().int().min(3).max(6),
}).strict();

const roundSchema = baseRoundSchema.extend({
  expression: z.string().trim().min(3).max(80),
  answer: z.number(),
  options: z.array(z.number()).min(3).max(6),
  correctOptionIndex: z.number().int().min(0).max(5),
}).strict();

export const mathDefinitionSchema = z.object({
  ...baseShape,
  templateId: z.literal('MATH'),
  config: configSchema,
  rounds: z.array(roundSchema).min(1).max(30),
}).superRefine((game, ctx) => {
  if (game.meta.category !== TEMPLATE_CATEGORY.MATH) {
    ctx.addIssue({ code: 'custom', path: ['meta', 'category'], message: 'La catégorie doit être math.' });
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
    if (round.options[round.correctOptionIndex] !== round.answer) {
      ctx.addIssue({
        code: 'custom',
        path: ['rounds', index, 'correctOptionIndex'],
        message: 'L’option correcte doit correspondre à answer.',
      });
    }
    const usedOperation = game.config.operations.find((op) => round.expression.includes(op));
    if (!usedOperation) {
      ctx.addIssue({ code: 'custom', path: ['rounds', index, 'expression'], message: 'Opération non autorisée.' });
    }
  }
});

export function scoreMath(game: any, answers: GameAnswer[]): ScoreResult {
  return scoreDefinition(mathDefinitionSchema.parse(game), answers, descriptor.scoring);
}

export const mathTemplate = {
  ...descriptor,
  definitionSchema: mathDefinitionSchema,
  score: scoreMath,
};

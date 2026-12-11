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

const descriptor = getTemplateDescriptor('REFLEX');

const colors = z.enum(['red', 'blue', 'green', 'yellow']);
const actions = z.enum(['tap', 'swipe_left', 'swipe_right', 'hold']);

const configSchema = z.object({
  trialCount: z.number().int().min(3).max(12),
  targetColor: colors,
  maxResponseMs: z.number().int().min(400).max(3000),
}).strict();

const roundSchema = baseRoundSchema.extend({
  stimulus: colors,
  correctAction: actions,
}).strict();

export const reflexDefinitionSchema = z.object({
  ...baseShape,
  templateId: z.literal('REFLEX'),
  config: configSchema,
  rounds: z.array(roundSchema).min(3).max(12),
}).superRefine((game, ctx) => {
  if (game.meta.category !== TEMPLATE_CATEGORY.REFLEX) {
    ctx.addIssue({ code: 'custom', path: ['meta', 'category'], message: 'La catégorie doit être reflex.' });
  }
  if (game.rounds.length !== game.config.trialCount) {
    ctx.addIssue({ code: 'custom', path: ['rounds'], message: 'Le nombre d’essais doit correspondre à trialCount.' });
  }
  if (new Set(game.rounds.map((round) => round.stimulus)).size < 2) {
    ctx.addIssue({ code: 'custom', path: ['rounds'], message: 'Au moins deux stimuli distincts requis.' });
  }
  if (game.rounds.length * 2 > game.meta.durationSec) {
    ctx.addIssue({ code: 'custom', path: ['meta', 'durationSec'], message: 'Durée estimée supérieure à durationSec.' });
  }
});

export function scoreReflex(game: any, answers: GameAnswer[]): ScoreResult {
  return scoreDefinition(reflexDefinitionSchema.parse(game), answers, descriptor.scoring);
}

export const reflexTemplate = {
  ...descriptor,
  definitionSchema: reflexDefinitionSchema,
  score: scoreReflex,
};

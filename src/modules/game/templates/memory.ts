import { z } from 'zod';
import {
  baseRoundSchema,
  baseShape,
  sameValues,
  TEMPLATE_CATEGORY,
  type GameAnswer,
  type ScoreResult,
} from '../base';
import { getTemplateDescriptor } from '../manifest';
import { scoreDefinition } from '../../../../functions/src/scoringCore';

const descriptor = getTemplateDescriptor('MEMORY');

const configSchema = z.object({
  sequenceLength: z.number().int().min(3).max(8),
  gridSize: z.number().int().min(3).max(6),
  showMs: z.number().int().min(400).max(3000),
}).strict();

const roundSchema = baseRoundSchema.extend({
  sequence: z.array(z.string().min(1).max(16)).min(3).max(8),
  choices: z.array(z.string().min(1).max(16)).min(3).max(12),
  correct: z.array(z.string().min(1).max(16)).min(1),
}).strict();

export const memoryDefinitionSchema = z.object({
  ...baseShape,
  templateId: z.literal('MEMORY'),
  config: configSchema,
  rounds: z.array(roundSchema).min(1).max(30),
}).superRefine((game, ctx) => {
  if (game.meta.category !== TEMPLATE_CATEGORY.MEMORY) {
    ctx.addIssue({ code: 'custom', path: ['meta', 'category'], message: 'La catégorie doit être memory.' });
  }
  const estimated = game.rounds.length * (game.config.showMs / 1000 + 2);
  if (estimated > game.meta.durationSec) {
    ctx.addIssue({ code: 'custom', path: ['meta', 'durationSec'], message: 'Durée estimée supérieure à durationSec.' });
  }
  for (const [index, round] of game.rounds.entries()) {
    if (round.sequence.length !== game.config.sequenceLength) {
      ctx.addIssue({ code: 'custom', path: ['rounds', index, 'sequence'], message: 'Longueur de séquence incorrecte.' });
    }
    if (!sameValues(round.sequence, round.correct)) {
      ctx.addIssue({ code: 'custom', path: ['rounds', index, 'correct'], message: 'correct doit reproduire sequence.' });
    }
    if (round.sequence.some((item) => !round.choices.includes(item))) {
      ctx.addIssue({ code: 'custom', path: ['rounds', index, 'sequence'], message: 'Un symbole absent de choices.' });
    }
    if (new Set(round.choices).size !== round.choices.length) {
      ctx.addIssue({ code: 'custom', path: ['rounds', index, 'choices'], message: 'Choices contient des doublons.' });
    }
  }
});

export function scoreMemory(game: any, answers: GameAnswer[]): ScoreResult {
  return scoreDefinition(memoryDefinitionSchema.parse(game), answers, descriptor.scoring);
}

export const memoryTemplate = {
  ...descriptor,
  definitionSchema: memoryDefinitionSchema,
  score: scoreMemory,
};

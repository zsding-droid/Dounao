import { CATEGORY_IDS, TEMPLATE_IDS } from './templateManifest';

export { TEMPLATE_IDS };

/** SchémaJSON strict mais volumineux : la validation métier complète est faite côté client (Zod). */
export const miniGameResponseSchema: Record<string, unknown> = {
  type: 'object',
  additionalProperties: true,
  required: ['schemaVersion', 'templateId', 'slug', 'meta', 'config', 'scoring', 'rounds'],
  properties: {
    schemaVersion: { type: 'integer', enum: [1] },
    templateId: { type: 'string', enum: [...TEMPLATE_IDS] },
    slug: { type: 'string', pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$', minLength: 3, maxLength: 80 },
    meta: {
      type: 'object',
      required: ['title', 'rules', 'durationSec', 'difficulty', 'category', 'language'],
      properties: {
        title: { type: 'string', minLength: 3, maxLength: 80 },
        description: { type: 'string', maxLength: 300 },
        rules: { type: 'string', minLength: 10, maxLength: 500 },
        durationSec: { type: 'integer', minimum: 10, maximum: 60 },
        difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
        category: { type: 'string', enum: [...CATEGORY_IDS] },
        language: { type: 'string', pattern: '^[a-z]{2}$' },
      },
    },
    config: { type: 'object' },
    scoring: {
      type: 'object',
      required: ['correctPoints', 'streakBonus', 'timeBonusPerSec'],
      properties: {
        correctPoints: { type: 'integer', minimum: 1, maximum: 100 },
        streakBonus: { type: 'integer', minimum: 0, maximum: 50 },
        timeBonusPerSec: { type: 'number', minimum: 0, maximum: 5 },
      },
    },
    assets: { type: 'array', maxItems: 20, items: { type: 'object' } },
    rounds: {
      type: 'array',
      minItems: 1,
      maxItems: 30,
      items: { type: 'object', required: ['id'], properties: { id: { type: 'string', minLength: 1 } } },
    },
  },
};

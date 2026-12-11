import { z } from 'zod';
import {
  CATEGORY_IDS,
  TEMPLATE_CATEGORY,
  TEMPLATE_IDS,
  type Category,
  type TemplateId,
} from './manifest';

export { TEMPLATE_CATEGORY } from './manifest';
export type { Category, TemplateId } from './manifest';

export const GAME_SCHEMA_VERSION = 1;

export const templateIdSchema = z.enum(TEMPLATE_IDS);

export const categorySchema = z.enum(CATEGORY_IDS);

export const metaSchema = z.object({
  title: z.string().trim().min(3).max(80),
  description: z.string().trim().max(300).optional(),
  rules: z.string().trim().min(10).max(500),
  durationSec: z.number().int().min(10).max(60),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  category: categorySchema,
  language: z.string().regex(/^[a-z]{2}$/),
});

export const scoringSchema = z.object({
  correctPoints: z.number().int().min(1).max(100),
  streakBonus: z.number().int().min(0).max(50),
  timeBonusPerSec: z.number().min(0).max(5),
});

export const assetSchema = z.object({
  id: z.string().min(1).max(64),
  kind: z.enum(['image', 'audio', 'icon']),
  src: z.string().min(1).max(500),
});

export const baseShape = {
  schemaVersion: z.literal(GAME_SCHEMA_VERSION),
  slug: z.string().trim().min(3).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  meta: metaSchema,
  scoring: scoringSchema,
  assets: z.array(assetSchema).max(20).default([]),
};

export const baseRoundSchema = z.object({
  id: z.string().min(1).max(64),
  prompt: z.string().trim().min(2).max(300).optional(),
});

export type GameAnswer = {
  roundId: string;
  value: unknown;
  responseMs?: number;
};

export type ScoreResult = {
  score: number;
  correct: number;
  total: number;
  maxScore: number;
};

export function sameValues(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function computeTimeBonus(
  durationSec: number,
  responseMs: number | undefined,
  bonusPerSec: number,
): number {
  if (!responseMs || bonusPerSec <= 0) return 0;
  return Math.max(0, durationSec - responseMs / 1000) * bonusPerSec;
}

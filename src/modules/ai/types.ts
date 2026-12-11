import type { TemplateId } from '../game/base';
import type { GameDefinition } from '../game/schema';
import type { PlaytestReport } from './playtestBot';

export type GenerateInput = {
  templateId: TemplateId;
  request: string;
};

export type GenerateResult = {
  definition: GameDefinition;
  model: string;
  backend: 'firebase' | 'demo-local';
  playtest: PlaytestReport;
  attempts: number;
};

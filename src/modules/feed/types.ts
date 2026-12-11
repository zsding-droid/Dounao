import type { GameDefinition } from '../game/schema';

export type SignalType = 'view' | 'completion' | 'replay' | 'share' | 'difficulty';

export type GameStats = {
  views: number;
  completions: number;
  replays: number;
  shares: number;
  difficultySum: number;
  difficultyCount: number;
  lastSignalAt: number;
};

export type RankedGame = {
  game: GameDefinition;
  score: number;
  parts: {
    engagement: number;
    freshness: number;
    diversity: number;
  };
};

export type FeedEvent = {
  slug: string;
  type: SignalType;
  at: number;
  value?: number;
};

export type DuelPlayer = {
  uid: string;
  handle: string;
};

export type DuelResult = {
  uid: string;
  handle: string;
  score: number;
  maxScore: number;
  correct: number;
  total: number;
  durationMs: number;
  at: string;
};

export type DuelState = {
  id: string;
  code: string;
  gameId: string;
  creatorId: string;
  creatorHandle: string;
  opponentId: string | null;
  opponentHandle: string | null;
  status: 'waiting' | 'active' | 'finished';
  creatorResult: DuelResult | null;
  opponentResult: DuelResult | null;
  winnerId: string | null;
  outcome: 'pending' | 'win' | 'draw';
  createdAt: string;
  updatedAt: string;
};

export type DuelScoreInput = {
  duelId: string;
  gameId: string;
  answers: import('../game/base').GameAnswer[];
  game: import('../game/schema').GameDefinition;
  durationMs: number;
  clientScore: number;
  player: DuelPlayer;
};

export type LeaderboardEntry = {
  uid: string;
  handle: string;
  score: number;
  maxScore: number;
  correct: number;
  total: number;
  durationMs: number;
  at: string;
};

export type Leaderboard = {
  gameId: string;
  period: string;
  entries: LeaderboardEntry[];
  updatedAt?: string | null;
  backend: 'firebase' | 'demo-local';
};

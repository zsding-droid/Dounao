import { demoPlayer } from '../auth/demoIdentity';
import { getFirebaseApp, isFirebaseConfigured } from '../../services/firebase';
import { perfectAnswers } from '../ai/playtestBot';
import type { GameAnswer } from '../game/base';
import type { GameDefinition } from '../game/schema';
import { scoreGame } from '../game/service';
import type { Leaderboard, LeaderboardEntry } from './types';

const STORAGE_KEY = 'dounao.leaderboard.v1';

type Data = Record<string, unknown>;

type SubmitInput = {
  gameId: string;
  game: GameDefinition;
  answers: GameAnswer[];
  durationMs: number;
  clientScore: number;
  player: { uid: string; handle: string } | null;
};

function loadLocal(): Record<string, LeaderboardEntry[]> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) as Record<string, LeaderboardEntry[]> : {};
  } catch {
    return {};
  }
}

function saveLocal(data: Record<string, LeaderboardEntry[]>): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function sortEntries(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries]
    .sort((a, b) => b.score - a.score || a.durationMs - b.durationMs || a.at.localeCompare(b.at))
    .slice(0, 50);
}

function demoEntries(game: GameDefinition): LeaderboardEntry[] {
  const max = scoreGame(game, perfectAnswers(game, 0).map((answer) => ({
    ...answer,
    responseMs: 800,
  }))).maxScore;
  const base = [
    { uid: 'demo-aria', handle: 'aria', score: Math.round(max * 0.86), durationMs: 9200 },
    { uid: 'demo-max', handle: 'max', score: Math.round(max * 0.72), durationMs: 11800 },
    { uid: 'demo-lea', handle: 'lea', score: Math.round(max * 0.58), durationMs: 14600 },
  ];
  return base.map((entry, index) => ({
    ...entry,
    maxScore: max,
    correct: Math.max(1, Math.round(game.rounds.length * (0.9 - index * 0.15))),
    total: game.rounds.length,
    at: new Date(Date.now() - index * 86_400_000).toISOString(),
  }));
}

async function callable<TData extends Data, TResult>(name: string) {
  const app = await getFirebaseApp();
  if (!app) throw new Error('Firebase n’est pas configuré.');
  const { getFunctions, httpsCallable } = await import('firebase/functions');
  return httpsCallable<TData, TResult>(getFunctions(app, 'europe-west1'), name);
}

export async function submitScore(input: SubmitInput): Promise<void> {
  if (isFirebaseConfigured) {
    const fn = await callable<Data, Data>('submitScore');
    await fn({
      gameId: input.gameId,
      answers: input.answers,
      durationMs: input.durationMs,
      clientScore: input.clientScore,
    });
    return;
  }

  const data = loadLocal();
  const existing = data[input.gameId] || [];
  const player = input.player || demoPlayer();
  const entry: LeaderboardEntry = {
    uid: player.uid,
    handle: player.handle,
    score: input.clientScore,
    maxScore: scoreGame(input.game, input.answers).maxScore,
    correct: scoreGame(input.game, input.answers).correct,
    total: input.game.rounds.length,
    durationMs: input.durationMs,
    at: new Date().toISOString(),
  };
  const byUid = new Map(existing.map((item) => [item.uid, item]));
  const current = byUid.get(entry.uid);
  if (!current || entry.score > current.score
    || (entry.score === current.score && entry.durationMs < current.durationMs)) {
    byUid.set(entry.uid, entry);
  }
  data[input.gameId] = sortEntries([...byUid.values()]);
  saveLocal(data);
}

export async function getLeaderboard(gameId: string, game: GameDefinition): Promise<Leaderboard> {
  if (isFirebaseConfigured) {
    const fn = await callable<Data, Omit<Leaderboard, 'backend'>>('getLeaderboard');
    const response = await fn({ gameId, period: 'all' });
    return { ...response.data, backend: 'firebase' };
  }

  const local = loadLocal()[gameId] || [];
  return {
    gameId,
    period: 'all',
    entries: sortEntries([...demoEntries(game), ...local]),
    updatedAt: new Date().toISOString(),
    backend: 'demo-local',
  };
}

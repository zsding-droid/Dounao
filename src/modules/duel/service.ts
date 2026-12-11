import { getFirebaseApp, isFirebaseConfigured } from '../../services/firebase';
import { decideDuel } from '../../../functions/src/duelOutcome';
import { scoreGame } from '../game/service';
import type { DuelPlayer, DuelResult, DuelScoreInput, DuelState } from './types';

const STORAGE_KEY = 'dounao.duels.v1';
type Data = Record<string, unknown>;

async function duelCallable<TResult>(name: string): Promise<(data: Data) => Promise<TResult>> {
  const app = await getFirebaseApp();
  if (!app) throw new Error('Firebase n’est pas configuré.');
  const { getFunctions, httpsCallable } = await import('firebase/functions');
  const callable = httpsCallable<Data, TResult>(getFunctions(app, 'europe-west1'), name);
  return (payload: Data) => callable(payload).then((response) => response.data);
}

function loadLocal(): Record<string, DuelState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) as Record<string, DuelState> : {};
  } catch {
    return {};
  }
}

function saveLocal(data: Record<string, DuelState>): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function localCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('');
}

function decide(duel: DuelState): void {
  if (!duel.creatorResult || !duel.opponentResult) return;
  const decision = decideDuel(duel.creatorResult, duel.opponentResult);
  duel.status = 'finished';
  duel.winnerId = decision.winnerId;
  duel.outcome = decision.outcome;
}

export async function createDuel(gameId: string, player: DuelPlayer): Promise<DuelState> {
  if (isFirebaseConfigured) {
    const fn = await duelCallable<DuelState>('createDuel');
    return fn({ gameId });
  }
  const data = loadLocal();
  const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();
  const duel: DuelState = {
    id,
    code: localCode(),
    gameId,
    creatorId: player.uid,
    creatorHandle: player.handle,
    opponentId: null,
    opponentHandle: null,
    status: 'waiting',
    creatorResult: null,
    opponentResult: null,
    winnerId: null,
    outcome: 'pending',
    createdAt: now,
    updatedAt: now,
  };
  data[id] = duel;
  saveLocal(data);
  return duel;
}

export async function joinDuel(code: string, player: DuelPlayer): Promise<DuelState> {
  if (isFirebaseConfigured) {
    const fn = await duelCallable<DuelState>('joinDuel');
    return fn({ code });
  }
  const normalized = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const data = loadLocal();
  const duel = Object.values(data).find((item) => item.code === normalized && item.status === 'waiting');
  if (!duel) throw new Error('Aucun duel en attente ne correspond à ce code.');
  if (duel.creatorId === player.uid) throw new Error('Vous êtes déjà le créateur de ce duel.');
  duel.opponentId = player.uid;
  duel.opponentHandle = player.handle;
  duel.status = 'active';
  duel.updatedAt = new Date().toISOString();
  saveLocal(data);
  return duel;
}

export async function submitDuelScore(input: DuelScoreInput): Promise<DuelState> {
  if (isFirebaseConfigured) {
    const fn = await duelCallable<DuelState>('submitDuelScore');
    return fn({
      duelId: input.duelId,
      answers: input.answers,
      durationMs: input.durationMs,
      clientScore: input.clientScore,
    });
  }
  const data = loadLocal();
  const duel = data[input.duelId];
  if (!duel) throw new Error('Duel introuvable.');
  const evaluated = scoreGame(input.game, input.answers);
  const result: DuelResult = {
    uid: input.player.uid,
    handle: input.player.handle,
    score: input.clientScore,
    maxScore: evaluated.maxScore,
    correct: evaluated.correct,
    total: evaluated.total,
    durationMs: input.durationMs,
    at: new Date().toISOString(),
  };
  if (duel.creatorId === input.player.uid) duel.creatorResult = result;
  else if (duel.opponentId === input.player.uid) duel.opponentResult = result;
  else throw new Error('Vous ne participez pas à ce duel.');
  duel.updatedAt = new Date().toISOString();
  decide(duel);
  saveLocal(data);
  return duel;
}

export async function getDuel(duelId: string): Promise<DuelState | null> {
  if (isFirebaseConfigured) {
    try {
      const fn = await duelCallable<DuelState>('getDuel');
      return fn({ duelId });
    } catch {
      return null;
    }
  }
  return loadLocal()[duelId] || null;
}

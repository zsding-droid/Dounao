/** Validation commune aux classements et aux duels : une seule source de vérité pour le score serveur. */
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { findSeedDefinition } from './seedDefinitions';
import { normalizeAnswers, scoreStoredGame, type ServerScore } from './scoring';

type Data = Record<string, unknown>;

export type ScoreEntry = {
  uid: string;
  handle: string;
  score: number;
  maxScore: number;
  correct: number;
  total: number;
  durationMs: number;
  at: string;
};

export type ValidatedSubmission = {
  uid: string;
  gameId: string;
  durationMs: number;
  computed: ServerScore;
  entry: ScoreEntry;
};

export function stringValue(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

export function iso(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  if (value && typeof value === 'object') {
    const candidate = value as { toDate?: () => Date };
    if (typeof candidate.toDate === 'function') return candidate.toDate().toISOString();
  }
  return new Date().toISOString();
}

export async function publicHandle(uid: string): Promise<string> {
  const snapshot = await getFirestore().collection('userProfiles').doc(uid).get();
  const handle = snapshot.get('handle');
  return typeof handle === 'string' && handle.length >= 3 ? handle : `joueur-${uid.slice(0, 6)}`;
}

/** Jeu publié (Firestore) ou jeu intégré (catalogue généré) — jamais une soumission en attente. */
export async function playableDefinition(gameId: string): Promise<unknown> {
  const snapshot = await getFirestore().collection('gameDefinitions').doc(gameId).get();
  if (snapshot.exists) {
    if (snapshot.get('status') !== 'published') {
      throw new HttpsError('not-found', 'Jeu introuvable ou non publié.');
    }
    return snapshot.data();
  }
  const seed = findSeedDefinition(gameId);
  if (!seed) throw new HttpsError('not-found', 'Jeu introuvable ou non publié.');
  return seed;
}

export function validGameId(value: unknown): string {
  const gameId = stringValue(value);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(gameId) || gameId.length > 60) {
    throw new HttpsError('invalid-argument', 'Jeu invalide.');
  }
  return gameId;
}

export async function validateSubmission(
  auth: { uid?: string } | undefined,
  data: Data,
): Promise<ValidatedSubmission> {
  const uid = auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Connexion requise pour enregistrer un score.');

  const gameId = validGameId(data.gameId);
  const definition = await playableDefinition(gameId);
  const durationMs = Number(data.durationMs);

  let computed;
  try {
    const answers = normalizeAnswers(definition, data.answers, durationMs);
    computed = scoreStoredGame(definition, answers);
  } catch (error) {
    throw new HttpsError('invalid-argument', error instanceof Error ? error.message : 'Session invalide.');
  }

  if (typeof data.clientScore === 'number' && Math.abs(data.clientScore - computed.score) > 0) {
    throw new HttpsError('failed-precondition', 'Score client incohérent avec le calcul serveur.');
  }

  return {
    uid,
    gameId,
    durationMs,
    computed,
    entry: {
      uid,
      handle: await publicHandle(uid),
      score: computed.score,
      maxScore: computed.maxScore,
      correct: computed.correct,
      total: computed.total,
      durationMs,
      at: new Date().toISOString(),
    },
  };
}

export async function isMinor(uid: string): Promise<boolean> {
  const snapshot = await getFirestore().collection('userProfiles').doc(uid).get();
  return snapshot.get('minor') === true;
}

/** Trace d'audit : seules les fonctions écrivent dans playSessions. */
export async function recordPlaySession(submission: ValidatedSubmission): Promise<void> {
  const reference = getFirestore().collection('playSessions').doc();
  await getFirestore().runTransaction(async (transaction) => {
    transaction.set(reference, {
      userId: submission.uid,
      gameId: submission.gameId,
      score: submission.computed.score,
      maxScore: submission.computed.maxScore,
      correct: submission.computed.correct,
      total: submission.computed.total,
      durationMs: submission.durationMs,
      finished: true,
      serverTs: FieldValue.serverTimestamp(),
      validatedBy: 'server-scoring-v1',
    });
  });
}

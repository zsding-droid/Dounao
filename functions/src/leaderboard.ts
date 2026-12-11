import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import {
  iso,
  isMinor,
  recordPlaySession,
  stringValue,
  validateSubmission,
  type ScoreEntry,
} from './scoreSubmission';

const REGION = 'europe-west1';
const MAX_ENTRIES = 50;

type Data = Record<string, unknown>;

function mergeEntries(existing: unknown, next: ScoreEntry): ScoreEntry[] {
  const list = Array.isArray(existing) ? existing : [];
  const byUid = new Map<string, ScoreEntry>();
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as ScoreEntry;
    if (typeof entry.uid !== 'string' || typeof entry.score !== 'number') continue;
    const current = byUid.get(entry.uid);
    if (!current || entry.score > current.score
      || (entry.score === current.score && entry.durationMs < current.durationMs)) {
      byUid.set(entry.uid, entry);
    }
  }
  const current = byUid.get(next.uid);
  if (!current || next.score > current.score
    || (next.score === current.score && next.durationMs < current.durationMs)) {
    byUid.set(next.uid, next);
  }
  return [...byUid.values()]
    .sort((a, b) => b.score - a.score || a.durationMs - b.durationMs || a.at.localeCompare(b.at))
    .slice(0, MAX_ENTRIES);
}

async function updateBoard(gameId: string, period: string, next: ScoreEntry): Promise<void> {
  const db = getFirestore();
  const reference = db.collection('leaderboards').doc(`${gameId}_${period}`);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(reference);
    const entries = mergeEntries(snapshot.get('entries'), next);
    transaction.set(reference, {
      gameId,
      period,
      entries,
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
  });
}

export const submitScore = onCall({ region: REGION }, async (request) => {
  const submission = await validateSubmission(request.auth, (request.data || {}) as Data);
  await recordPlaySession(submission);

  if (await isMinor(submission.uid)) {
    return { ...submission.computed, period: 'all', serverValidated: true, leaderboard: false };
  }

  const day = submission.entry.at.slice(0, 10);
  await Promise.all([
    updateBoard(submission.gameId, 'all', submission.entry),
    updateBoard(submission.gameId, day, submission.entry),
  ]);

  return { ...submission.computed, period: 'all', serverValidated: true, leaderboard: true };
});

export const getLeaderboard = onCall({ region: REGION }, async (request) => {
  const data = (request.data || {}) as Data;
  const gameId = stringValue(data.gameId);
  const period = stringValue(data.period, 'all');
  if (!gameId || (!/^[a-z0-9-]{3,60}$/.test(period) && period !== 'all')) {
    throw new HttpsError('invalid-argument', 'Classement invalide.');
  }
  const snapshot = await getFirestore().collection('leaderboards').doc(`${gameId}_${period}`).get();
  if (!snapshot.exists) return { gameId, period, entries: [], updatedAt: null };
  return {
    gameId,
    period,
    entries: snapshot.get('entries') || [],
    updatedAt: iso(snapshot.get('updatedAt')),
  };
});

/** Duels 1v1 : création par code, score recalculé côté serveur, comparaison équitable. */
import { randomBytes } from 'node:crypto';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { decideDuel } from './duelOutcome';
import {
  iso,
  playableDefinition,
  publicHandle,
  recordPlaySession,
  stringValue,
  validGameId,
  validateSubmission,
  type ScoreEntry,
} from './scoreSubmission';

const REGION = 'europe-west1';

type Data = Record<string, unknown>;
type DuelStatus = 'waiting' | 'active' | 'finished';

type Duel = {
  id: string;
  code: string;
  gameId: string;
  creatorId: string;
  creatorHandle: string;
  opponentId: string | null;
  opponentHandle: string | null;
  status: DuelStatus;
  creatorResult: ScoreEntry | null;
  opponentResult: ScoreEntry | null;
  winnerId: string | null;
  outcome: 'pending' | 'win' | 'draw';
  createdAt: string;
  updatedAt: string;
};

function requireUid(auth: { uid?: string } | undefined): string {
  if (!auth?.uid) throw new HttpsError('unauthenticated', 'Connexion requise pour un duel.');
  return auth.uid;
}

function normalizeCode(value: unknown): string {
  return stringValue(value).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

function serialize(id: string, data: FirebaseFirestore.DocumentData): Duel {
  return {
    id,
    code: stringValue(data.code),
    gameId: stringValue(data.gameId),
    creatorId: stringValue(data.creatorId),
    creatorHandle: stringValue(data.creatorHandle),
    opponentId: typeof data.opponentId === 'string' ? data.opponentId : null,
    opponentHandle: typeof data.opponentHandle === 'string' ? data.opponentHandle : null,
    status: stringValue(data.status, 'waiting') as DuelStatus,
    creatorResult: data.creatorResult || null,
    opponentResult: data.opponentResult || null,
    winnerId: typeof data.winnerId === 'string' ? data.winnerId : null,
    outcome: stringValue(data.outcome, 'pending') as Duel['outcome'],
    createdAt: iso(data.createdAt),
    updatedAt: iso(data.updatedAt),
  };
}

export const createDuel = onCall({ region: REGION }, async (request) => {
  const uid = requireUid(request.auth);
  const gameId = validGameId((request.data as Data | undefined)?.gameId);
  await playableDefinition(gameId);

  const db = getFirestore();
  let code = '';
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const candidate = randomBytes(4).toString('hex').toUpperCase();
    const existing = await db.collection('duels').where('code', '==', candidate).limit(1).get();
    if (existing.empty) { code = candidate; break; }
  }
  if (!code) throw new HttpsError('internal', 'Impossible de générer un code de duel.');

  const reference = db.collection('duels').doc();
  await reference.set({
    code,
    gameId,
    creatorId: uid,
    creatorHandle: await publicHandle(uid),
    opponentId: null,
    opponentHandle: null,
    players: [uid],
    status: 'waiting',
    creatorResult: null,
    opponentResult: null,
    winnerId: null,
    outcome: 'pending',
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  return serialize(reference.id, (await reference.get()).data() || {});
});

export const joinDuel = onCall({ region: REGION }, async (request) => {
  const uid = requireUid(request.auth);
  const code = normalizeCode((request.data as Data | undefined)?.code);
  if (code.length < 6) throw new HttpsError('invalid-argument', 'Code de duel invalide.');

  const db = getFirestore();
  const snapshot = await db.collection('duels').where('code', '==', code).limit(1).get();
  if (snapshot.empty) throw new HttpsError('not-found', 'Aucun duel ne correspond à ce code.');
  const reference = snapshot.docs[0].ref;
  const handle = await publicHandle(uid);

  await db.runTransaction(async (transaction) => {
    const fresh = await transaction.get(reference);
    const data = fresh.data() || {};
    if (stringValue(data.creatorId) === uid) {
      throw new HttpsError('failed-precondition', 'Vous êtes déjà le créateur de ce duel.');
    }
    if (stringValue(data.status) !== 'waiting') {
      throw new HttpsError('failed-precondition', 'Ce duel n’attend plus de joueur.');
    }
    transaction.update(reference, {
      opponentId: uid,
      opponentHandle: handle,
      players: [stringValue(data.creatorId), uid],
      status: 'active',
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  return serialize(reference.id, (await reference.get()).data() || {});
});

export const submitDuelScore = onCall({ region: REGION }, async (request) => {
  const uid = requireUid(request.auth);
  const data = (request.data || {}) as Data;
  const duelId = stringValue(data.duelId);
  if (!duelId) throw new HttpsError('invalid-argument', 'Duel invalide.');

  const db = getFirestore();
  const reference = db.collection('duels').doc(duelId);
  const snapshot = await reference.get();
  if (!snapshot.exists) throw new HttpsError('not-found', 'Duel introuvable.');
  const current = snapshot.data() || {};
  const creatorId = stringValue(current.creatorId);
  const opponentId = typeof current.opponentId === 'string' ? current.opponentId : null;
  if (uid !== creatorId && uid !== opponentId) {
    throw new HttpsError('permission-denied', 'Vous ne participez pas à ce duel.');
  }
  if (stringValue(current.status) === 'finished') {
    throw new HttpsError('failed-precondition', 'Ce duel est déjà terminé.');
  }
  const isCreator = uid === creatorId;
  if (isCreator ? current.creatorResult : current.opponentResult) {
    throw new HttpsError('already-exists', 'Votre score a déjà été enregistré pour ce duel.');
  }

  // Le jeu du duel s'impose au client : impossible de jouer un autre jeu pour tricher.
  const submission = await validateSubmission(request.auth, { ...data, gameId: stringValue(current.gameId) });
  await recordPlaySession(submission);

  await db.runTransaction(async (transaction) => {
    const fresh = await transaction.get(reference);
    const duel = fresh.data() || {};
    const first = isCreator ? submission.entry : (duel.creatorResult as ScoreEntry | null) || null;
    const second = isCreator ? (duel.opponentResult as ScoreEntry | null) || null : submission.entry;
    const complete = Boolean(first && second);
    const decision = complete ? decideDuel(first, second) : null;

    transaction.update(reference, {
      [isCreator ? 'creatorResult' : 'opponentResult']: submission.entry,
      status: complete ? 'finished' : stringValue(duel.status, 'active'),
      winnerId: decision?.winnerId ?? null,
      outcome: decision?.outcome ?? 'pending',
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  return serialize(duelId, (await reference.get()).data() || {});
});

export const getDuel = onCall({ region: REGION }, async (request) => {
  const uid = requireUid(request.auth);
  const duelId = stringValue((request.data as Data | undefined)?.duelId);
  if (!duelId) throw new HttpsError('invalid-argument', 'Duel invalide.');
  const snapshot = await getFirestore().collection('duels').doc(duelId).get();
  if (!snapshot.exists) throw new HttpsError('not-found', 'Duel introuvable.');
  const data = snapshot.data() || {};
  const players = Array.isArray(data.players) ? data.players : [];
  if (!players.includes(uid)) throw new HttpsError('permission-denied', 'Duel privé aux participants.');
  return serialize(duelId, data);
});

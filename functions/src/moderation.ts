import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions/v2';
import { checkSubmission, type AutoCheckReport } from './autoCheck';

const REGION = 'europe-west1';
const MAX_QUEUE = 100;

type Data = Record<string, unknown>;

type ModerationItemInput = {
  id: string;
  targetId: string;
  slug: string;
  type: 'submission' | 'report' | 'appeal';
  status: string;
  decision: string;
  risk: string;
  reasons: string[];
  title: string;
  rulesText: string;
  authorId: string;
  authorHandle: string;
  aiGenerated: boolean;
  aiModel: string | null;
  appealState: string;
  reporterId?: string;
  reportId?: string;
  originalItemId?: string;
  createdAt: string;
  updatedAt: string;
};

function stringValue(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

function boolValue(value: unknown): boolean {
  return value === true;
}

function iso(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  if (value && typeof value === 'object') {
    const candidate = value as { toDate?: () => Date };
    if (typeof candidate.toDate === 'function') return candidate.toDate().toISOString();
  }
  return new Date().toISOString();
}

function serialize(data: Record<string, unknown>, id: string): Record<string, unknown> {
  return {
    ...data,
    id,
    createdAt: iso(data.createdAt),
    updatedAt: iso(data.updatedAt),
    decidedAt: data.decidedAt ? iso(data.decidedAt) : undefined,
  };
}

function assertModerator(auth: { uid?: string; token: unknown } | undefined): string {
  const uid = auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Connexion requise.');
  const token = (auth?.token ?? {}) as unknown as Record<string, unknown>;
  if (token.role !== 'moderator' && token.role !== 'admin' && token.moderator !== true) {
    throw new HttpsError('permission-denied', 'Droits de modération requis.');
  }
  return uid;
}

async function profileHandle(uid: string, fallback: string): Promise<string> {
  const snapshot = await getFirestore().collection('userProfiles').doc(uid).get();
  const handle = snapshot.get('handle');
  return typeof handle === 'string' && handle.length >= 3 ? handle : fallback;
}

async function knownContent(): Promise<Array<{ title: string; rules: string }>> {
  const snapshot = await getFirestore()
    .collection('gameDefinitions')
    .where('status', '==', 'published')
    .limit(MAX_QUEUE)
    .get();
  return snapshot.docs.map((item) => {
    const content = item.get('content') as Record<string, unknown> | undefined;
    const meta = (content?.meta ?? {}) as Record<string, unknown>;
    return {
      title: stringValue(meta.title),
      rules: stringValue(meta.rules),
    };
  });
}

function reasonLabels(report: AutoCheckReport): string[] {
  return report.reasons.map((reason) => reason.label);
}

/** Crée le jeu en attente et sa fiche de modération en une seule transaction. */
export const submitGame = onCall({ region: REGION }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Connexion requise pour publier un jeu.');

  const data = (request.data || {}) as Data;
  const content = data.content;
  if (typeof content !== 'object' || content === null || Array.isArray(content)) {
    throw new HttpsError('invalid-argument', 'Définition de jeu invalide.');
  }
  const meta = ((content as Record<string, unknown>).meta ?? {}) as Record<string, unknown>;
  const title = stringValue(data.title, stringValue(meta.title));
  const rules = stringValue(data.rules, stringValue(meta.rules));
  const slug = stringValue(data.slug);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 60) {
    throw new HttpsError('invalid-argument', 'Slug invalide.');
  }

  const auto = checkSubmission({
    title,
    rules,
    content,
    aiGenerated: boolValue(data.aiGenerated),
    aiModel: typeof data.aiModel === 'string' ? data.aiModel : null,
    known: await knownContent(),
  });
  if (auto.decision === 'block') {
    throw new HttpsError('failed-precondition', `Contenu refusé : ${reasonLabels(auto).join(' ; ')}`);
  }

  const db = getFirestore();
  const gameRef = db.collection('gameDefinitions').doc(slug);
  const itemRef = db.collection('moderationItems').doc(`submission_${slug}`);
  const handle = await profileHandle(uid, stringValue(data.authorHandle, 'joueur'));

  await db.runTransaction(async (transaction) => {
    const existing = await transaction.get(gameRef);
    if (existing.exists) throw new HttpsError('already-exists', 'Ce slug est déjà utilisé.');

    transaction.set(gameRef, {
      slug,
      title,
      rulesText: rules,
      authorId: uid,
      authorHandle: handle,
      templateId: stringValue(data.templateId, stringValue(meta.templateId)),
      schemaVersion: Number(data.schemaVersion ?? 1),
      status: 'pending',
      aiGenerated: boolValue(data.aiGenerated),
      aiModel: typeof data.aiModel === 'string' ? data.aiModel : null,
      category: stringValue(meta.category, 'logic'),
      difficulty: stringValue(meta.difficulty, 'easy'),
      content,
      clientPlaytest: data.playtest ?? null,
      autoReview: auto,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    const item: ModerationItemInput = {
      id: itemRef.id,
      targetId: slug,
      slug,
      type: 'submission',
      status: 'pending',
      decision: auto.decision,
      risk: auto.risk,
      reasons: reasonLabels(auto),
      title,
      rulesText: rules,
      authorId: uid,
      authorHandle: handle,
      aiGenerated: boolValue(data.aiGenerated),
      aiModel: typeof data.aiModel === 'string' ? data.aiModel : null,
      appealState: 'none',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    transaction.set(itemRef, { ...item, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
  });

  logger.info('Jeu soumis', { uid, slug, decision: auto.decision, risk: auto.risk });
  return { id: slug, status: 'pending', autoReview: auto };
});

/** File de modération, réservée aux comptes avec claim moderator/admin. */
export const getModerationQueue = onCall({ region: REGION }, async (request) => {
  assertModerator(request.auth);
  const snapshot = await getFirestore()
    .collection('moderationItems')
    .where('status', '==', 'pending')
    .orderBy('createdAt', 'asc')
    .limit(MAX_QUEUE)
    .get();
  return snapshot.docs.map((item) => serialize(item.data(), item.id));
});

/** Jeux déposés par le compte connecté, avec leur statut. */
export const getMySubmissions = onCall({ region: REGION }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Connexion requise.');
  const snapshot = await getFirestore()
    .collection('gameDefinitions')
    .where('authorId', '==', uid)
    .limit(MAX_QUEUE)
    .get();
  return snapshot.docs.map((item) => {
    const data = item.data();
    return {
      id: item.id,
      slug: stringValue(data.slug, item.id),
      title: stringValue(data.title),
      status: stringValue(data.status, 'pending'),
      createdAt: iso(data.createdAt),
      publishedAt: data.publishedAt ? iso(data.publishedAt) : undefined,
      rejectionReason: data.rejectionReason ? stringValue(data.rejectionReason) : undefined,
      aiGenerated: data.aiGenerated === true,
      aiModel: typeof data.aiModel === 'string' ? data.aiModel : null,
    };
  });
});

/** Décision humaine : publication, rejet, classement d'un signalement ou d'un appel. */
export const reviewModeration = onCall({ region: REGION }, async (request) => {
  const reviewerId = assertModerator(request.auth);
  const data = (request.data || {}) as Data;
  const itemId = stringValue(data.itemId);
  const decision = stringValue(data.decision);
  if (!itemId || (decision !== 'approve' && decision !== 'reject')) {
    throw new HttpsError('invalid-argument', 'Décision invalide.');
  }
  const note = stringValue(data.note).slice(0, 500);
  if (decision === 'reject' && note.length < 10) {
    throw new HttpsError('invalid-argument', 'Un motif d’au moins 10 caractères est requis pour un rejet.');
  }

  const db = getFirestore();
  const itemRef = db.collection('moderationItems').doc(itemId);
  const itemSnapshot = await itemRef.get();
  if (!itemSnapshot.exists) throw new HttpsError('not-found', 'Élément de modération introuvable.');
  if (itemSnapshot.get('status') !== 'pending') {
    throw new HttpsError('failed-precondition', 'Cet élément a déjà été traité.');
  }

  const type = stringValue(itemSnapshot.get('type')) as ModerationItemInput['type'];
  const targetId = stringValue(itemSnapshot.get('targetId'));
  const gameRef = db.collection('gameDefinitions').doc(targetId);
  const gameSnapshot = await gameRef.get();
  const published = gameSnapshot.get('status') === 'published';

  await db.runTransaction(async (transaction) => {
    if (type === 'submission') {
      if (decision === 'approve') {
        transaction.update(gameRef, {
          status: 'published',
          publishedAt: FieldValue.serverTimestamp(),
          reviewedBy: reviewerId,
          reviewedAt: FieldValue.serverTimestamp(),
          publicNote: note,
        });
      } else {
        transaction.update(gameRef, {
          status: 'rejected',
          rejectionReason: note,
          reviewedBy: reviewerId,
          reviewedAt: FieldValue.serverTimestamp(),
        });
      }
    } else if (type === 'report' && decision === 'approve' && gameSnapshot.exists) {
      transaction.update(gameRef, {
        status: 'rejected',
        rejectionReason: `Signalement accepté : ${note}`,
        reviewedBy: reviewerId,
        reviewedAt: FieldValue.serverTimestamp(),
      });
    } else if (type === 'appeal' && decision === 'approve' && gameSnapshot.exists) {
      transaction.update(gameRef, {
        status: 'published',
        publishedAt: FieldValue.serverTimestamp(),
        rejectionReason: null,
        reviewedBy: reviewerId,
        reviewedAt: FieldValue.serverTimestamp(),
      });
      const originalId = stringValue(itemSnapshot.get('originalItemId'));
      if (originalId) {
        transaction.update(db.collection('moderationItems').doc(originalId), { appealState: 'resolved' });
      }
    }

    transaction.update(itemRef, {
      status: decision === 'approve' ? 'approved' : decision === 'reject' && type === 'report' ? 'dismissed' : 'rejected',
      decision,
      note,
      reviewerId,
      decidedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      published,
    });

    if (type === 'report') {
      const reportId = stringValue(itemSnapshot.get('reportId'));
      if (reportId) {
        transaction.update(db.collection('reports').doc(reportId), {
          status: decision === 'approve' ? 'upheld' : 'dismissed',
          reviewedBy: reviewerId,
          decidedAt: FieldValue.serverTimestamp(),
        });
      }
    }
  });

  logger.info('Décision de modération', { reviewerId, itemId, type, decision });
  return { itemId, type, decision, targetId };
});

/** Signalement DSA : accusé de réception immédiat, fichier de modération créé. */
export const reportGame = onCall({ region: REGION }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Connexion requise pour signaler un jeu.');
  const data = (request.data || {}) as Data;
  const targetId = stringValue(data.targetId);
  const reasons = Array.isArray(data.reasons)
    ? data.reasons.filter((reason): reason is string => typeof reason === 'string').slice(0, 5)
    : [];
  const details = stringValue(data.details).slice(0, 500);
  if (!targetId || reasons.length === 0) {
    throw new HttpsError('invalid-argument', 'Indiquez au moins un motif de signalement.');
  }

  const db = getFirestore();
  const gameSnapshot = await db.collection('gameDefinitions').doc(targetId).get();
  if (!gameSnapshot.exists || gameSnapshot.get('status') !== 'published') {
    throw new HttpsError('not-found', 'Jeu introuvable ou non publié.');
  }

  const reportRef = db.collection('reports').doc(`${uid}_${targetId}`);
  const itemRef = db.collection('moderationItems').doc(`report_${uid}_${targetId}`);
  await db.runTransaction(async (transaction) => {
    const existing = await transaction.get(reportRef);
    if (existing.exists) throw new HttpsError('already-exists', 'Vous avez déjà signalé ce jeu.');
    transaction.set(reportRef, {
      targetId,
      reporterId: uid,
      reasons,
      details,
      status: 'pending',
      createdAt: FieldValue.serverTimestamp(),
    });
    const item: ModerationItemInput = {
      id: itemRef.id,
      targetId,
      slug: stringValue(gameSnapshot.get('slug'), targetId),
      type: 'report',
      status: 'pending',
      decision: 'review',
      risk: 'high',
      reasons: [...reasons, details].filter(Boolean),
      title: stringValue(gameSnapshot.get('title')),
      rulesText: stringValue(gameSnapshot.get('rulesText')),
      authorId: stringValue(gameSnapshot.get('authorId')),
      authorHandle: stringValue(gameSnapshot.get('authorHandle')),
      aiGenerated: gameSnapshot.get('aiGenerated') === true,
      aiModel: typeof gameSnapshot.get('aiModel') === 'string' ? gameSnapshot.get('aiModel') as string : null,
      appealState: 'none',
      reporterId: uid,
      reportId: reportRef.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    transaction.set(itemRef, { ...item, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
  });

  return {
    notice: 'Signalement reçu. Vous serez informé de la décision via votre espace compte.',
    reportId: reportRef.id,
  };
});

/** Appel d'une décision de rejet, sous 30 jours. */
export const appealModeration = onCall({ region: REGION }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Connexion requise pour faire appel.');
  const data = (request.data || {}) as Data;
  const originalId = stringValue(data.itemId);
  const reason = stringValue(data.reason).slice(0, 500);
  if (!originalId || reason.length < 10) {
    throw new HttpsError('invalid-argument', 'Motif d’appel d’au moins 10 caractères requis.');
  }

  const db = getFirestore();
  const originalRef = db.collection('moderationItems').doc(originalId);
  const snapshot = await originalRef.get();
  if (!snapshot.exists) throw new HttpsError('not-found', 'Décision introuvable.');
  if (snapshot.get('authorId') !== uid) throw new HttpsError('permission-denied', 'Cette décision ne vous concerne pas.');
  if (snapshot.get('status') !== 'rejected') throw new HttpsError('failed-precondition', 'Seules les décisions de rejet peuvent être contestées.');
  if (snapshot.get('appealState') === 'open') throw new HttpsError('already-exists', 'Un appel est déjà en cours.');

  const decidedAt = new Date(iso(snapshot.get('decidedAt'))).getTime();
  if (Date.now() - decidedAt > 30 * 24 * 60 * 60 * 1000) {
    throw new HttpsError('deadline-exceeded', 'Le délai d’appel de 30 jours est dépassé.');
  }

  const appealRef = db.collection('moderationItems').doc(`appeal_${uid}_${originalId}`);
  const targetId = stringValue(snapshot.get('targetId'));
  await db.runTransaction(async (transaction) => {
    transaction.set(appealRef, {
      id: appealRef.id,
      targetId,
      slug: stringValue(snapshot.get('slug')),
      type: 'appeal',
      status: 'pending',
      decision: 'review',
      risk: 'medium',
      reasons: [reason],
      title: stringValue(snapshot.get('title')),
      rulesText: stringValue(snapshot.get('rulesText')),
      authorId: uid,
      authorHandle: stringValue(snapshot.get('authorHandle')),
      aiGenerated: snapshot.get('aiGenerated') === true,
      aiModel: typeof snapshot.get('aiModel') === 'string' ? snapshot.get('aiModel') as string : null,
      originalItemId: originalId,
      appealState: 'none',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    transaction.update(originalRef, { appealState: 'open' });
  });

  return { appealId: appealRef.id, notice: 'Appel transmis à la file de modération.' };
});

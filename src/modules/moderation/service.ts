import { getFirebaseApp, getFirebaseDb, isFirebaseConfigured } from '../../services/firebase';
import { validateGameDefinition } from '../game/schema';
import { seedGames } from '../game/seeds';
import { checkSubmission } from './autoCheck';
import {
  addAppealLocal,
  addReportLocal,
  addSubmissionLocal,
  loadDrafts,
  loadItems,
  loadPublished,
  reviewItemLocal,
} from './localStore';
import type {
  Backend,
  ModerationItem,
  MySubmission,
  PublishedGame,
  SubmitResult,
  SubmissionInput,
} from './types';

type Data = Record<string, unknown>;

export function moderationBackend(): Backend {
  return isFirebaseConfigured ? 'firebase' : 'demo-local';
}

async function callable<TData extends Data, TResult>(name: string) {
  const app = await getFirebaseApp();
  if (!app) throw new Error('Firebase n’est pas configuré.');
  const { getFunctions, httpsCallable } = await import('firebase/functions');
  return httpsCallable<TData, TResult>(getFunctions(app, 'europe-west1'), name);
}

function localKnown(): Array<{ title: string; rules: string }> {
  return [
    ...seedGames.map((game) => ({ title: game.meta.title, rules: game.meta.rules })),
    ...loadPublished().map((game) => ({ title: game.title, rules: '' })),
  ];
}

export async function submitGame(input: SubmissionInput): Promise<SubmitResult> {
  if (!isFirebaseConfigured) {
    const auto = checkSubmission({
      title: input.title,
      rules: input.rules,
      content: input.content,
      aiGenerated: input.aiGenerated,
      aiModel: input.aiModel,
      known: localKnown(),
    });
    if (auto.decision === 'block') {
      throw new Error(`Contenu refusé : ${auto.reasons.map((reason) => reason.label).join(' ; ')}`);
    }
    addSubmissionLocal(input, auto);
    return { id: input.slug, status: 'pending', autoReview: auto, backend: 'demo-local' };
  }

  const fn = await callable<Data, Omit<SubmitResult, 'backend'>>('submitGame');
  const response = await fn({ ...input });
  return { ...response.data, backend: 'firebase' };
}

export async function getModerationQueue(): Promise<ModerationItem[]> {
  if (!isFirebaseConfigured) {
    return loadItems()
      .filter((item) => item.status === 'pending')
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  const fn = await callable<Data, ModerationItem[]>('getModerationQueue');
  return (await fn({})).data;
}

export async function getMySubmissions(): Promise<MySubmission[]> {
  if (!isFirebaseConfigured) {
    return loadDrafts().map((draft) => {
      const item = loadItems().find((entry) => entry.id === `submission_${draft.slug}`);
      return {
        id: draft.slug,
        slug: draft.slug,
        title: draft.title,
        status: item?.status || 'pending',
        createdAt: item?.createdAt || new Date().toISOString(),
        rejectionReason: item?.note,
        aiGenerated: draft.aiGenerated,
        aiModel: draft.aiModel,
      };
    });
  }
  const fn = await callable<Data, MySubmission[]>('getMySubmissions');
  return (await fn({})).data;
}

export async function reviewModeration(
  itemId: string,
  decision: 'approve' | 'reject',
  note: string,
  reviewerId: string,
): Promise<ModerationItem> {
  if (!isFirebaseConfigured) return reviewItemLocal(itemId, decision, note, reviewerId);
  const fn = await callable<Data, { itemId: string }>('reviewModeration');
  await fn({ itemId, decision, note });
  const queue = await getModerationQueue();
  const now = new Date().toISOString();
  return queue.find((item) => item.id === itemId) || {
    id: itemId,
    targetId: '',
    slug: '',
    type: 'submission',
    status: decision === 'approve' ? 'approved' : 'rejected',
    decision,
    risk: 'low',
    reasons: [],
    title: '',
    rulesText: '',
    authorId: '',
    authorHandle: '',
    aiGenerated: false,
    aiModel: null,
    appealState: 'none',
    note,
    createdAt: now,
    updatedAt: now,
  };
}

export async function reportGame(
  targetId: string,
  reasons: string[],
  details: string,
  reporterId: string,
): Promise<string> {
  if (!isFirebaseConfigured) {
    addReportLocal(targetId, reasons, details, reporterId);
    return 'Signalement enregistré. La modération examinera ce jeu.';
  }
  const fn = await callable<Data, { notice: string }>('reportGame');
  return (await fn({ targetId, reasons, details })).data.notice;
}

export async function appealModeration(
  itemId: string,
  reason: string,
  accountId: string,
): Promise<string> {
  if (!isFirebaseConfigured) {
    addAppealLocal(itemId, reason, accountId);
    return 'Appel transmis à la file de modération.';
  }
  const fn = await callable<Data, { notice: string }>('appealModeration');
  return (await fn({ itemId, reason })).data.notice;
}

/** Jeux publiés : Firestore en production, localStorage en mode démo. */
export async function getPublishedGames(): Promise<PublishedGame[]> {
  const db = await getFirebaseDb();
  if (!db) return loadPublished();

  const { collection, getDocs, limit, orderBy, query, where } = await import('firebase/firestore');
  const snapshot = await getDocs(query(
    collection(db, 'gameDefinitions'),
    where('status', '==', 'published'),
    orderBy('publishedAt', 'desc'),
    limit(50),
  ));
  return snapshot.docs.flatMap((item) => {
    const data = item.data();
    const parsed = validateGameDefinition(data.content);
    if (!parsed.success) return [];
    return [{
      slug: item.id,
      title: String(data.title || parsed.data.meta.title),
      authorId: String(data.authorId || ''),
      authorHandle: String(data.authorHandle || ''),
      content: parsed.data,
      aiGenerated: data.aiGenerated === true,
      aiModel: typeof data.aiModel === 'string' ? data.aiModel : null,
      publishedAt: data.publishedAt?.toDate?.().toISOString?.() || new Date().toISOString(),
      reviewedBy: typeof data.reviewedBy === 'string' ? data.reviewedBy : undefined,
    }];
  });
}

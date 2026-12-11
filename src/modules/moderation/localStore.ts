import type { AutoCheckReport, ModerationItem, PublishedGame, SubmissionInput } from './types';

export const DRAFTS_KEY = 'dounao.drafts.v1';
const ITEMS_KEY = 'dounao.moderation.items.v1';
const PUBLISHED_KEY = 'dounao.moderation.published.v1';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  window.localStorage.setItem(key, JSON.stringify(value));
}

export function loadDrafts(): SubmissionInput[] {
  return read<SubmissionInput[]>(DRAFTS_KEY, []);
}

export function saveDraft(record: SubmissionInput): void {
  const drafts = loadDrafts().filter((item) => item.slug !== record.slug);
  drafts.push(record);
  write(DRAFTS_KEY, drafts);
}

export function loadItems(): ModerationItem[] {
  return read<ModerationItem[]>(ITEMS_KEY, []);
}

export function saveItems(items: ModerationItem[]): void {
  write(ITEMS_KEY, items);
}

export function loadPublished(): PublishedGame[] {
  return read<PublishedGame[]>(PUBLISHED_KEY, []);
}

export function savePublished(games: PublishedGame[]): void {
  write(PUBLISHED_KEY, games);
}

export function addSubmissionLocal(input: SubmissionInput, auto: AutoCheckReport): ModerationItem {
  const now = new Date().toISOString();
  const item: ModerationItem = {
    id: `submission_${input.slug}`,
    targetId: input.slug,
    slug: input.slug,
    type: 'submission',
    status: 'pending',
    decision: auto.decision,
    risk: auto.risk,
    reasons: auto.reasons.map((reason) => reason.label),
    title: input.title,
    rulesText: input.rules,
    authorId: input.authorId,
    authorHandle: input.authorHandle,
    aiGenerated: input.aiGenerated,
    aiModel: input.aiModel,
    appealState: 'none',
    createdAt: now,
    updatedAt: now,
  };
  saveDraft(input);
  saveItems([item, ...loadItems().filter((entry) => entry.id !== item.id)]);
  return item;
}

export function addReportLocal(
  targetId: string,
  reasons: string[],
  details: string,
  reporterId: string,
): ModerationItem {
  const published = loadPublished().find((game) => game.slug === targetId);
  const now = new Date().toISOString();
  const item: ModerationItem = {
    id: `report_${reporterId}_${targetId}`,
    targetId,
    slug: targetId,
    type: 'report',
    status: 'pending',
    decision: 'review',
    risk: 'high',
    reasons: [...reasons, details].filter(Boolean),
    title: published?.title || targetId,
    rulesText: '',
    authorId: published?.authorId || '',
    authorHandle: published?.authorHandle || '',
    aiGenerated: published?.aiGenerated || false,
    aiModel: published?.aiModel || null,
    appealState: 'none',
    reporterId,
    createdAt: now,
    updatedAt: now,
  };
  saveItems([item, ...loadItems().filter((entry) => entry.id !== item.id)]);
  return item;
}

export function addAppealLocal(itemId: string, reason: string, accountId: string): ModerationItem {
  const original = loadItems().find((item) => item.id === itemId);
  if (!original || original.status !== 'rejected' || original.authorId !== accountId) {
    throw new Error('Aucune décision de rejet contestable.');
  }
  if (original.appealState === 'open') throw new Error('Un appel est déjà en cours.');

  const now = new Date().toISOString();
  const appeal: ModerationItem = {
    id: `appeal_${accountId}_${itemId}`,
    targetId: original.targetId,
    slug: original.slug,
    type: 'appeal',
    status: 'pending',
    decision: 'review',
    risk: 'medium',
    reasons: [reason],
    title: original.title,
    rulesText: original.rulesText,
    authorId: accountId,
    authorHandle: original.authorHandle,
    aiGenerated: original.aiGenerated,
    aiModel: original.aiModel,
    appealState: 'none',
    originalItemId: original.id,
    createdAt: now,
    updatedAt: now,
  };
  const items = loadItems().map((item) => item.id === itemId ? { ...item, appealState: 'open' as const } : item);
  saveItems([appeal, ...items.filter((entry) => entry.id !== appeal.id)]);
  return appeal;
}

export function reviewItemLocal(
  itemId: string,
  decision: 'approve' | 'reject',
  note: string,
  reviewerId: string,
): ModerationItem {
  const items = loadItems();
  const item = items.find((entry) => entry.id === itemId);
  if (!item || item.status !== 'pending') throw new Error('Élément déjà traité ou introuvable.');
  const now = new Date().toISOString();
  const status = decision === 'approve'
    ? 'approved'
    : item.type === 'report'
      ? 'dismissed'
      : 'rejected';
  const updated: ModerationItem = {
    ...item,
    status,
    decision,
    note,
    decidedAt: now,
    updatedAt: now,
  };

  let published = loadPublished();
  if (item.type === 'submission' && decision === 'approve') {
    const draft = loadDrafts().find((entry) => entry.slug === item.targetId);
    if (draft) {
      published = [
        {
          slug: draft.slug,
          title: draft.title,
          authorId: draft.authorId,
          authorHandle: draft.authorHandle,
          content: draft.content,
          aiGenerated: draft.aiGenerated,
          aiModel: draft.aiModel,
          publishedAt: now,
          reviewedBy: reviewerId,
        },
        ...published.filter((game) => game.slug !== draft.slug),
      ];
      savePublished(published);
    }
  }
  if (item.type === 'report' && decision === 'approve') {
    savePublished(published.filter((game) => game.slug !== item.targetId));
  }
  if (item.type === 'appeal' && decision === 'approve') {
    const draft = loadDrafts().find((entry) => entry.slug === item.targetId);
    if (draft) {
      published = [
        {
          slug: draft.slug,
          title: draft.title,
          authorId: draft.authorId,
          authorHandle: draft.authorHandle,
          content: draft.content,
          aiGenerated: draft.aiGenerated,
          aiModel: draft.aiModel,
          publishedAt: now,
          reviewedBy: reviewerId,
        },
        ...published.filter((game) => game.slug !== draft.slug),
      ];
      savePublished(published);
    }
  }
  if (item.originalItemId) {
    for (const entry of items) {
      if (entry.id === item.originalItemId) entry.appealState = 'resolved';
    }
  }

  saveItems(items.map((entry) => entry.id === itemId ? updated : entry));
  return updated;
}

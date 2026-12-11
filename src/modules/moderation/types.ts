export type ModerationStatus = 'pending' | 'approved' | 'rejected' | 'dismissed';
export type ModerationType = 'submission' | 'report' | 'appeal';
export type Backend = 'firebase' | 'demo-local';

export type { AutoCheckReport, AutoDecision, RiskLevel } from '../../../functions/src/autoCheck';

export type ModerationItem = {
  id: string;
  targetId: string;
  slug: string;
  type: ModerationType;
  status: ModerationStatus;
  decision: string;
  risk: 'low' | 'medium' | 'high';
  reasons: string[];
  title: string;
  rulesText: string;
  authorId: string;
  authorHandle: string;
  aiGenerated: boolean;
  aiModel: string | null;
  appealState: 'none' | 'open' | 'resolved';
  reporterId?: string;
  originalItemId?: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
  decidedAt?: string;
};

export type PublishedGame = {
  slug: string;
  title: string;
  authorId: string;
  authorHandle: string;
  content: unknown;
  aiGenerated: boolean;
  aiModel: string | null;
  publishedAt: string;
  reviewedBy?: string;
};

export type SubmissionInput = {
  slug: string;
  content: unknown;
  title: string;
  rules: string;
  authorId: string;
  authorHandle: string;
  templateId: string;
  schemaVersion: number;
  aiGenerated: boolean;
  aiModel: string | null;
  playtest?: unknown;
};

export type SubmitResult = {
  id: string;
  status: 'pending';
  autoReview: import('../../../functions/src/autoCheck').AutoCheckReport;
  backend: Backend;
};

export type MySubmission = {
  id: string;
  slug: string;
  title: string;
  status: string;
  createdAt: string;
  publishedAt?: string;
  rejectionReason?: string;
  aiGenerated: boolean;
  aiModel: string | null;
};

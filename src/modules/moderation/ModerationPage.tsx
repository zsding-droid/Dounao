import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/context';
import { setSeo } from '../../services/seo';
import { appealModeration, getModerationQueue, getMySubmissions, moderationBackend, reviewModeration } from './service';
import type { ModerationItem, MySubmission } from './types';

const RISK_CLASS: Record<ModerationItem['risk'], string> = {
  low: 'border-emerald-600 text-emerald-300',
  medium: 'border-amber-600 text-amber-300',
  high: 'border-red-600 text-red-300',
};

function formatDate(value?: string): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('fr-FR');
}

export default function ModerationPage() {
  const { t } = useTranslation();
  const { account } = useAuth();
  const [tab, setTab] = useState<'queue' | 'mine'>('queue');
  const [items, setItems] = useState<ModerationItem[]>([]);
  const [submissions, setSubmissions] = useState<MySubmission[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [appeals, setAppeals] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const mine = account ? await getMySubmissions() : [];
      setSubmissions(mine);
      try {
        setItems(await getModerationQueue());
      } catch {
        setItems([]);
        setMessage(t('moderationDenied'));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('reviewError'));
    }
  }, [account, t]);

  useEffect(() => {
    setSeo({
      title: `${t('moderation')} — Dounao`,
      description: t('moderationIntro'),
      canonical: 'https://dounao.renso.io/moderation',
    });
    void load();
  }, [load, t]);

  const decide = async (item: ModerationItem, decision: 'approve' | 'reject') => {
    const note = notes[item.id] || '';
    if (decision === 'reject' && note.trim().length < 10) {
      setError(t('reasonPlaceholder'));
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await reviewModeration(item.id, decision, note.trim(), account?.uid || 'demo-reviewer');
      setMessage(`${item.title} : ${decision === 'approve' ? t('publishedBadge') : t('rejectedBadge')}`);
      setNotes((previous) => ({ ...previous, [item.id]: '' }));
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('reviewError'));
    } finally {
      setBusy(false);
    }
  };

  const appeal = async (submission: MySubmission) => {
    const reason = appeals[submission.slug] || '';
    if (reason.trim().length < 10 || !account) {
      setError(t('appealReason'));
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      setMessage(await appealModeration(`submission_${submission.slug}`, reason.trim(), account.uid));
      setAppeals((previous) => ({ ...previous, [submission.slug]: '' }));
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('appealError'));
    } finally {
      setBusy(false);
    }
  };

  const statusLabel = (status: string) => status === 'published'
    ? t('publishedBadge')
    : status === 'rejected'
      ? t('rejectedBadge')
      : t('pendingBadge');

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-black">{t('moderation')}</h1>
      <p className="mt-1 text-sm text-slate-400">{t('moderationIntro')}</p>
      <p className="mt-2 text-[11px] text-slate-500">
        {t('moderationBackend').replace('{backend}', moderationBackend())}
      </p>

      <div className="mt-6 flex gap-2 border-b border-slate-800 pb-2">
        {(['queue', 'mine'] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={`rounded-full px-3 py-1 text-xs ${
              tab === value ? 'bg-indigo-500 text-white' : 'border border-slate-700 text-slate-400'
            }`}
          >
            {value === 'queue' ? t('queue') : t('mySubmissions')}
          </button>
        ))}
      </div>

      {error && <p className="mt-4 rounded-lg bg-red-950/40 p-3 text-xs text-red-300">{error}</p>}
      {message && <p className="mt-4 rounded-lg bg-emerald-950/40 p-3 text-xs text-emerald-300">{message}</p>}

      {tab === 'queue' && (
        <section className="mt-4 grid gap-3">
          {items.length === 0 && <p className="text-sm text-slate-500">{t('noQueue')}</p>}
          {items.map((item) => (
            <article key={item.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-widest text-slate-500">
                    {item.type} · @{item.authorHandle || 'inconnu'} · {formatDate(item.createdAt)}
                  </p>
                  <h2 className="mt-1 truncate text-sm font-bold">{item.title || item.targetId}</h2>
                </div>
                <span className={`rounded-full border px-2 py-0.5 text-[10px] ${RISK_CLASS[item.risk]}`}>
                  {item.risk === 'low' ? t('riskLow') : item.risk === 'medium' ? t('riskMedium') : t('riskHigh')}
                </span>
              </div>
              <p className="mt-2 line-clamp-2 text-xs text-slate-400">{item.rulesText}</p>
              {item.aiGenerated && (
                <p className="mt-2 text-[11px] text-violet-300">
                  {t('aiBadge').replace('{model}', item.aiModel || 'inconnu')}
                </p>
              )}
              {item.reasons.length > 0 && (
                <ul className="mt-2 list-disc pl-5 text-[11px] text-amber-200">
                  {item.reasons.map((reason, index) => <li key={`${reason}-${index}`}>{reason}</li>)}
                </ul>
              )}
              <textarea
                aria-label={t('reasonPlaceholder')}
                value={notes[item.id] || ''}
                onChange={(event) => setNotes((previous) => ({ ...previous, [item.id]: event.target.value }))}
                placeholder={t('reasonPlaceholder')}
                rows={2}
                className="mt-3 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              />
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void decide(item, 'approve')}
                  className="rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {t('approve')}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void decide(item, 'reject')}
                  className="rounded-full border border-red-600 px-4 py-1.5 text-xs text-red-300 disabled:opacity-50"
                >
                  {t('reject')}
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {tab === 'mine' && (
        <section className="mt-4 grid gap-3">
          {!account && (
            <p className="text-sm text-slate-500">
              <Link to="/connexion?next=/moderation" className="text-indigo-300">{t('login')}</Link>
            </p>
          )}
          {submissions.length === 0 && <p className="text-sm text-slate-500">{t('noSubmissions')}</p>}
          {submissions.map((submission) => (
            <article key={submission.slug} className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold">{submission.title}</h2>
                  <p className="text-[11px] text-slate-500">/{submission.slug} · {formatDate(submission.createdAt)}</p>
                </div>
                <span className="rounded-full border border-slate-700 px-2 py-0.5 text-[10px] text-slate-400">
                  {statusLabel(submission.status)}
                </span>
              </div>
              {submission.rejectionReason && (
                <p className="mt-2 text-xs text-red-300">{submission.rejectionReason}</p>
              )}
              {submission.status === 'rejected' && (
                <div className="mt-3">
                  <textarea
                    aria-label={t('appealReason')}
                    value={appeals[submission.slug] || ''}
                    onChange={(event) => setAppeals((previous) => ({ ...previous, [submission.slug]: event.target.value }))}
                    placeholder={t('appealReason')}
                    rows={2}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void appeal(submission)}
                    className="mt-2 rounded-full border border-indigo-500 px-4 py-1.5 text-xs text-indigo-300 disabled:opacity-50"
                  >
                    {t('appealSend')}
                  </button>
                </div>
              )}
            </article>
          ))}
        </section>
      )}
    </main>
  );
}

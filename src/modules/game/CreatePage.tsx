import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { setSeo } from '../../services/seo';
import { isFeatureEnabled } from '../../services/rollout';
import { generateGame, generationQuota } from '../ai/service';
import type { PlaytestReport } from '../ai/playtestBot';
import { useAuth } from '../auth/context';
import { submitGame } from '../moderation/service';
import type { GameDefinition } from './schema';
import { parseGameDefinition } from './service';
import { listTemplates } from './templateRegistry';
import { seedForTemplate } from './seeds';
import type { TemplateId } from './base';

const TEMPLATES: TemplateId[] = listTemplates().map((template) => template.id);

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50);
}

export default function CreatePage() {
  const { t } = useTranslation();
  const { account, ready } = useAuth();
  const [template, setTemplate] = useState<TemplateId>('LOGIC');
  const [title, setTitle] = useState('');
  const [rules, setRules] = useState('');
  const [duration, setDuration] = useState(45);
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('easy');
  const [request, setRequest] = useState('');
  const [generated, setGenerated] = useState<GameDefinition | null>(null);
  const [generatedPlaytest, setGeneratedPlaytest] = useState<PlaytestReport | null>(null);
  const [aiModel, setAiModel] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [generating, setGenerating] = useState(false);
  const quota = generationQuota();
  const aiEnabled = isFeatureEnabled('aiGeneration', account?.uid);

  useEffect(() => {
    setSeo({ title: `${t('create')} — Dounao`, description: t('createIntro') });
  }, [t]);

  if (!ready) return <main className="mx-auto max-w-md px-4 py-10 text-sm text-slate-400">{t('loading')}</main>;

  if (!account) {
    return (
      <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="text-2xl font-bold">{t('loginRequired')}</h1>
        <p className="text-sm text-slate-400">{t('loginRequiredText')}</p>
        <Link
          to="/connexion?next=/create"
          className="rounded-full bg-indigo-500 px-5 py-2 text-sm font-semibold text-white"
        >
          {t('login')}
        </Link>
      </main>
    );
  }

  const generate = async () => {
    setError('');
    setMessage('');
    setGenerating(true);
    try {
      const result = await generateGame({ templateId: template, request });
      setGenerated(result.definition);
      setGeneratedPlaytest(result.playtest);
      setAiModel(result.model);
      setTemplate(result.definition.templateId);
      setTitle(result.definition.meta.title);
      setRules(result.definition.meta.rules);
      setDuration(result.definition.meta.durationSec);
      setDifficulty(result.definition.meta.difficulty);
      setMessage(t('aiSuccess').replace('{model}', result.model)
        .replace('{score}', String(result.playtest.score)));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('aiError'));
    } finally {
      setGenerating(false);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const base = generated ?? seedForTemplate(template);
      if (!base) throw new Error(t('templateUnavailable'));
      const suffix = slugify(account.uid).slice(-12) || 'compte';
      const slug = generated?.slug || `${slugify(title) || 'mini-jeu'}-${suffix}`;
      const definition = parseGameDefinition({
        ...base,
        slug,
        meta: {
          ...base.meta,
          title: title.trim(),
          rules: rules.trim(),
          durationSec: duration,
          difficulty,
        },
      });
      const result = await submitGame({
        slug: definition.slug,
        content: definition,
        title: title.trim(),
        rules: rules.trim(),
        authorId: account.uid,
        authorHandle: account.handle,
        templateId: definition.templateId,
        schemaVersion: definition.schemaVersion,
        aiGenerated: Boolean(generated),
        aiModel: generated ? aiModel : null,
        playtest: generatedPlaytest,
      });
      const review = result.autoReview.decision === 'pass'
        ? t('autoPass')
        : t('autoReview').replace(
          '{reasons}',
          result.autoReview.reasons.map((reason) => reason.label).join(' ; '),
        );
      setMessage(`${t('submittedForReview')} ${review} (${result.backend})`);
      setTitle('');
      setRules('');
      setGenerated(null);
      setGeneratedPlaytest(null);
      setAiModel('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('publishError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-md px-4 py-8">
      <h1 className="text-2xl font-black">{t('create')}</h1>
      <p className="mt-1 text-sm text-slate-400">{t('createIntro')}</p>
      <p className="mt-2 text-xs text-slate-500">@{account.handle}</p>

      <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-4">
        <h2 className="text-sm font-bold">{t('aiTitle')}</h2>
        <p className="mt-1 text-xs text-slate-500">
          {t('aiQuota').replace('{remaining}', String(quota.remaining)).replace('{limit}', String(quota.limit))}
        </p>
        {!aiEnabled && <p className="mt-2 text-[11px] text-amber-300">{t('softLaunchOff')}</p>}
        <textarea
          aria-label={t('aiRequest')}
          value={request}
          onChange={(event) => setRequest(event.target.value)}
          placeholder={t('aiRequest')}
          rows={2}
          className="mt-3 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
        />
        <button
          type="button"
          disabled={generating || !aiEnabled || request.trim().length < 3 || quota.remaining === 0}
          onClick={() => void generate()}
          className="mt-3 rounded-full bg-violet-500 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          {generating ? t('aiGenerating') : t('aiGenerate')}
        </button>
        {generated && (
          <p className="mt-3 rounded-lg bg-violet-950/40 p-2 text-[11px] text-violet-200">
            {t('aiBadge').replace('{model}', aiModel)}
          </p>
        )}
      </section>

      <form onSubmit={(event) => void submit(event)} className="mt-6 flex flex-col gap-3">
        <select
          aria-label={t('template')}
          value={template}
          onChange={(event) => {
            setTemplate(event.target.value as TemplateId);
            setGenerated(null);
            setGeneratedPlaytest(null);
          }}
          className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm"
        >
          {TEMPLATES.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
        <input
          aria-label={t('title')}
          required
          minLength={3}
          maxLength={80}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder={t('title')}
          className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm"
        />
        <textarea
          aria-label={t('rules')}
          required
          minLength={10}
          maxLength={500}
          value={rules}
          onChange={(event) => setRules(event.target.value)}
          placeholder={t('rules')}
          rows={3}
          className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm"
        />
        <div className="flex gap-3">
          <label className="flex-1 text-xs text-slate-400">
            {t('duration')}
            <input
              type="number"
              min={10}
              max={60}
              value={duration}
              onChange={(event) => setDuration(Number(event.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-slate-100"
            />
          </label>
          <label className="flex-1 text-xs text-slate-400">
            {t('difficulty')}
            <select
              value={difficulty}
              onChange={(event) => setDifficulty(event.target.value as typeof difficulty)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-slate-100"
            >
              <option value="easy">easy</option>
              <option value="medium">medium</option>
              <option value="hard">hard</option>
            </select>
          </label>
        </div>
        {error && <p className="text-xs text-red-400">{error}</p>}
        {message && <p className="text-xs text-emerald-400">{message}</p>}
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-indigo-500 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
        >
          {t('submitGame')}
        </button>
      </form>
      <p className="mt-4 text-xs text-slate-500">{t('moderationNotice')}</p>
      <Link to={`/u/${account.handle}`} className="mt-4 inline-block text-xs text-indigo-300">
        {t('myProfile')}
      </Link>
    </main>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/context';
import { demoPlayer } from '../auth/demoIdentity';
import { isFeatureEnabled } from '../../services/rollout';
import type { RuntimeResult } from '../game/GameRuntime';
import type { GameDefinition } from '../game/schema';
import { createDuel, getDuel, joinDuel, submitDuelScore } from './service';
import type { DuelPlayer, DuelState } from './types';

type Props = {
  game: GameDefinition;
  result: RuntimeResult | null;
};

const STORAGE_PREFIX = 'dounao.duel.';

export default function DuelPanel({ game, result }: Props) {
  const { t } = useTranslation();
  const { account } = useAuth();
  const [duel, setDuel] = useState<DuelState | null>(null);
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const submitted = useRef<RuntimeResult | null>(null);
  const duelEnabled = isFeatureEnabled('duels', account?.uid || undefined);

  const player = (): DuelPlayer => account
    ? { uid: account.uid, handle: account.handle }
    : demoPlayer();

  useEffect(() => {
    submitted.current = null;
    setDuel(null);
    setNotice('');
    let active = true;
    const stored = sessionStorage.getItem(`${STORAGE_PREFIX}${game.slug}`);
    if (stored) {
      void getDuel(stored).then((next) => { if (active) setDuel(next); });
    }
    return () => { active = false; };
  }, [game.slug]);

  const remember = (next: DuelState | null) => {
    setDuel(next);
    if (next) sessionStorage.setItem(`${STORAGE_PREFIX}${game.slug}`, next.id);
    else sessionStorage.removeItem(`${STORAGE_PREFIX}${game.slug}`);
  };

  useEffect(() => {
    if (!duel || duel.status === 'finished') return;
    const timer = window.setInterval(() => {
      void getDuel(duel.id).then((next) => { if (next) setDuel(next); });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [duel?.id, duel?.status]);

  useEffect(() => {
    if (!duel || !result || submitted.current === result) return;
    const self = player();
    if ((duel.creatorId === self.uid && duel.creatorResult)
      || (duel.opponentId === self.uid && duel.opponentResult)) return;
    submitted.current = result;
    setBusy(true);
    void submitDuelScore({
      duelId: duel.id,
      gameId: game.slug,
      game,
      answers: result.answers,
      durationMs: result.durationMs,
      clientScore: result.score,
      player: self,
    })
      .then((next) => { setDuel(next); setNotice(''); })
      .catch(() => { setNotice(t('duelSubmitError')); submitted.current = null; })
      .finally(() => setBusy(false));
  }, [duel, result, game, t]);

  async function handleCreate() {
    setBusy(true);
    setNotice('');
    try {
      remember(await createDuel(game.slug, player()));
    } catch {
      setNotice(t('duelCreateError'));
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin() {
    setBusy(true);
    setNotice('');
    try {
      const next = await joinDuel(code, player());
      remember(next);
      setCode('');
    } catch {
      setNotice(t('duelJoinError'));
    } finally {
      setBusy(false);
    }
  }

  if (!duelEnabled) {
    return (
      <section className="mx-auto w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-4">
        <h2 className="text-sm font-bold">{t('duelTitle')}</h2>
        <p className="mt-1 text-[11px] text-amber-300">{t('softLaunchOff')}</p>
      </section>
    );
  }

  if (!duel) {
    return (
      <section className="mx-auto w-full max-w-md rounded-2xl border border-indigo-900 bg-slate-900 p-4">
        <h2 className="text-sm font-bold">{t('duelTitle')}</h2>
        <p className="mt-1 text-[11px] text-slate-400">{t('duelHelp')}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleCreate()}
            className="rounded-full bg-indigo-500 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {t('duelCreate')}
          </button>
          <input
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            placeholder={t('duelCodePlaceholder')}
            maxLength={8}
            className="w-28 rounded-full border border-slate-700 bg-slate-950 px-3 py-2 text-xs uppercase"
          />
          <button
            type="button"
            disabled={busy || code.trim().length < 6}
            onClick={() => void handleJoin()}
            className="rounded-full border border-slate-600 px-4 py-2 text-xs disabled:opacity-50"
          >
            {t('duelJoin')}
          </button>
        </div>
        {notice && <p className="mt-2 text-xs text-amber-300">{notice}</p>}
        <Link to={`/play/${game.slug}`} className="mt-2 inline-block text-[11px] text-slate-500 underline">
          {t('duelPlayAgain')}
        </Link>
      </section>
    );
  }

  const self = player();
  const isCreator = duel.creatorId === self.uid;
  const myResult = isCreator ? duel.creatorResult : duel.opponentResult;
  const theirResult = isCreator ? duel.opponentResult : duel.creatorResult;
  const theirHandle = isCreator ? duel.opponentHandle : duel.creatorHandle;
  let status = t('duelWaiting');
  if (duel.status === 'active') status = `${t('duelActive')} @${theirHandle || '…'}`;
  if (duel.status === 'finished') {
    status = duel.outcome === 'draw'
      ? t('duelDraw')
      : duel.winnerId === self.uid ? t('duelWin') : t('duelLose');
  }

  return (
    <section className="mx-auto w-full max-w-md rounded-2xl border border-indigo-900 bg-slate-900 p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold">{t('duelTitle')}</h2>
        <button
          type="button"
          onClick={() => remember(null)}
          className="text-[10px] text-slate-500 underline"
        >
          {t('duelLeave')}
        </button>
      </div>
      <p className="mt-2 rounded-lg bg-slate-950 px-3 py-2 font-mono text-lg tracking-[0.3em] text-indigo-200">
        {duel.code}
      </p>
      <p className="mt-2 text-xs text-slate-300">{status}</p>
      <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
        <div className="rounded-lg bg-slate-950 p-2">
          <p className="text-slate-500">{t('duelMyScore')}</p>
          <p className="font-semibold tabular-nums">{myResult ? `${myResult.score}/${myResult.maxScore}` : '—'}</p>
        </div>
        <div className="rounded-lg bg-slate-950 p-2">
          <p className="text-slate-500">{t('duelOpponentScore')}</p>
          <p className="font-semibold tabular-nums">
            {theirResult ? `${theirResult.score}/${theirResult.maxScore}` : '—'}
          </p>
        </div>
      </div>
      {busy && <p className="mt-2 text-[11px] text-slate-500">{t('duelSending')}</p>}
      {notice && <p className="mt-2 text-xs text-amber-300">{notice}</p>}
      {duel.status !== 'finished' && !result && (
        <Link
          to={`/play/${game.slug}`}
          className="mt-3 inline-block rounded-full bg-indigo-500 px-4 py-2 text-xs font-semibold text-white"
        >
          {t('duelPlay')}
        </Link>
      )}
    </section>
  );
}

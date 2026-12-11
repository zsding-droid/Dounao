import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/context';
import { getLeaderboard } from './service';
import type { Leaderboard } from './types';

type Props = {
  game: import('../game/schema').GameDefinition;
  refreshKey?: number;
};

export default function LeaderboardPanel({ game, refreshKey = 0 }: Props) {
  const { t } = useTranslation();
  const { account } = useAuth();
  const [board, setBoard] = useState<Leaderboard | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getLeaderboard(game.slug, game)
      .then((next) => { if (active) setBoard(next); })
      .catch(() => { if (active) setError(t('leaderboardError')); });
    return () => { active = false; };
  }, [game, refreshKey, t]);

  return (
    <section className="mx-auto w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-bold">{t('leaderboardTitle')}</h2>
        <span className="text-[10px] uppercase tracking-widest text-slate-500">
          {board?.backend === 'demo-local' ? t('leaderboardDemo') : t('leaderboardServer')}
        </span>
      </div>
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
      {board && board.entries.length === 0 && (
        <p className="mt-2 text-xs text-slate-500">{t('leaderboardEmpty')}</p>
      )}
      {board && board.entries.length > 0 && (
        <ol className="mt-3 grid gap-1">
          {board.entries.slice(0, 5).map((entry, index) => (
            <li
              key={`${entry.uid}-${entry.at}`}
              className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs ${
                account?.uid === entry.uid ? 'bg-indigo-950/50 text-indigo-200' : 'bg-slate-950 text-slate-300'
              }`}
            >
              <span className="flex items-center gap-2">
                <span className="w-4 text-slate-500">{index + 1}</span>
                <span className="font-semibold">@{entry.handle}</span>
                {account?.uid === entry.uid && <span className="text-[10px]">{t('leaderboardYou')}</span>}
              </span>
              <span className="tabular-nums">{entry.score}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

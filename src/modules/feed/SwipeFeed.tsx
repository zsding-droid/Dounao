import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { GameDefinition } from '../game/schema';
import GameRuntime, { type RuntimeResult } from '../game/GameRuntime';
import { useAuth } from '../auth/context';
import { authorForGame } from '../social/authors';
import { useSocial } from '../social/context';
import ReportButton from '../moderation/ReportButton';
import { useFeed } from './context';
import { rankGames } from './service';

const DIFFICULTY_OPTIONS = [
  { label: 'Trop facile', value: 1 },
  { label: 'Bien calibré', value: 2 },
  { label: 'Trop dur', value: 3 },
];

export default function SwipeFeed({ games: providedGames }: { games?: GameDefinition[] }) {
  const { t } = useTranslation();
  const { ranked, stats, recent, signal } = useFeed();
  const { account } = useAuth();
  const { isFollowing, toggle } = useSocial();
  const rankedItems = providedGames ? rankGames(providedGames, stats, recent) : ranked;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewedRef = useRef<Set<string>>(new Set());
  const [activeIndex, setActiveIndex] = useState(0);
  const [locked, setLocked] = useState(false);
  const [finished, setFinished] = useState<Record<string, RuntimeResult>>({});

  const games = rankedItems.map((item) => item.game);
  const activeGame = games[activeIndex];

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const cards = Array.from(root.querySelectorAll<HTMLElement>('[data-card-index]'));
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.6) return;
        const index = Number((entry.target as HTMLElement).dataset.cardIndex);
        if (Number.isFinite(index)) setActiveIndex(index);
      });
    }, { root, threshold: [0.6] });

    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [rankedItems.length]);

  useEffect(() => {
    if (!activeGame || viewedRef.current.has(activeGame.slug)) return;
    const timer = window.setTimeout(() => {
      signal(activeGame, 'view');
      viewedRef.current.add(activeGame.slug);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [activeGame, signal]);

  useEffect(() => {
    const container = containerRef.current;
    if (container) container.style.overflowY = locked ? 'hidden' : 'auto';
  }, [locked]);

  const goTo = useCallback((index: number) => {
    const card = containerRef.current?.querySelector<HTMLElement>(`[data-card-index="${index}"]`);
    card?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const share = useCallback(async (game: GameDefinition) => {
    const url = `${window.location.origin}/jeu/${game.slug}`;
    const payload = { title: game.meta.title, text: game.meta.description || game.meta.rules, url };
    try {
      if (navigator.share) await navigator.share(payload);
      else if (navigator.clipboard) await navigator.clipboard.writeText(url);
      else return;
      signal(game, 'share');
    } catch {
      // Partage annulé : aucun signal enregistré.
    }
  }, [signal]);

  const handleStart = useCallback((game: GameDefinition) => {
    setLocked(true);
    setFinished((previous) => {
      if (!previous[game.slug]) return previous;
      const next = { ...previous };
      delete next[game.slug];
      return next;
    });
  }, []);

  const handleFinish = useCallback((game: GameDefinition, result: RuntimeResult) => {
    setLocked(false);
    setFinished((previous) => ({ ...previous, [game.slug]: result }));
    if (!result.timedOut && result.correct > 0) signal(game, 'completion');
  }, [signal]);

  if (games.length === 0) {
    return (
      <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <h2 className="text-xl font-bold">{t('emptyFollowing')}</h2>
        <p className="text-sm text-slate-400">{t('emptyFollowingHelp')}</p>
        <Link to="/" className="rounded-full bg-indigo-500 px-5 py-2 text-sm font-semibold text-white">
          {t('discover')}
        </Link>
      </main>
    );
  }

  return (
    <div
      ref={containerRef}
      className="h-[calc(100dvh-57px)] snap-y snap-mandatory overflow-y-auto overscroll-contain"
    >
      {rankedItems.map((item, index) => {
        const game = item.game;
        const author = authorForGame(game);
        const isActive = index === activeIndex;
        const result = finished[game.slug];

        return (
          <section
            key={game.slug}
            data-card-index={index}
            className="relative h-full snap-start snap-always"
          >
            <div className="mx-auto flex h-full max-w-md flex-col px-4 pb-5 pt-3">
              <div className="mb-2 flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-slate-500">
                    {game.meta.category} · {game.meta.durationSec}s · score {item.score.toFixed(2)}
                  </p>
                  <h2 className="text-sm font-bold">{game.meta.title}</h2>
                  {author && (
                    <div className="mt-1 flex items-center gap-2">
                      <Link to={`/u/${author.handle}`} className="text-xs text-slate-400 hover:text-indigo-300">
                        @{author.handle}
                      </Link>
                      {account?.uid !== author.uid && (
                        account ? (
                          <button
                            type="button"
                            onClick={() => void toggle(author.uid)}
                            className={`rounded-full border px-2 py-0.5 text-[10px] ${
                              isFollowing(author.uid)
                                ? 'border-slate-600 text-slate-400'
                                : 'border-indigo-500 text-indigo-300'
                            }`}
                          >
                            {isFollowing(author.uid) ? t('unfollow') : t('follow')}
                          </button>
                        ) : (
                          <Link
                            to="/connexion?next=/"
                            className="rounded-full border border-indigo-500 px-2 py-0.5 text-[10px] text-indigo-300"
                          >
                            {t('follow')}
                          </Link>
                        )
                      )}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void share(game)}
                    className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-300"
                  >
                    Partager
                  </button>
                  <ReportButton targetId={game.slug} />
                </div>
              </div>

              <div className="min-h-0 flex-1">
                {isActive ? (
                  <GameRuntime
                    game={game}
                    onStart={() => handleStart(game)}
                    onFinish={(runtimeResult) => handleFinish(game, runtimeResult)}
                    onReplay={() => signal(game, 'replay')}
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center">
                    <p className="text-5xl font-black text-indigo-400">{index + 1}</p>
                    <p className="mt-3 text-sm text-slate-400">
                      {game.meta.description || game.meta.rules}
                    </p>
                    <button
                      type="button"
                      onClick={() => goTo(index)}
                      className="mt-5 rounded-full bg-indigo-500 px-5 py-2 text-sm font-semibold text-white"
                    >
                      Jouer
                    </button>
                  </div>
                )}
              </div>

              {isActive && result && (
                <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs">
                  <span className="text-slate-500">Difficulté ?</span>
                  {DIFFICULTY_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => signal(game, 'difficulty', option.value)}
                      className="rounded-full border border-slate-700 px-3 py-1 text-slate-300"
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <p className="pointer-events-none absolute bottom-1 left-0 right-0 text-center text-[10px] text-slate-600">
              Glisse vers le haut pour le jeu suivant
            </p>
          </section>
        );
      })}
    </div>
  );
}

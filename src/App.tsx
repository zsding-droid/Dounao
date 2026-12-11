import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { track, trackPageView } from './services/analytics';
import { OPEN_CONSENT_EVENT, setMinorMode } from './services/ads';
import { setSeo } from './services/seo';
import AdSlot from './modules/ads/AdSlot';
import ConsentManager from './modules/ads/ConsentManager';
import { seedGames } from './modules/game/seeds';
import { validateGameDefinition, type GameDefinition } from './modules/game/schema';
import GameRuntime, { type RuntimeResult } from './modules/game/GameRuntime';
import CreatePage from './modules/game/CreatePage';
import LeaderboardPanel from './modules/leaderboard/LeaderboardPanel';
import { submitScore } from './modules/leaderboard/service';
import DuelPanel from './modules/duel/DuelPanel';
import { useAuth } from './modules/auth/context';
import LoginPage from './modules/auth/LoginPage';
import { authorForGame } from './modules/social/authors';
import { useSocial } from './modules/social/context';
import ProfilePage from './modules/social/ProfilePage';
import { useFeed } from './modules/feed/context';
import SwipeFeed from './modules/feed/SwipeFeed';
import { getPublishedGames } from './modules/moderation/service';
import ModerationPage from './modules/moderation/ModerationPage';
import ReportButton from './modules/moderation/ReportButton';

function usePublishedGames(): GameDefinition[] {
  const [games, setGames] = useState<GameDefinition[]>([]);
  useEffect(() => {
    let active = true;
    getPublishedGames()
      .then((items) => {
        if (!active) return;
        setGames(items.flatMap((item) => {
          const parsed = validateGameDefinition(item.content);
          return parsed.success ? [parsed.data] : [];
        }));
      })
      .catch(() => setGames([]));
    return () => { active = false; };
  }, []);
  return games;
}

function FeedPage() {
  const { t } = useTranslation();
  const { following } = useSocial();
  const published = usePublishedGames();
  const [mode, setMode] = useState<'discover' | 'following'>('discover');
  const allGames = useMemo(() => {
    const bySlug = new Map<string, GameDefinition>();
    for (const game of [...seedGames, ...published]) bySlug.set(game.slug, game);
    return [...bySlug.values()];
  }, [published]);
  const games = mode === 'following'
    ? allGames.filter((game) => {
        const author = authorForGame(game);
        return author ? following.includes(author.uid) : false;
      })
    : allGames;

  useEffect(() => {
    setSeo({
      title: 'Dounao — Mini-jeux cérébraux',
      description: t('tagline'),
      canonical: 'https://dounao.renso.io/',
    });
  }, [t]);

  return (
    <div>
      <div className="flex gap-2 border-b border-slate-800 px-4 py-2">
        {(['discover', 'following'] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setMode(value)}
            className={`rounded-full px-3 py-1 text-xs ${
              mode === value ? 'bg-indigo-500 text-white' : 'border border-slate-700 text-slate-400'
            }`}
          >
            {value === 'discover' ? t('discover') : t('following')}
          </button>
        ))}
      </div>
      <AdSlot slot="feed" className="mt-3" />
      <SwipeFeed games={games} />
    </div>
  );
}

function GamePage() {
  const { slug } = useParams();
  const { t } = useTranslation();
  const { account } = useAuth();
  const [published, setPublished] = useState<Awaited<ReturnType<typeof getPublishedGames>>>([]);
  const [result, setResult] = useState<RuntimeResult | null>(null);
  const [scoreVersion, setScoreVersion] = useState(0);
  const submitted = useRef<RuntimeResult | null>(null);

  useEffect(() => {
    setResult(null);
    setScoreVersion(0);
    submitted.current = null;
    let active = true;
    getPublishedGames().then((items) => { if (active) setPublished(items); }).catch(() => setPublished([]));
    return () => { active = false; };
  }, [slug]);

  const publishedGame = published.find((item) => item.slug === slug);
  const publishedDefinition = publishedGame ? validateGameDefinition(publishedGame.content) : null;
  const game = seedGames.find((item) => item.slug === slug)
    || (publishedDefinition?.success ? publishedDefinition.data : undefined);

  useEffect(() => {
    if (game) {
      setSeo({
        title: `${game.meta.title} — Dounao`,
        description: game.meta.description || game.meta.rules,
        canonical: `https://dounao.renso.io/jeu/${game.slug}`,
      });
    }
  }, [game]);

  useEffect(() => {
    if (!game || !result || account?.minor || submitted.current === result) return;
    submitted.current = result;
    void submitScore({
      gameId: game.slug,
      game,
      answers: result.answers,
      durationMs: result.durationMs,
      clientScore: result.score,
      player: account ? { uid: account.uid, handle: account.handle } : null,
    })
      .then(() => setScoreVersion((value) => value + 1))
      .catch(() => {});
  }, [game, result, account]);

  if (!game) {
    return (
      <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="text-2xl font-bold">Jeu introuvable</h1>
        <Link to="/" className="rounded-full bg-indigo-500 px-5 py-2 font-semibold text-white">
          Retour au feed
        </Link>
      </main>
    );
  }

  return (
    <div>
      {publishedGame?.aiGenerated && (
        <p className="bg-violet-950/40 px-4 py-2 text-center text-[11px] text-violet-200">
          {t('aiGeneratedPublic').replace('{model}', publishedGame.aiModel || 'inconnu')}
        </p>
      )}
      <GameRuntime
        game={game}
        onStart={() => {
          submitted.current = null;
          setResult(null);
        }}
        onFinish={(next) => {
          setResult(next);
          track('game_completed', {
            slug: game.slug,
            score: next.score,
            maxScore: next.maxScore,
            correct: next.correct,
            total: next.total,
            durationMs: next.durationMs,
            timedOut: next.timedOut,
          });
        }}
      />
      <DuelPanel game={game} result={result} />
      <div className="mt-6 grid gap-3">
        {result && !account?.minor && <LeaderboardPanel game={game} refreshKey={scoreVersion} />}
        {result && <AdSlot slot="result" />}
      </div>
      <div className="mx-auto flex max-w-md items-center justify-between px-4 pb-6 pt-2">
        <Link to="/" className="text-xs text-slate-500">{t('feed')}</Link>
        <ReportButton targetId={game.slug} />
      </div>
    </div>
  );
}

export default function App() {
  const { t } = useTranslation();
  const { refreshRanking } = useFeed();
  const { account, signOut, setMinor } = useAuth();
  const location = useLocation();

  useEffect(() => {
    setMinorMode(account?.minor === true);
  }, [account?.minor]);

  useEffect(() => {
    trackPageView(location.pathname);
  }, [location.pathname]);

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-100">
      <header className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <Link to="/" className="text-lg font-black tracking-tight">DOUNAO</Link>
        <nav className="flex items-center gap-4 text-xs text-slate-400">
          <button
            type="button"
            onClick={refreshRanking}
            className="rounded-full border border-slate-700 px-3 py-1"
          >
            {t('refresh')}
          </button>
          <Link to="/create">{t('create')}</Link>
          <Link to="/moderation">{t('moderation')}</Link>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))}
            className="text-slate-500"
          >
            {t('cookies')}
          </button>
          {account ? (
            <>
              <Link to={`/u/${account.handle}`} className="text-indigo-300">@{account.handle}</Link>
              <button
                type="button"
                onClick={() => void setMinor(!account.minor)}
                className={account.minor ? 'text-amber-300' : 'text-slate-500'}
              >
                {account.minor ? t('minorOn') : t('minorOff')}
              </button>
              <button type="button" onClick={() => void signOut()} className="text-slate-500">
                {t('signOut')}
              </button>
            </>
          ) : (
            <Link to="/connexion" className="text-indigo-300">{t('login')}</Link>
          )}
        </nav>
      </header>
      {account?.minor && (
        <p className="bg-amber-950/40 px-4 py-2 text-center text-[11px] text-amber-200">
          {t('minorNotice')}
        </p>
      )}
      <Routes>
        <Route path="/" element={<FeedPage />} />
        <Route path="/play/:slug" element={<GamePage />} />
        <Route path="/connexion" element={<LoginPage />} />
        <Route path="/u/:handle" element={<ProfilePage />} />
        <Route path="/create" element={<CreatePage />} />
        <Route path="/moderation" element={<ModerationPage />} />
      </Routes>
      <ConsentManager />
    </div>
  );
}

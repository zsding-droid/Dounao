import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/context';
import { seedGames } from '../game/seeds';
import { validateGameDefinition } from '../game/schema';
import { getPublishedGames } from '../moderation/service';
import { setSeo } from '../../services/seo';
import { authorByHandle, gamesByAuthor } from './authors';
import { useSocial } from './context';
import { getFollowers } from './service';
import type { Author } from './types';

export default function ProfilePage() {
  const { handle = '' } = useParams();
  const { t } = useTranslation();
  const { account } = useAuth();
  const { isFollowing, toggle } = useSocial();
  const [followerCount, setFollowerCount] = useState(0);
  const [published, setPublished] = useState<Awaited<ReturnType<typeof getPublishedGames>>>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getPublishedGames().then(setPublished).catch(() => setPublished([]));
  }, []);

  const known = authorByHandle(handle);
  const isMe = Boolean(account && account.handle === handle.toLowerCase());
  const profile: Author | null = known || (isMe && account ? {
    uid: account.uid,
    handle: account.handle,
    displayName: account.displayName,
    bio: '',
    avatarColor: 'bg-indigo-500',
  } : null);

  useEffect(() => {
    if (!profile) return;
    setSeo({
      title: `@${profile.handle} — Dounao`,
      description: profile.bio || `${profile.displayName} — Dounao`,
      canonical: `https://dounao.renso.io/u/${profile.handle}`,
    });
    getFollowers(profile.uid).then((ids) => setFollowerCount(ids.length)).catch(() => setFollowerCount(0));
  }, [profile?.uid, profile?.handle, profile?.displayName, profile?.bio]);

  if (!profile) {
    return (
      <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="text-2xl font-bold">{t('profileNotFound')}</h1>
        <Link to="/" className="rounded-full bg-indigo-500 px-5 py-2 text-sm font-semibold text-white">{t('feed')}</Link>
      </main>
    );
  }

  const publishedForProfile = published.filter((item) => item.authorId === profile.uid);
  const games = [
    ...gamesByAuthor(profile.uid, seedGames),
    ...publishedForProfile.flatMap((item) => {
      const parsed = validateGameDefinition(item.content);
      return parsed.success ? [parsed.data] : [];
    }),
  ];
  const following = isFollowing(profile.uid);

  return (
    <main className="mx-auto w-full max-w-md px-4 py-8">
      <div className="flex items-center gap-4">
        <div className={`flex h-16 w-16 items-center justify-center rounded-2xl text-2xl font-black text-white ${profile.avatarColor}`}>
          {profile.displayName.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold">{profile.displayName}</h1>
          <p className="text-sm text-slate-400">@{profile.handle}</p>
          <p className="mt-1 text-xs text-slate-500">
            {games.length} {t('gamesCount')} · {followerCount} {t('followersCount')}
          </p>
        </div>
      </div>

      {profile.bio && <p className="mt-4 text-sm text-slate-400">{profile.bio}</p>}

      {!isMe && (
        <div className="mt-5">
          {account ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void toggle(profile.uid).finally(() => setBusy(false));
              }}
              className={`rounded-full px-5 py-2 text-sm font-semibold disabled:opacity-50 ${
                following ? 'border border-slate-600 text-slate-300' : 'bg-indigo-500 text-white'
              }`}
            >
              {following ? t('unfollow') : t('follow')}
            </button>
          ) : (
            <Link
              to={`/connexion?next=/u/${profile.handle}`}
              className="inline-block rounded-full bg-indigo-500 px-5 py-2 text-sm font-semibold text-white"
            >
              {t('followSignIn')}
            </Link>
          )}
        </div>
      )}

      <h2 className="mt-8 text-xs uppercase tracking-widest text-slate-500">{t('publishedGames')}</h2>
      {games.length ? (
        <section className="mt-3 grid gap-2">
          {games.map((game) => (
            <Link
              key={game.slug}
              to={`/jeu/${game.slug}`}
              className="rounded-2xl border border-slate-800 bg-slate-900 p-4 text-sm hover:border-indigo-500"
            >
              <span className="font-bold">{game.meta.title}</span>
              {publishedForProfile.some((item) => item.slug === game.slug && item.aiGenerated) && (
                <span className="ml-2 rounded-full bg-violet-900/60 px-2 py-0.5 text-[10px] text-violet-200">IA</span>
              )}
              <span className="ml-2 text-xs text-slate-500">{game.meta.category} · {game.meta.durationSec}s</span>
            </Link>
          ))}
        </section>
      ) : (
        <p className="mt-3 rounded-2xl border border-slate-800 p-4 text-sm text-slate-500">
          {isMe ? t('noGamesYet') : t('noGames')}
        </p>
      )}
    </main>
  );
}

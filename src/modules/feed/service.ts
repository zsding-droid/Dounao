import type { TemplateId } from '../game/base';
import type { GameDefinition } from '../game/schema';
import type { GameStats, RankedGame, SignalType } from './types';

const STATS_KEY = 'dounao.feed.stats.v1';
const RECENT_KEY = 'dounao.feed.recent.v1';
const RECENT_LIMIT = 6;

export function emptyStats(): GameStats {
  return {
    views: 0,
    completions: 0,
    replays: 0,
    shares: 0,
    difficultySum: 0,
    difficultyCount: 0,
    lastSignalAt: 0,
  };
}

export function loadStats(): Record<string, GameStats> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STATS_KEY);
    return raw ? JSON.parse(raw) as Record<string, GameStats> : {};
  } catch {
    return {};
  }
}

export function saveStats(stats: Record<string, GameStats>): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STATS_KEY, JSON.stringify(stats));
}

export function loadRecent(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function saveRecent(slugs: string[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(RECENT_KEY, JSON.stringify(slugs.slice(0, RECENT_LIMIT)));
}

function withRecent(recent: string[], slug: string): string[] {
  return [slug, ...recent.filter((item) => item !== slug)].slice(0, RECENT_LIMIT);
}

export function applySignal(
  stats: Record<string, GameStats>,
  recent: string[],
  slug: string,
  type: SignalType,
  value?: number,
): { stats: Record<string, GameStats>; recent: string[] } {
  const current = stats[slug] || emptyStats();
  const at = Date.now();
  const next: GameStats = { ...current, lastSignalAt: at };

  if (type === 'view') next.views += 1;
  if (type === 'completion') next.completions += 1;
  if (type === 'replay') next.replays += 1;
  if (type === 'share') next.shares += 1;
  if (type === 'difficulty' && typeof value === 'number') {
    next.difficultySum += Math.max(1, Math.min(3, value));
    next.difficultyCount += 1;
  }

  const nextRecent = type === 'view' || type === 'completion' ? withRecent(recent, slug) : recent;

  return { stats: { ...stats, [slug]: next }, recent: nextRecent };
}

export function rankGames(
  games: GameDefinition[],
  stats: Record<string, GameStats>,
  recent: string[],
): RankedGame[] {
  const recentTemplates = new Set(
    recent
      .map((slug) => games.find((game) => game.slug === slug)?.templateId)
      .filter((item): item is TemplateId => Boolean(item)),
  );

  return games
    .map((game) => {
      const current = stats[game.slug] || emptyStats();
      const engagement = Math.min(
        1,
        (current.completions * 2 + current.replays * 3 + current.shares * 4) / Math.max(5, current.views),
      );
      const freshness = recent.includes(game.slug) ? 0.25 : 1;
      const diversity = recentTemplates.has(game.templateId) ? 0 : 1;
      const score = 0.6 * engagement + 0.2 * freshness + 0.2 * diversity;

      return { game, score, parts: { engagement, freshness, diversity } };
    })
    .sort((a, b) => b.score - a.score || a.game.slug.localeCompare(b.game.slug));
}

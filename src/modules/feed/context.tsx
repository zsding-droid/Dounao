import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { GameDefinition } from '../game/schema';
import { track } from '../../services/analytics';
import { seedGames } from '../game/seeds';
import {
  applySignal,
  loadRecent,
  loadStats,
  rankGames,
  saveRecent,
  saveStats,
} from './service';
import type { GameStats, RankedGame, SignalType } from './types';

type FeedContextValue = {
  stats: Record<string, GameStats>;
  recent: string[];
  ranked: RankedGame[];
  signal: (game: GameDefinition, type: SignalType, value?: number) => void;
  refreshRanking: () => void;
};

const FeedContext = createContext<FeedContextValue | null>(null);

type Props = {
  children: ReactNode;
  games?: GameDefinition[];
};

export function FeedProvider({ children, games = seedGames }: Props) {
  const statsRef = useRef(loadStats());
  const recentRef = useRef(loadRecent());
  const [stats, setStats] = useState(statsRef.current);
  const [recent, setRecent] = useState(recentRef.current);
  const [ranked, setRanked] = useState(() => rankGames(games, statsRef.current, recentRef.current));

  useEffect(() => {
    setRanked(rankGames(games, statsRef.current, recentRef.current));
  }, [games]);

  const signal = useCallback((game: GameDefinition, type: SignalType, value?: number) => {
    const next = applySignal(statsRef.current, recentRef.current, game.slug, type, value);
    statsRef.current = next.stats;
    recentRef.current = next.recent;
    setStats(next.stats);
    setRecent(next.recent);
    saveStats(next.stats);
    saveRecent(next.recent);
    track('game_signal', { slug: game.slug, type, value: value ?? null });
  }, []);

  const refreshRanking = useCallback(() => {
    setRanked(rankGames(games, statsRef.current, recentRef.current));
  }, [games]);

  return (
    <FeedContext.Provider value={{ stats, recent, ranked, signal, refreshRanking }}>
      {children}
    </FeedContext.Provider>
  );
}

export function useFeed(): FeedContextValue {
  const context = useContext(FeedContext);
  if (!context) throw new Error('useFeed doit être utilisé dans FeedProvider.');
  return context;
}

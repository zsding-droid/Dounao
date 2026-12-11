import type { GameDefinition } from '../game/schema';
import type { Author } from './types';

export const authors: Author[] = [
  {
    uid: 'seed-aria',
    handle: 'aria',
    displayName: 'Aria',
    bio: 'Logique et suites numériques.',
    avatarColor: 'bg-indigo-500',
  },
  {
    uid: 'seed-max',
    handle: 'max',
    displayName: 'Max',
    bio: 'Calcul mental et réflexes.',
    avatarColor: 'bg-emerald-500',
  },
  {
    uid: 'seed-lea',
    handle: 'lea',
    displayName: 'Léa',
    bio: 'Mémoire et culture générale.',
    avatarColor: 'bg-rose-500',
  },
];

const GAME_AUTHOR: Record<string, string> = {
  'sequence-eclair': 'seed-lea',
  'logique-rapide': 'seed-aria',
  'calcul-express': 'seed-max',
  'sudoku-4x4': 'seed-aria',
  'reflex-couleur': 'seed-max',
  'culture-express': 'seed-lea',
};

export function authorForGame(game: GameDefinition): Author | null {
  const uid = GAME_AUTHOR[game.slug];
  return authors.find((author) => author.uid === uid) || null;
}

export function gamesByAuthor(uid: string, games: GameDefinition[]): GameDefinition[] {
  return games.filter((game) => GAME_AUTHOR[game.slug] === uid);
}

export function authorByHandle(handle: string): Author | null {
  return authors.find((author) => author.handle === handle.toLowerCase()) || null;
}

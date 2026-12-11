import { initializeApp } from 'firebase-admin/app';

initializeApp();

export { generateGame } from './generateGame';
export { createDuel, getDuel, joinDuel, submitDuelScore } from './duels';
export { getLeaderboard, submitScore } from './leaderboard';
export {
  appealModeration,
  getModerationQueue,
  getMySubmissions,
  reportGame,
  reviewModeration,
  submitGame,
} from './moderation';

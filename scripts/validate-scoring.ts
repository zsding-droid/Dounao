import assert from 'node:assert/strict';
import { perfectAnswers } from '../src/modules/ai/playtestBot';
import { seedGames } from '../src/modules/game/seeds';
import { scoreGame } from '../src/modules/game/service';
import { normalizeAnswers, scoreStoredGame } from '../functions/src/scoring';
import { syncSeedDefinitions } from './sync-seed-definitions';
import { syncTemplateManifest } from './sync-template-manifest';

await syncTemplateManifest();
await syncSeedDefinitions();
const { findSeedDefinition } = await import('../functions/src/seedDefinitions');

const durationMs = 1800;

for (const game of seedGames) {
  assert.deepEqual(findSeedDefinition(game.slug), game, `Jeu ${game.slug} absent du catalogue serveur.`);
  const raw = perfectAnswers(game, 0).map(({ roundId, value }) => ({ roundId, value }));
  const clientAnswers = raw.map((answer) => ({
    ...answer,
    responseMs: Math.round(durationMs / raw.length),
  }));
  const client = scoreGame(game, clientAnswers);
  const server = scoreStoredGame(game, normalizeAnswers(game, raw, durationMs));

  assert.deepEqual(
    { score: server.score, correct: server.correct, total: server.total, maxScore: server.maxScore },
    { score: client.score, correct: client.correct, total: client.total, maxScore: client.maxScore },
    `Écart serveur/client sur ${game.slug}`,
  );
}

console.log(`Score serveur : ${seedGames.length}/${seedGames.length} jeux identiques au score client, catalogue serveur synchronisé.`);

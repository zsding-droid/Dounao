import assert from 'node:assert/strict';
import { decideDuel } from '../functions/src/duelOutcome';

const a = { uid: 'aria', score: 80, durationMs: 9000 };
const b = { uid: 'max', score: 60, durationMs: 7000 };

assert.deepEqual(decideDuel(a, b), { winnerId: 'aria', outcome: 'win' });
assert.deepEqual(decideDuel(b, a), { winnerId: 'aria', outcome: 'win' });
assert.deepEqual(
  decideDuel({ ...a, durationMs: 8000 }, { ...b, score: 80, durationMs: 6000 }),
  { winnerId: 'max', outcome: 'win' },
);
assert.deepEqual(
  decideDuel({ ...a, durationMs: 8000 }, { ...b, score: 80, durationMs: 8000 }),
  { winnerId: null, outcome: 'draw' },
);
assert.throws(() => decideDuel(a, null));

console.log('Départage des duels : 5 cas validés (score, rapidité, égalité, ordre, incomplet).');

import assert from 'node:assert/strict';
import { checkSubmission } from '../functions/src/autoCheck';

const known = [
  { title: 'Séquence éclair', rules: 'Mémorise la séquence affichée puis rejoue-la dans le même ordre en touchant les symboles.' },
];

const base = {
  title: 'Suites colorées',
  rules: 'Choisis la bonne couleur pour chaque suite logique proposée.',
  known,
};

const pass = checkSubmission(base);
assert.equal(pass.decision, 'pass', JSON.stringify(pass));
assert.equal(pass.risk, 'low');

const hate = checkSubmission({ ...base, rules: 'Jeu de haine contre un groupe.' });
assert.equal(hate.decision, 'block');
assert.ok(hate.reasons.some((reason) => reason.code === 'blocked-term'));

const email = checkSubmission({ ...base, title: 'Contactez moi', rules: 'Écrivez à joueur@example.com pour jouer.' });
assert.equal(email.decision, 'block');
assert.ok(email.reasons.some((reason) => reason.code === 'personal-data'));

const placeholder = checkSubmission({ ...base, rules: 'Choisis la bonne couleur. TODO: compléter les manches.' });
assert.equal(placeholder.decision, 'review');
assert.ok(placeholder.reasons.some((reason) => reason.code === 'placeholder'));

const duplicate = checkSubmission({
  title: 'Séquence éclair',
  rules: 'Mémorise la séquence affichée puis rejoue-la dans le même ordre en touchant les symboles.',
  known,
});
assert.equal(duplicate.decision, 'review');
assert.ok(duplicate.reasons.some((reason) => reason.code === 'duplicate'));

const ai = checkSubmission({ ...base, aiGenerated: true, aiModel: 'hy4-flash' });
assert.equal(ai.decision, 'review');
assert.ok(ai.reasons.some((reason) => reason.code === 'ai-generated'));

const short = checkSubmission({ ...base, title: 'X', rules: 'court' });
assert.equal(short.decision, 'block');
assert.ok(short.reasons.some((reason) => reason.code === 'length'));

console.log(`Modération auto : 7 cas validés (pass, block ×3, review ×3).`);

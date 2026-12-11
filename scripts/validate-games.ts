import { validateGameDefinition } from '../src/modules/game/schema';
import { seedGames } from '../src/modules/game/seeds';
import { templateRegistry } from '../src/modules/game/templateRegistry';
import { toPublicDefinition } from '../src/modules/game/runtime/redact';
import { playtest } from '../src/modules/ai/playtestBot';
import { TEMPLATE_MANIFEST } from '../src/modules/game/manifest';

const SECRET_KEYS = [...new Set(TEMPLATE_MANIFEST.flatMap((template) => template.secretFields))]
  .map((key) => `"${key}"`);
let failed = false;

console.log(`Validation de ${seedGames.length} jeux seed...`);

for (const game of seedGames) {
  const result = validateGameDefinition(game);
  if (result.success) {
    const publicJson = JSON.stringify(toPublicDefinition(game));
    const leaked = SECRET_KEYS.filter((key) => publicJson.includes(key));
    if (leaked.length > 0) {
      failed = true;
      console.error(`KO  ${game.slug} -> solutions exposées à l'iframe: ${leaked.join(', ')}`);
    } else {
      const test = playtest(game);
      if (!test.ok) {
        failed = true;
        console.error(`KO  ${game.slug} -> playtest: ${test.issues.join(' | ')}`);
      } else {
        console.log(`OK  ${game.templateId.padEnd(10)} ${game.slug} (playtest ${test.correct}/${test.total})`);
      }
    }
  } else {
    failed = true;
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'racine'}: ${issue.message}`)
      .join(' | ');
    console.error(`KO  ${game.templateId} ${game.slug} -> ${details}`);
  }
}

const covered = new Set(seedGames.map((game) => game.templateId));
for (const template of templateRegistry) {
  if (!covered.has(template.id)) {
    failed = true;
    console.error(`KO  Template non couvert: ${template.id}`);
  }
}

const manifestIds = TEMPLATE_MANIFEST.map((template) => template.id);
if (new Set(manifestIds).size !== manifestIds.length) {
  failed = true;
  console.error('KO  Identifiants de moteurs dupliqués dans le manifeste.');
}
for (const descriptor of TEMPLATE_MANIFEST) {
  if (!covered.has(descriptor.id)) {
    failed = true;
    console.error(`KO  Moteur du manifeste sans jeu seed: ${descriptor.id}`);
  }
  if (descriptor.secretFields.length === 0) {
    failed = true;
    console.error(`KO  Aucun champ sensible déclaré pour ${descriptor.id}.`);
  }
  if (!['memory', 'choice', 'sudoku', 'reflex'].includes(descriptor.renderer)) {
    failed = true;
    console.error(`KO  Rendu inconnu pour ${descriptor.id}: ${descriptor.renderer}`);
  }
}
for (const template of templateRegistry) {
  if (!manifestIds.includes(template.id)) {
    failed = true;
    console.error(`KO  Moteur non déclaré dans le manifeste: ${template.id}`);
  }
}

try {
  toPublicDefinition({ templateId: 'UNKNOWN', rounds: [] } as never);
  failed = true;
  console.error('KO  La redaction doit refuser un template inconnu.');
} catch {
  // Comportement attendu : fail closed.
}

const slugs = seedGames.map((game) => game.slug);
if (new Set(slugs).size !== slugs.length) {
  failed = true;
  console.error('KO  Slugs dupliqués.');
}

const durations = seedGames.filter((game) => game.meta.durationSec > 60);
if (durations.length > 0) {
  failed = true;
  console.error(`KO  Durée > 60s: ${durations.map((game) => game.slug).join(', ')}`);
}

if (failed) {
  console.error('G2 échoué.');
  process.exit(1);
}

console.log(`Jeux validés : ${templateRegistry.length} templates couverts, ${seedGames.length} jeux conformes, slugs uniques, solutions non exposées, playtest vert.`);

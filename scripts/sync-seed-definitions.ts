import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { seedGames } from '../src/modules/game/seeds';

const TARGET = fileURLToPath(new URL('../functions/src/seedDefinitions.ts', import.meta.url));

/** Exporte les jeux intégrés vers Cloud Functions afin que le score soit recalculé côté serveur. */
export async function syncSeedDefinitions(): Promise<number> {
  const catalog: Record<string, unknown> = {};
  for (const game of seedGames) catalog[game.slug] = game;

  const body = JSON.stringify(catalog, null, 2);
  const source = `// Fichier généré par npm run sync:seeds — ne pas modifier à la main.\n`
    + `export const seedDefinitions: Record<string, unknown> = ${body};\n\n`
    + `export function findSeedDefinition(slug: string): unknown | null {\n`
    + `  return Object.prototype.hasOwnProperty.call(seedDefinitions, slug) ? seedDefinitions[slug] : null;\n`
    + `}\n`;

  await writeFile(TARGET, source, 'utf8');
  return seedGames.length;
}

const invoked = process.argv[1] ? resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url)) : false;
if (invoked) {
  void syncSeedDefinitions().then((count) => {
    console.log(`Catalogue serveur synchronisé : ${count} jeux intégrés.`);
  });
}

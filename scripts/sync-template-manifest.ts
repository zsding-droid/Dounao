import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORY_IDS, TEMPLATE_IDS, TEMPLATE_MANIFEST } from '../src/modules/game/manifest';

const TARGET = fileURLToPath(new URL('../functions/src/templateManifest.ts', import.meta.url));

/** Le serveur ne peut pas importer Zod : on lui exporte la partie sérialisable du manifeste. */
export async function syncTemplateManifest(): Promise<number> {
  const rows = TEMPLATE_MANIFEST.map((template) => ({
    id: template.id,
    category: template.category,
    renderer: template.renderer,
    displayField: template.displayField,
    secretFields: [...template.secretFields],
    scoring: { ...template.scoring },
  }));

  const source = `// Fichier généré par npm run sync:templates — ne pas modifier à la main.\n`
    + `export type ServerTemplate = {\n`
    + `  id: ${JSON.stringify([...TEMPLATE_IDS])}[number];\n`
    + `  category: ${JSON.stringify([...CATEGORY_IDS])}[number];\n`
    + `  renderer: 'memory' | 'choice' | 'sudoku' | 'reflex';\n`
    + `  displayField: string;\n`
    + `  secretFields: string[];\n`
    + `  scoring: {\n`
    + `    match: 'optionIndex' | 'sequence' | 'grid' | 'action';\n`
    + `    timeBasis: 'question' | 'game' | 'reflex';\n`
    + `    streak: boolean;\n`
    + `    style: 'standard' | 'sudoku' | 'reflex';\n`
    + `  };\n`
    + `};\n\n`
    + `export const TEMPLATE_IDS = ${JSON.stringify([...TEMPLATE_IDS])} as const;\n`
    + `export const CATEGORY_IDS = ${JSON.stringify([...CATEGORY_IDS])} as const;\n\n`
    + `export const TEMPLATE_SERVER_MANIFEST: ServerTemplate[] = ${JSON.stringify(rows, null, 2)};\n\n`
    + `export function templateScoring(id: string): ServerTemplate['scoring'] {\n`
    + `  const template = TEMPLATE_SERVER_MANIFEST.find((item) => item.id === id);\n`
    + `  if (!template) throw new Error(\`Template inconnu: \${id}\`);\n`
    + `  return template.scoring;\n`
    + `}\n`;

  await writeFile(TARGET, source, 'utf8');
  return rows.length;
}

const invoked = process.argv[1]
  ? resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
  : false;
if (invoked) {
  void syncTemplateManifest().then((count) => {
    console.log(`Manifeste serveur synchronisé : ${count} moteurs.`);
  });
}

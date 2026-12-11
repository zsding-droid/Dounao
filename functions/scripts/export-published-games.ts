/**
 * Exporte les jeux approuvés de Firestore vers data/published-games.json.
 * À exécuter après chaque publication humaine, avant le build du site statique.
 * Nécessite GOOGLE_APPLICATION_CREDENTIALS ou l'ADC du projet Firebase.
 */
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

if (process.argv.includes('--help')) {
  console.log('Usage: npm run export:published (depuis la racine de Dounao).');
  process.exit(0);
}

function iso(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  if (value && typeof value === 'object') {
    const candidate = value as { toDate?: () => Date };
    if (typeof candidate.toDate === 'function') return candidate.toDate().toISOString();
  }
  return new Date().toISOString();
}

async function main(): Promise<void> {
  initializeApp({ credential: applicationDefault() });

  const snapshot = await getFirestore()
    .collection('gameDefinitions')
    .where('status', '==', 'published')
    .get();

  const records = snapshot.docs.map((document) => {
    const data = document.data();
    return {
      slug: typeof data.slug === 'string' ? data.slug : document.id,
      title: typeof data.title === 'string' ? data.title : '',
      content: data.content || null,
      aiGenerated: data.aiGenerated === true,
      aiModel: typeof data.aiModel === 'string' ? data.aiModel : null,
      publishedAt: iso(data.publishedAt),
    };
  });

  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  const target = resolve(root, 'data', 'published-games.json');
  writeFileSync(target, `${JSON.stringify(records, null, 2)}\n`, 'utf8');
  console.log(`Export : ${records.length} jeux publiés vers ${target}.`);
}

void main();

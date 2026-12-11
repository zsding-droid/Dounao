import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateGameDefinition, type GameDefinition } from '../src/modules/game/schema';
import { seedGames } from '../src/modules/game/seeds';

const root = process.cwd();
const template = readFileSync(resolve(root, 'server-views/game.html'), 'utf8');
const dist = resolve(root, 'dist');
const today = new Date().toISOString().slice(0, 10);
const domain = 'https://dounao.renso.io';

const DIFFICULTY: Record<string, string> = {
  easy: 'Facile',
  medium: 'Moyen',
  hard: 'Difficile',
};

type PublishedRecord = {
  content: unknown;
  aiGenerated?: boolean;
  aiModel?: string | null;
  publishedAt?: string;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function loadPublished(): Array<GameDefinition & { aiGenerated?: boolean; aiModel?: string | null; publishedAt?: string }> {
  const path = resolve(root, 'data/published-games.json');
  if (!existsSync(path)) return [];
  const records = JSON.parse(readFileSync(path, 'utf8')) as PublishedRecord[];
  return records.flatMap((record) => {
    const parsed = validateGameDefinition(record.content);
    return parsed.success
      ? [{ ...parsed.data, aiGenerated: record.aiGenerated, aiModel: record.aiModel, publishedAt: record.publishedAt }]
      : [];
  });
}

function renderGame(game: GameDefinition & { aiGenerated?: boolean; aiModel?: string | null }): string {
  const description = game.meta.description || game.meta.rules;
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Game',
    name: game.meta.title,
    description,
    url: `${domain}/jeu/${game.slug}`,
    genre: game.meta.category,
    playMode: 'SinglePlayer',
    applicationCategory: 'GameApplication',
    operatingSystem: 'Web',
    inLanguage: game.meta.language,
    ...(game.aiGenerated ? { isAccessibleForFree: true } : {}),
  }).replace(/</g, '\\u003c');

  const aiNotice = game.aiGenerated
    ? `<p class="ai-notice">${escapeHtml(`Contenu généré par IA — ${game.aiModel || 'modèle inconnu'} (art. 50 AI Act)`)}</p>`
    : '';

  const values: Record<string, string> = {
    TITLE: escapeHtml(game.meta.title),
    DESCRIPTION: escapeHtml(description),
    RULES: escapeHtml(game.meta.rules),
    SLUG: game.slug,
    CATEGORY: escapeHtml(game.meta.category),
    DURATION: String(game.meta.durationSec),
    DIFFICULTY: DIFFICULTY[game.meta.difficulty] || game.meta.difficulty,
    ROUND_COUNT: `${game.rounds.length} ${game.rounds.length > 1 ? 'manches' : 'manche'}`,
    LANGUAGE: game.meta.language.toUpperCase(),
    JSONLD: jsonLd,
    AI_NOTICE: aiNotice,
  };

  let html = template;
  for (const [key, value] of Object.entries(values)) {
    html = html.replaceAll(`{{${key}}}`, value);
  }

  const leftovers = html.match(/\{\{[A-Z_]+\}\}/g);
  if (leftovers) throw new Error(`Placeholders non remplacés: ${leftovers.join(', ')}`);
  return html;
}

const bySlug = new Map<string, GameDefinition & { aiGenerated?: boolean; aiModel?: string | null; publishedAt?: string }>();
for (const game of [...seedGames, ...loadPublished()]) bySlug.set(game.slug, game);
const games = [...bySlug.values()];

for (const game of games) {
  const outputDir = resolve(dist, 'jeu', game.slug);
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(resolve(outputDir, 'index.html'), renderGame(game), 'utf8');
}

const urls = [
  { loc: `${domain}/`, priority: '1.0', lastmod: today },
  ...games.map((game) => ({
    loc: `${domain}/jeu/${game.slug}`,
    priority: '0.8',
    lastmod: game.publishedAt?.slice(0, 10) || today,
  })),
];

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((item) => `  <url>\n    <loc>${item.loc}</loc>\n    <lastmod>${item.lastmod}</lastmod>\n    <priority>${item.priority}</priority>\n  </url>`).join('\n')}
</urlset>
`;

writeFileSync(resolve(dist, 'sitemap.xml'), sitemap, 'utf8');

console.log(`Prérendu : ${games.length} pages /jeu/* + sitemap.xml (${urls.length} URLs).`);

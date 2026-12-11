import type { TemplateId } from '../game/base';
import { getTemplateDescriptor } from '../game/manifest';
import { parseGameDefinition } from '../game/service';
import { seedForTemplate } from '../game/seeds';
import { getFirebaseApp, isFirebaseConfigured } from '../../services/firebase';
import { playtest } from './playtestBot';
import type { GenerateInput, GenerateResult } from './types';

const QUOTA_KEY = 'dounao.generationQuota.v1';
const DAILY_LIMIT = 5;
const MAX_ATTEMPTS = 2;

type Quota = { day: string; count: number };
type BackendResult = { definition: unknown; model: string };

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function generationQuota(): { used: number; limit: number; remaining: number } {
  let count = 0;
  try {
    const raw = window.localStorage.getItem(QUOTA_KEY);
    const stored = raw ? JSON.parse(raw) as Quota : null;
    if (stored?.day === today()) count = stored.count;
  } catch {
    count = 0;
  }
  return { used: count, limit: DAILY_LIMIT, remaining: Math.max(0, DAILY_LIMIT - count) };
}

function consumeLocalQuota(): void {
  const current = generationQuota();
  if (current.remaining <= 0) throw new Error('Quota de génération local épuisé pour aujourd’hui.');
  window.localStorage.setItem(QUOTA_KEY, JSON.stringify({ day: today(), count: current.used + 1 }));
}

function uniqueSlug(templateId: TemplateId): string {
  return `mini-${templateId.toLowerCase()}-${Date.now().toString(36)}`;
}

function buildPrompt(input: GenerateInput, example: unknown, correction?: string): string {
  const descriptor = getTemplateDescriptor(input.templateId);
  return [
    `Crée un mini-jeu de type ${input.templateId} (${descriptor.label}) en français.`,
    `Demande du créateur : ${input.request}`,
    '',
    'Contraintes impératives :',
    '- Réponds uniquement avec un objet JSON valide.',
    '- Reproduis exactement la structure de l’exemple : champs, config, scoring et manches.',
    '- schemaVersion = 1, templateId et category doivent correspondre au type demandé.',
    '- durationSec <= 60 et les temps par manche doivent tenir dans cette durée.',
    '- Une seule bonne réponse par manche, options distinctes, explications courtes.',
    '- Contenu original, sans personnage copyrighté ni texte placeholder.',
    '- Le champ rules doit contenir au moins 10 caractères.',
    '',
    correction ? `Correction obligatoire : ${correction}` : '',
    '',
    'Exemple de définition valide :',
    JSON.stringify(example),
  ].filter(Boolean).join('\n');
}

function localGenerate(input: GenerateInput): BackendResult {
  const seed = seedForTemplate(input.templateId);
  const definition = structuredClone(seed) as typeof seed;
  const requested = input.request.trim();
  definition.slug = uniqueSlug(input.templateId);
  if (requested.length >= 3) definition.meta.title = requested.slice(0, 80);
  definition.meta.rules = `${definition.meta.rules} ${requested}`.slice(0, 500);
  definition.meta.description = `Généré localement depuis le template ${input.templateId}.`;
  return { definition, model: 'demo-local' };
}

async function callBackend(input: GenerateInput, prompt: string): Promise<BackendResult> {
  const example = seedForTemplate(input.templateId);
  if (!isFirebaseConfigured) return localGenerate(input);

  const app = await getFirebaseApp();
  if (!app) return localGenerate(input);
  const { getFunctions, httpsCallable } = await import('firebase/functions');
  const callable = httpsCallable<
    { prompt: string; example: unknown; templateId: string },
    BackendResult
  >(getFunctions(app, 'europe-west1'), 'generateGame');
  const response = await callable({ prompt, example, templateId: input.templateId });
  return response.data;
}

/** Génère, valide et joue automatiquement la définition avant de la rendre au formulaire. */
export async function generateGame(input: GenerateInput): Promise<GenerateResult> {
  let correction: string | undefined;
  let lastError = 'Génération impossible.';

  if (!isFirebaseConfigured) consumeLocalQuota();

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      const example = seedForTemplate(input.templateId);
      const produced = await callBackend(input, buildPrompt(input, example, correction));
      const definition = parseGameDefinition(produced.definition);
      definition.slug = uniqueSlug(input.templateId);

      const report = playtest(definition);
      if (!report.ok) throw new Error(`Playtest échoué : ${report.issues.join(' ; ')}`);

      return {
        definition,
        model: produced.model,
        backend: isFirebaseConfigured ? 'firebase' : 'demo-local',
        playtest: report,
        attempts: attempt,
      };
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      correction = `La définition précédente était invalide (${lastError}). Corrige-la et renvoie un JSON complet.`;
    }
  }

  throw new Error(lastError);
}

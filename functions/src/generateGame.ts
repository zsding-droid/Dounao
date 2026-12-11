import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions/v2';
import { AgnesProvider } from './providers/agnesProvider';
import { miniGameResponseSchema, TEMPLATE_IDS } from './gameSchema';
import { Hy4Provider } from './providers/hy4Provider';
import type { AiProvider } from './providers/types';

const DAILY_LIMIT = Math.max(1, Number(process.env.GENERATION_DAILY_LIMIT || 5));

type GenerateData = {
  prompt?: unknown;
  example?: unknown;
  templateId?: unknown;
};

function selectProvider(): AiProvider {
  return process.env.AI_PROVIDER === 'agnes' ? new AgnesProvider() : new Hy4Provider();
}

async function changeQuota(uid: string, delta: number): Promise<boolean> {
  const day = new Date().toISOString().slice(0, 10);
  const reference = getFirestore().collection('generationQuotas').doc(`${uid}_${day}`);
  return getFirestore().runTransaction(async (transaction) => {
    const snapshot = await transaction.get(reference);
    const current = snapshot.exists ? Number(snapshot.get('count') || 0) : 0;
    if (delta > 0 && current >= DAILY_LIMIT) return false;
    const next = current + delta;
    if (next < 0) return false;
    transaction.set(reference, {
      uid,
      day,
      count: next,
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    return true;
  });
}

async function consumeQuota(uid: string): Promise<void> {
  const allowed = await changeQuota(uid, 1);
  if (!allowed) throw new HttpsError('resource-exhausted', 'Quota de génération épuisé pour aujourd’hui.');
}

async function refundQuota(uid: string): Promise<void> {
  try {
    await changeQuota(uid, -1);
  } catch (error) {
    logger.warn('Remboursement du quota impossible', error);
  }
}

export const generateGame = onCall(
  { region: 'europe-west1', secrets: ['TOKENHUB_API_KEY'], timeoutSeconds: 120 },
  async (request) => {
    const uid = request.auth?.uid;
    if (!uid) throw new HttpsError('unauthenticated', 'Connexion requise pour générer un jeu.');

    const data = (request.data || {}) as GenerateData;
    if (typeof data.prompt !== 'string' || data.prompt.length < 3 || data.prompt.length > 4000) {
      throw new HttpsError('invalid-argument', 'La demande doit contenir entre 3 et 4000 caractères.');
    }
    if (typeof data.templateId !== 'string' || !TEMPLATE_IDS.includes(data.templateId as typeof TEMPLATE_IDS[number])) {
      throw new HttpsError('invalid-argument', 'Template inconnu.');
    }

    await consumeQuota(uid);
    const provider = selectProvider();
    try {
      const text = await provider.generateText({
        prompt: data.prompt,
        schema: miniGameResponseSchema,
        example: data.example ?? null,
        maxTokens: 4000,
      });
      const trimmed = text.trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
      let parsed: unknown;
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        throw new HttpsError('internal', 'Le fournisseur IA n’a pas renvoyé de JSON valide.');
      }
      if (typeof parsed !== 'object' || parsed === null) {
        throw new HttpsError('internal', 'Définition de jeu invalide.');
      }
      logger.info('Génération réussie', { uid, provider: provider.id, templateId: data.templateId });
      return { definition: parsed, model: provider.id };
    } catch (error) {
      await refundQuota(uid);
      if (error instanceof HttpsError) throw error;
      logger.error('Échec de génération', error);
      throw new HttpsError('internal', error instanceof Error ? error.message : 'Génération impossible.');
    }
  },
);

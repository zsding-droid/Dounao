import type { AiProvider, GenerationRequest } from './types';
import { SYSTEM_PROMPT } from './types';

const ENDPOINT = process.env.TOKENHUB_BASE_URL
  || 'https://tokenhub.tencentmaas.com/v1/chat/completions';
const MODEL = 'hy4-flash';

type ChatResponse = {
  choices?: Array<{ message?: { content?: unknown } }>;
  error?: { message?: string };
};

export class Hy4Provider implements AiProvider {
  readonly id = MODEL;

  async generateText(request: GenerationRequest): Promise<string> {
    const key = process.env.TOKENHUB_API_KEY;
    if (!key) throw new Error('TOKENHUB_API_KEY non configurée dans Secret Manager.');

    const body = {
      model: MODEL,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: [
            'Schéma JSON attendu :',
            JSON.stringify(request.schema),
            '',
            'Exemple de définition valide :',
            JSON.stringify(request.example),
            '',
            'Demande du créateur :',
            request.prompt,
          ].join('\n'),
        },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'mini_game', schema: request.schema },
      },
      temperature: 0.4,
      max_tokens: request.maxTokens,
    };

    let lastError = 'Erreur inconnue Hy4';
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const response = await fetch(ENDPOINT, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${key}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(45_000),
        });
        const payload = await response.json() as ChatResponse;
        const content = payload.choices?.[0]?.message?.content;
        if (!response.ok || content == null) {
          lastError = payload.error?.message || `HTTP ${response.status}`;
        } else if (typeof content === 'string') {
          return content;
        } else {
          return JSON.stringify(content);
        }
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
      }
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1) ** 2));
    }
    throw new Error(`Génération Hy4 impossible : ${lastError}`);
  }
}

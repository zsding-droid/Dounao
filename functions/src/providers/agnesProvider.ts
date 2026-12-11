import type { AiProvider } from './types';
import { SYSTEM_PROMPT } from './types';

const ENDPOINT = 'https://apihub.agnes-ai.com/v1/chat/completions';
const MODEL = 'agnes-2.0-flash';

/** Fournisseur de secours : aucune clé ni appel tant que AGNES_API_KEY n'est pas fournie. */
export class AgnesProvider implements AiProvider {
  readonly id = MODEL;

  async generateText(request: import('./types').GenerationRequest): Promise<string> {
    const key = process.env.AGNES_API_KEY;
    if (!key) throw new Error('AGNES_API_KEY non configurée : fournisseur de secours inactif.');

    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: request.prompt },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'mini_game', schema: request.schema },
        },
        temperature: 0.4,
        max_tokens: request.maxTokens,
      }),
      signal: AbortSignal.timeout(45_000),
    });
    if (!response.ok) throw new Error(`Agnes HTTP ${response.status}`);
    const payload = await response.json() as { choices?: Array<{ message?: { content?: unknown } }> };
    const content = payload.choices?.[0]?.message?.content;
    if (content == null) throw new Error('Réponse Agnes vide.');
    return typeof content === 'string' ? content : JSON.stringify(content);
  }
}

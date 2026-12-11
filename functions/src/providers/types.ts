export type GenerationRequest = {
  prompt: string;
  schema: Record<string, unknown>;
  example: unknown;
  maxTokens: number;
};

export interface AiProvider {
  readonly id: string;
  generateText(request: GenerationRequest): Promise<string>;
}

export const SYSTEM_PROMPT = [
  'Tu es un générateur de mini-jeux cérébraux pour une application PWA.',
  'Réponds UNIQUEMENT avec un objet JSON valide, sans markdown ni commentaire.',
  'Le jeu doit être jouable en moins de 60 secondes, avec une seule bonne réponse par manche.',
  'Respecte exactement la forme de l’exemple fourni et le schéma imposé.',
  'Ne génère jamais de code JavaScript, uniquement des données JSON.',
].join(' ');

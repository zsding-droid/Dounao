/**
 * Source de vérité des moteurs de mini-jeux.
 * Toute nouvelle mécanique doit être déclarée ici ; les listes, la redaction,
 * le rendu, le playtest et le score en sont dérivés.
 */

export const TEMPLATE_IDS = ['MEMORY', 'LOGIC', 'MATH', 'SUDOKU', 'REFLEX', 'KNOWLEDGE'] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export const CATEGORY_IDS = ['memory', 'logic', 'math', 'sudoku', 'reflex', 'knowledge'] as const;
export type Category = (typeof CATEGORY_IDS)[number];

export type RendererKey = 'memory' | 'choice' | 'sudoku' | 'reflex';

export type ScoringPolicy = {
  match: 'optionIndex' | 'sequence' | 'grid' | 'action';
  timeBasis: 'question' | 'game' | 'reflex';
  streak: boolean;
  style: 'standard' | 'sudoku' | 'reflex';
};

export type PerfectContext = {
  round: Record<string, unknown>;
  config: Record<string, unknown>;
  run: number;
};

export type TemplateDescriptor = {
  id: TemplateId;
  category: Category;
  label: string;
  description: string;
  renderer: RendererKey;
  displayField: string;
  secretFields: readonly string[];
  scoring: ScoringPolicy;
  perfect: (context: PerfectContext) => { value: unknown; responseMs: number };
};

export const TEMPLATE_MANIFEST: readonly TemplateDescriptor[] = [
  {
    id: 'MEMORY',
    category: 'memory',
    label: 'Mémoire',
    description: 'Mémoriser et rejouer une séquence courte.',
    renderer: 'memory',
    displayField: 'question',
    secretFields: ['correct'],
    scoring: { match: 'sequence', timeBasis: 'game', streak: true, style: 'standard' },
    perfect: ({ round, run }) => ({ value: round.correct, responseMs: 400 + run * 40 }),
  },
  {
    id: 'LOGIC',
    category: 'logic',
    label: 'Logique',
    description: 'Résoudre des raisonnements courts à choix multiples.',
    renderer: 'choice',
    displayField: 'question',
    secretFields: ['correctOptionIndex'],
    scoring: { match: 'optionIndex', timeBasis: 'question', streak: true, style: 'standard' },
    perfect: ({ round, run }) => ({ value: round.correctOptionIndex, responseMs: 600 + run * 60 }),
  },
  {
    id: 'MATH',
    category: 'math',
    label: 'Mathématiques',
    description: 'Calcul mental rapide à choix multiples.',
    renderer: 'choice',
    displayField: 'expression',
    secretFields: ['answer', 'correctOptionIndex'],
    scoring: { match: 'optionIndex', timeBasis: 'question', streak: true, style: 'standard' },
    perfect: ({ round, run }) => ({ value: round.correctOptionIndex, responseMs: 600 + run * 60 }),
  },
  {
    id: 'SUDOKU',
    category: 'sudoku',
    label: 'Sudoku',
    description: 'Compléter une grille 4×4 ou 9×9 dans le temps imparti.',
    renderer: 'sudoku',
    displayField: 'question',
    secretFields: ['solution'],
    scoring: { match: 'grid', timeBasis: 'game', streak: false, style: 'sudoku' },
    perfect: ({ round, config, run }) => {
      const size = Number(config.size);
      const solution = round.solution as number[][];
      return {
        value: solution.slice(0, size).map((row) => row.slice(0, size)),
        responseMs: 800 + run * 80,
      };
    },
  },
  {
    id: 'REFLEX',
    category: 'reflex',
    label: 'Réflexe',
    description: 'Réagir au bon stimulus avant la limite de temps.',
    renderer: 'reflex',
    displayField: 'question',
    secretFields: ['correctAction'],
    scoring: { match: 'action', timeBasis: 'reflex', streak: false, style: 'reflex' },
    perfect: ({ round, config, run }) => ({
      value: round.correctAction,
      responseMs: Math.round(Math.min(Number(config.maxResponseMs) * 0.5, 1200)),
    }),
  },
  {
    id: 'KNOWLEDGE',
    category: 'knowledge',
    label: 'Culture générale',
    description: 'Questions de culture générale à choix multiples.',
    renderer: 'choice',
    displayField: 'question',
    secretFields: ['correctOptionIndex'],
    scoring: { match: 'optionIndex', timeBasis: 'question', streak: true, style: 'standard' },
    perfect: ({ round, run }) => ({ value: round.correctOptionIndex, responseMs: 600 + run * 60 }),
  },
];

export const TEMPLATE_CATEGORY = Object.fromEntries(
  TEMPLATE_MANIFEST.map((template) => [template.id, template.category]),
) as Record<TemplateId, Category>;

export function getTemplateDescriptor(id: string): TemplateDescriptor {
  const descriptor = TEMPLATE_MANIFEST.find((item) => item.id === id);
  if (!descriptor) throw new Error(`Template inconnu: ${id}`);
  return descriptor;
}

/** Le playtest connaît la solution sans la dupliquer dans un switch. */
export function perfectAnswer(
  id: string,
  context: PerfectContext,
): { value: unknown; responseMs: number } {
  return getTemplateDescriptor(id).perfect(context);
}

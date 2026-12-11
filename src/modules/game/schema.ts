import { z, type ZodTypeAny } from 'zod';
import { templateRegistry } from './templateRegistry';
import type { memoryDefinitionSchema } from './templates/memory';
import type { logicDefinitionSchema } from './templates/logic';
import type { mathDefinitionSchema } from './templates/math';
import type { sudokuDefinitionSchema } from './templates/sudoku';
import type { reflexDefinitionSchema } from './templates/reflex';
import type { knowledgeDefinitionSchema } from './templates/knowledge';

const schemas = templateRegistry.map((template) => template.definitionSchema);
export const gameDefinitionSchema = z.union(
  schemas as [ZodTypeAny, ZodTypeAny, ...ZodTypeAny[]],
);

export type GameDefinition = z.infer<typeof memoryDefinitionSchema>
  | z.infer<typeof logicDefinitionSchema>
  | z.infer<typeof mathDefinitionSchema>
  | z.infer<typeof sudokuDefinitionSchema>
  | z.infer<typeof reflexDefinitionSchema>
  | z.infer<typeof knowledgeDefinitionSchema>;

export function validateGameDefinition(input: unknown):
  | { success: true; data: GameDefinition }
  | { success: false; error: z.ZodError } {
  const result = gameDefinitionSchema.safeParse(input);
  if (result.success) return { success: true, data: result.data as GameDefinition };
  return { success: false, error: result.error };
}

export function parseGameDefinition(input: unknown): GameDefinition {
  return gameDefinitionSchema.parse(input) as GameDefinition;
}

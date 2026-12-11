import type { GameDefinition } from '../schema';
import { getTemplateDescriptor } from '../manifest';

/**
 * Les solutions restent côté hôte. Les champs à retirer sont déclarés dans le
 * manifeste du template : un nouveau moteur ne peut pas les oublier par accident.
 */
export function toPublicDefinition(game: GameDefinition): Record<string, unknown> {
  const descriptor = getTemplateDescriptor(game.templateId);
  const clone = JSON.parse(JSON.stringify(game)) as Record<string, any>;
  const rounds = Array.isArray(clone.rounds) ? clone.rounds : [];

  clone.rounds = rounds.map((round: Record<string, unknown>) => {
    const clean = { ...round };
    for (const field of descriptor.secretFields) delete clean[field];
    return clean;
  });

  return clone;
}

import type { TemplateId } from './base';
import { TEMPLATE_MANIFEST } from './manifest';
import type { TemplateModule } from './types';
import { memoryTemplate } from './templates/memory';
import { logicTemplate } from './templates/logic';
import { mathTemplate } from './templates/math';
import { sudokuTemplate } from './templates/sudoku';
import { reflexTemplate } from './templates/reflex';
import { knowledgeTemplate } from './templates/knowledge';

export const templateRegistry: TemplateModule[] = [
  memoryTemplate,
  logicTemplate,
  mathTemplate,
  sudokuTemplate,
  reflexTemplate,
  knowledgeTemplate,
];

// Un template déclaré dans le manifeste mais absent du registre est une erreur de build.
for (const descriptor of TEMPLATE_MANIFEST) {
  if (!templateRegistry.some((item) => item.id === descriptor.id)) {
    throw new Error(`Template ${descriptor.id} déclaré mais non implémenté.`);
  }
}

export function getTemplate(id: TemplateId): TemplateModule {
  const template = templateRegistry.find((item) => item.id === id);
  if (!template) throw new Error(`Template inconnu: ${id}`);
  return template;
}

export function listTemplates() {
  return templateRegistry.map(({ id, label, description }) => ({ id, label, description }));
}

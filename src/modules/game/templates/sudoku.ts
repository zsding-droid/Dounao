import { z } from 'zod';
import {
  baseRoundSchema,
  baseShape,
  TEMPLATE_CATEGORY,
  type GameAnswer,
  type ScoreResult,
} from '../base';
import { getTemplateDescriptor } from '../manifest';
import { scoreDefinition } from '../../../../functions/src/scoringCore';

const descriptor = getTemplateDescriptor('SUDOKU');

const configSchema = z.object({
  size: z.union([z.literal(4), z.literal(9)]),
  givenCount: z.number().int().min(4).max(60),
}).strict();

const roundSchema = baseRoundSchema.extend({
  grid: z.array(z.array(z.number().int().min(0).max(9)).max(9)).max(9),
  solution: z.array(z.array(z.number().int().min(1).max(9)).max(9)).max(9),
}).strict();

function isValidSudoku(grid: number[][], size: 4 | 9, complete: boolean): boolean {
  if (grid.length !== size || grid.some((row) => row.length !== size)) return false;
  const boxSize = Math.sqrt(size);
  const expected = Array.from({ length: size }, (_, i) => i + 1);

  const groupValid = (values: number[]) => {
    const nonZero = values.filter((value) => value !== 0);
    if (new Set(nonZero).size !== nonZero.length) return false;
    if (complete) {
      if (nonZero.length !== size) return false;
      return [...nonZero].sort((a, b) => a - b).join(',') === expected.join(',');
    }
    return true;
  };

  for (let i = 0; i < size; i += 1) {
    if (!groupValid(grid[i])) return false;
    if (!groupValid(grid.map((row) => row[i]))) return false;
  }

  for (let row = 0; row < size; row += boxSize) {
    for (let col = 0; col < size; col += boxSize) {
      const box: number[] = [];
      for (let r = 0; r < boxSize; r += 1) {
        for (let c = 0; c < boxSize; c += 1) box.push(grid[row + r][col + c]);
      }
      if (!groupValid(box)) return false;
    }
  }

  return true;
}

export const sudokuDefinitionSchema = z.object({
  ...baseShape,
  templateId: z.literal('SUDOKU'),
  config: configSchema,
  rounds: z.array(roundSchema).min(1).max(10),
}).superRefine((game, ctx) => {
  if (game.meta.category !== TEMPLATE_CATEGORY.SUDOKU) {
    ctx.addIssue({ code: 'custom', path: ['meta', 'category'], message: 'La catégorie doit être sudoku.' });
  }
  const size = game.config.size;

  for (const [index, round] of game.rounds.entries()) {
    if (round.grid.length !== size || round.grid.some((row) => row.length !== size)
      || round.solution.length !== size || round.solution.some((row) => row.length !== size)) {
      ctx.addIssue({ code: 'custom', path: ['rounds', index], message: `Grille et solution doivent être ${size}×${size}.` });
      continue;
    }
    const grid = round.grid;
    const solution = round.solution;
    if (!isValidSudoku(solution, size, true)) {
      ctx.addIssue({ code: 'custom', path: ['rounds', index, 'solution'], message: 'Solution invalide.' });
    }
    if (!isValidSudoku(grid, size, false)) {
      ctx.addIssue({ code: 'custom', path: ['rounds', index, 'grid'], message: 'Grille invalide.' });
    }
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (grid[r][c] !== 0 && grid[r][c] !== solution[r][c]) {
          ctx.addIssue({ code: 'custom', path: ['rounds', index, 'grid'], message: 'Indice incompatible avec la solution.' });
        }
      }
    }
    const givens = grid.flat().filter((value) => value !== 0).length;
    if (givens > game.config.givenCount) {
      ctx.addIssue({ code: 'custom', path: ['rounds', index, 'grid'], message: 'Trop d’indices renseignés.' });
    }
  }
});

export function scoreSudoku(game: any, answers: GameAnswer[]): ScoreResult {
  return scoreDefinition(sudokuDefinitionSchema.parse(game), answers, descriptor.scoring);
}

export const sudokuTemplate = {
  ...descriptor,
  definitionSchema: sudokuDefinitionSchema,
  score: scoreSudoku,
};

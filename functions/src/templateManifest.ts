// Fichier généré par npm run sync:templates — ne pas modifier à la main.
export type ServerTemplate = {
  id: ["MEMORY","LOGIC","MATH","SUDOKU","REFLEX","KNOWLEDGE"][number];
  category: ["memory","logic","math","sudoku","reflex","knowledge"][number];
  renderer: 'memory' | 'choice' | 'sudoku' | 'reflex';
  displayField: string;
  secretFields: string[];
  scoring: {
    match: 'optionIndex' | 'sequence' | 'grid' | 'action';
    timeBasis: 'question' | 'game' | 'reflex';
    streak: boolean;
    style: 'standard' | 'sudoku' | 'reflex';
  };
};

export const TEMPLATE_IDS = ["MEMORY","LOGIC","MATH","SUDOKU","REFLEX","KNOWLEDGE"] as const;
export const CATEGORY_IDS = ["memory","logic","math","sudoku","reflex","knowledge"] as const;

export const TEMPLATE_SERVER_MANIFEST: ServerTemplate[] = [
  {
    "id": "MEMORY",
    "category": "memory",
    "renderer": "memory",
    "displayField": "question",
    "secretFields": [
      "correct"
    ],
    "scoring": {
      "match": "sequence",
      "timeBasis": "game",
      "streak": true,
      "style": "standard"
    }
  },
  {
    "id": "LOGIC",
    "category": "logic",
    "renderer": "choice",
    "displayField": "question",
    "secretFields": [
      "correctOptionIndex"
    ],
    "scoring": {
      "match": "optionIndex",
      "timeBasis": "question",
      "streak": true,
      "style": "standard"
    }
  },
  {
    "id": "MATH",
    "category": "math",
    "renderer": "choice",
    "displayField": "expression",
    "secretFields": [
      "answer",
      "correctOptionIndex"
    ],
    "scoring": {
      "match": "optionIndex",
      "timeBasis": "question",
      "streak": true,
      "style": "standard"
    }
  },
  {
    "id": "SUDOKU",
    "category": "sudoku",
    "renderer": "sudoku",
    "displayField": "question",
    "secretFields": [
      "solution"
    ],
    "scoring": {
      "match": "grid",
      "timeBasis": "game",
      "streak": false,
      "style": "sudoku"
    }
  },
  {
    "id": "REFLEX",
    "category": "reflex",
    "renderer": "reflex",
    "displayField": "question",
    "secretFields": [
      "correctAction"
    ],
    "scoring": {
      "match": "action",
      "timeBasis": "reflex",
      "streak": false,
      "style": "reflex"
    }
  },
  {
    "id": "KNOWLEDGE",
    "category": "knowledge",
    "renderer": "choice",
    "displayField": "question",
    "secretFields": [
      "correctOptionIndex"
    ],
    "scoring": {
      "match": "optionIndex",
      "timeBasis": "question",
      "streak": true,
      "style": "standard"
    }
  }
];

export function templateScoring(id: string): ServerTemplate['scoring'] {
  const template = TEMPLATE_SERVER_MANIFEST.find((item) => item.id === id);
  if (!template) throw new Error(`Template inconnu: ${id}`);
  return template.scoring;
}

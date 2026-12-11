// Fichier généré par npm run sync:seeds — ne pas modifier à la main.
export const seedDefinitions: Record<string, unknown> = {
  "sequence-eclair": {
    "schemaVersion": 1,
    "slug": "sequence-eclair",
    "templateId": "MEMORY",
    "meta": {
      "title": "Séquence éclair",
      "description": "Un classique de mémoire visuelle en moins de 30 secondes.",
      "rules": "Mémorise la séquence affichée, puis rejoue-la dans le même ordre en touchant les symboles.",
      "durationSec": 30,
      "difficulty": "easy",
      "category": "memory",
      "language": "fr"
    },
    "config": {
      "sequenceLength": 4,
      "gridSize": 4,
      "showMs": 800
    },
    "rounds": [
      {
        "id": "m1",
        "prompt": "Mémorise puis rejoue.",
        "sequence": [
          "A",
          "B",
          "C",
          "D"
        ],
        "choices": [
          "A",
          "B",
          "C",
          "D",
          "E",
          "F"
        ],
        "correct": [
          "A",
          "B",
          "C",
          "D"
        ]
      },
      {
        "id": "m2",
        "prompt": "Mémorise puis rejoue.",
        "sequence": [
          "F",
          "E",
          "A",
          "C"
        ],
        "choices": [
          "A",
          "B",
          "C",
          "D",
          "E",
          "F"
        ],
        "correct": [
          "F",
          "E",
          "A",
          "C"
        ]
      },
      {
        "id": "m3",
        "prompt": "Mémorise puis rejoue.",
        "sequence": [
          "B",
          "D",
          "F",
          "A"
        ],
        "choices": [
          "A",
          "B",
          "C",
          "D",
          "E",
          "F"
        ],
        "correct": [
          "B",
          "D",
          "F",
          "A"
        ]
      },
      {
        "id": "m4",
        "prompt": "Mémorise puis rejoue.",
        "sequence": [
          "C",
          "A",
          "E",
          "B"
        ],
        "choices": [
          "A",
          "B",
          "C",
          "D",
          "E",
          "F"
        ],
        "correct": [
          "C",
          "A",
          "E",
          "B"
        ]
      }
    ],
    "scoring": {
      "correctPoints": 20,
      "streakBonus": 5,
      "timeBonusPerSec": 1
    },
    "assets": []
  },
  "logique-rapide": {
    "schemaVersion": 1,
    "slug": "logique-rapide",
    "templateId": "LOGIC",
    "meta": {
      "title": "Logique rapide",
      "description": "Quatre raisonnements pour réveiller le cerveau.",
      "rules": "Choisis la bonne réponse pour chaque raisonnement. Une seule réponse est correcte par question.",
      "durationSec": 45,
      "difficulty": "medium",
      "category": "logic",
      "language": "fr"
    },
    "config": {
      "timePerQuestionSec": 8,
      "optionCount": 4
    },
    "rounds": [
      {
        "id": "l1",
        "prompt": "Quelle est la suite ?",
        "question": "2, 4, 8, 16, ?",
        "options": [
          "24",
          "30",
          "32",
          "36"
        ],
        "correctOptionIndex": 2,
        "explanation": "Chaque terme est multiplié par 2 : 16 × 2 = 32."
      },
      {
        "id": "l2",
        "prompt": "Quelle est la suite ?",
        "question": "3, 6, 5, 10, 9, ?",
        "options": [
          "8",
          "14",
          "16",
          "18"
        ],
        "correctOptionIndex": 3,
        "explanation": "Le motif alterne ×2 puis −1 : 9 × 2 = 18."
      },
      {
        "id": "l3",
        "prompt": "Raisonnement",
        "question": "Si tous les chats sont des animaux, alors…",
        "options": [
          "tous les animaux sont des chats",
          "un chat est un animal",
          "aucun animal n’est un chat",
          "les animaux ne sont rien"
        ],
        "correctOptionIndex": 1,
        "explanation": "L’inclusion va des chats vers les animaux, pas l’inverse."
      },
      {
        "id": "l4",
        "prompt": "Raisonnement",
        "question": "Quel mot est different ?",
        "options": [
          "cube",
          "sphere",
          "carre",
          "triangle"
        ],
        "correctOptionIndex": 1,
        "explanation": "Les autres sont des figures à arêtes ou à côtés ; « sphere » est écrit sans accent ici."
      }
    ],
    "scoring": {
      "correctPoints": 25,
      "streakBonus": 8,
      "timeBonusPerSec": 0.8
    },
    "assets": []
  },
  "calcul-express": {
    "schemaVersion": 1,
    "slug": "calcul-express",
    "templateId": "MATH",
    "meta": {
      "title": "Calcul express",
      "description": "Du calcul mental chronométré.",
      "rules": "Calcule mentalement et choisis la bonne réponse le plus vite possible.",
      "durationSec": 40,
      "difficulty": "medium",
      "category": "math",
      "language": "fr"
    },
    "config": {
      "operations": [
        "+",
        "-",
        "×"
      ],
      "timePerQuestionSec": 8,
      "optionCount": 4
    },
    "rounds": [
      {
        "id": "a1",
        "prompt": "Combien ?",
        "expression": "7 × 8",
        "answer": 56,
        "options": [
          48,
          54,
          56,
          64
        ],
        "correctOptionIndex": 2
      },
      {
        "id": "a2",
        "prompt": "Combien ?",
        "expression": "45 + 37",
        "answer": 82,
        "options": [
          72,
          82,
          84,
          92
        ],
        "correctOptionIndex": 1
      },
      {
        "id": "a3",
        "prompt": "Combien ?",
        "expression": "100 - 68",
        "answer": 32,
        "options": [
          22,
          28,
          32,
          42
        ],
        "correctOptionIndex": 2
      },
      {
        "id": "a4",
        "prompt": "Combien ?",
        "expression": "9 × 6",
        "answer": 54,
        "options": [
          45,
          52,
          54,
          63
        ],
        "correctOptionIndex": 2
      }
    ],
    "scoring": {
      "correctPoints": 25,
      "streakBonus": 10,
      "timeBonusPerSec": 1
    },
    "assets": []
  },
  "sudoku-4x4": {
    "schemaVersion": 1,
    "slug": "sudoku-4x4",
    "templateId": "SUDOKU",
    "meta": {
      "title": "Sudoku 4×4",
      "description": "Une grille réduite pour un entraînement express.",
      "rules": "Complète la grille avec les chiffres de 1 à 4 sans répétition dans chaque ligne, colonne et bloc 2×2.",
      "durationSec": 50,
      "difficulty": "easy",
      "category": "sudoku",
      "language": "fr"
    },
    "config": {
      "size": 4,
      "givenCount": 8
    },
    "rounds": [
      {
        "id": "s1",
        "prompt": "Complète la grille.",
        "grid": [
          [
            1,
            0,
            0,
            4
          ],
          [
            0,
            4,
            1,
            0
          ],
          [
            0,
            1,
            4,
            0
          ],
          [
            4,
            0,
            0,
            1
          ]
        ],
        "solution": [
          [
            1,
            2,
            3,
            4
          ],
          [
            3,
            4,
            1,
            2
          ],
          [
            2,
            1,
            4,
            3
          ],
          [
            4,
            3,
            2,
            1
          ]
        ]
      }
    ],
    "scoring": {
      "correctPoints": 100,
      "streakBonus": 0,
      "timeBonusPerSec": 2
    },
    "assets": []
  },
  "reflex-couleur": {
    "schemaVersion": 1,
    "slug": "reflex-couleur",
    "templateId": "REFLEX",
    "meta": {
      "title": "Réflexe couleur",
      "description": "Six essais pour réagir au bon signal.",
      "rules": "Touche « tap » quand la couleur cible apparaît, sinon glisse vers la gauche.",
      "durationSec": 25,
      "difficulty": "easy",
      "category": "reflex",
      "language": "fr"
    },
    "config": {
      "trialCount": 6,
      "targetColor": "blue",
      "maxResponseMs": 1200
    },
    "rounds": [
      {
        "id": "r1",
        "prompt": "Couleur ?",
        "stimulus": "blue",
        "correctAction": "tap"
      },
      {
        "id": "r2",
        "prompt": "Couleur ?",
        "stimulus": "red",
        "correctAction": "swipe_left"
      },
      {
        "id": "r3",
        "prompt": "Couleur ?",
        "stimulus": "green",
        "correctAction": "swipe_left"
      },
      {
        "id": "r4",
        "prompt": "Couleur ?",
        "stimulus": "blue",
        "correctAction": "tap"
      },
      {
        "id": "r5",
        "prompt": "Couleur ?",
        "stimulus": "yellow",
        "correctAction": "swipe_left"
      },
      {
        "id": "r6",
        "prompt": "Couleur ?",
        "stimulus": "blue",
        "correctAction": "tap"
      }
    ],
    "scoring": {
      "correctPoints": 15,
      "streakBonus": 5,
      "timeBonusPerSec": 1.5
    },
    "assets": []
  },
  "culture-express": {
    "schemaVersion": 1,
    "slug": "culture-express",
    "templateId": "KNOWLEDGE",
    "meta": {
      "title": "Culture express",
      "description": "Cinq questions de culture générale.",
      "rules": "Choisis la bonne réponse pour chaque question. Une seule réponse est correcte.",
      "durationSec": 50,
      "difficulty": "medium",
      "category": "knowledge",
      "language": "fr"
    },
    "config": {
      "domain": "Culture générale",
      "timePerQuestionSec": 9,
      "optionCount": 4
    },
    "rounds": [
      {
        "id": "k1",
        "prompt": "Culture générale",
        "question": "Quelle planète est surnommée la planète rouge ?",
        "options": [
          "Vénus",
          "Mars",
          "Jupiter",
          "Saturne"
        ],
        "correctOptionIndex": 1,
        "explanation": "Mars doit sa couleur à l’oxyde de fer présent à sa surface."
      },
      {
        "id": "k2",
        "prompt": "Culture générale",
        "question": "Combien de côtés possède un hexagone ?",
        "options": [
          "4",
          "5",
          "6",
          "8"
        ],
        "correctOptionIndex": 2,
        "explanation": "Le préfixe « hexa » signifie six."
      },
      {
        "id": "k3",
        "prompt": "Culture générale",
        "question": "Qui a écrit « Les Misérables » ?",
        "options": [
          "Balzac",
          "Zola",
          "Hugo",
          "Flaubert"
        ],
        "correctOptionIndex": 2,
        "explanation": "Victor Hugo a publié Les Misérables en 1862."
      },
      {
        "id": "k4",
        "prompt": "Culture générale",
        "question": "Quel est le plus grand océan de la Terre ?",
        "options": [
          "Atlantique",
          "Indien",
          "Arctique",
          "Pacifique"
        ],
        "correctOptionIndex": 3,
        "explanation": "L’océan Pacifique couvre environ un tiers de la surface terrestre."
      },
      {
        "id": "k5",
        "prompt": "Culture générale",
        "question": "Dans quel pays se trouve la tour de Pise ?",
        "options": [
          "Espagne",
          "Italie",
          "Grèce",
          "Portugal"
        ],
        "correctOptionIndex": 1,
        "explanation": "La tour de Pise se trouve en Toscane, en Italie."
      }
    ],
    "scoring": {
      "correctPoints": 20,
      "streakBonus": 6,
      "timeBonusPerSec": 0.8
    },
    "assets": []
  }
};

export function findSeedDefinition(slug: string): unknown | null {
  return Object.prototype.hasOwnProperty.call(seedDefinitions, slug) ? seedDefinitions[slug] : null;
}

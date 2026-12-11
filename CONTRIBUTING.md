# Contribuer à Dounao

Merci de travailler sur Dounao. Ce document décrit le flux collaboratif minimal pour garder la base saine.

## Installation locale

Node.js 22 ou supérieur est requis, ainsi que npm 10+.

```bash
npm ci
npm ci --prefix functions
npm run dev
```

Copier `.env.example` vers `.env` si un backend Firebase réel est nécessaire. **Ne jamais committer de `.env` ni de clé d'API.**

## Branches

- `main` est la seule branche de référence. Règle d'équipe : aucun push direct.
- La protection native GitHub n'est pas active sur ce dépôt privé gratuit. Elle est donc appliquée en relecture ; si le dépôt passe en public ou en plan Pro, activer la protection avec PR obligatoire et check `build`.
- Créer une branche par sujet : `feature/<sujet>`, `fix/<sujet>`, `chore/<sujet>`.
- Garder les branches courtes et les PR petites (une préoccupation par PR).

## Commits

Utiliser un message impératif court, en français, qui explique le résultat :

```text
Ajouter le template chrono au manifeste
Corriger le départage des duels en cas d'égalité
Régénérer le catalogue de seeds
```

## Pull requests

1. Ouvrir la PR vers `main` dès que la branche existe, même en brouillon.
2. Remplir le modèle de PR, surtout la section « Moteurs et générateurs impactés ».
3. La CI doit être verte avant merge : typecheck, validations, build, audit de production.
4. Un squash merge est utilisé pour garder un historique linéaire ; les branches fusionnées sont supprimées automatiquement.

## Documentation

L'index est [`docs/README.md`](docs/README.md). Toute PR qui change le comportement, les commandes, les routes, les blockers ou l'architecture doit mettre à jour le document concerné dans la même PR :

- `docs/PRODUCT.md` pour le parcours ou le périmètre ;
- `docs/ARCHITECTURE.md` pour un moteur, le scoring, le runtime ou un fournisseur IA ;
- `docs/STATUS.md` pour une tâche terminée, une tâche restante ou un blocker levé ;
- `docs/GO-NO-GO.md` pour un critère de lancement ;
- `CHANGELOG.md` pour un jalon important.

La CI ne vérifie pas la fraîcheur de la documentation : c'est un point de relecture obligatoire.

## Ajouter ou modifier un moteur de mini-jeu

La source de vérité est `src/modules/game/manifest.ts`. Pour un nouveau template :

1. Déclarer son descripteur dans le manifeste (id, catégorie, libellé, rendu, champs secrets, politique de score, réponse parfaite).
2. Créer son module Zod + score dans `src/modules/game/templates/`.
3. L'ajouter au registre et à l'union de types de `src/modules/game/schema.ts`.
4. Fournir un seed dans `src/modules/game/seeds.ts`.
5. Lancer `npm run sync:seeds`, puis `npm run build`.

Les fichiers `functions/src/seedDefinitions.ts` et `functions/src/templateManifest.ts` sont **générés** : ne pas les éditer à la main. `prebuild` les régénère avant chaque build.

Le score doit rester implémenté une seule fois dans `functions/src/scoringCore.ts`. Côté client comme côté Cloud Functions, on délègue à cette fonction pour éviter toute dérive.

## Ajouter un fournisseur IA

Les fournisseurs sont isolés dans `functions/src/providers/`. Implémenter l'interface `types.ts`, puis sélectionner le fournisseur via `AI_PROVIDER`. Aucun appel direct à un SDK externe ne doit apparaître dans l'UI.

## Avant de pousser

```bash
npm run validate:games
npm run validate:scoring
npm run validate:duels
npm run validate:moderation
npm run build
```

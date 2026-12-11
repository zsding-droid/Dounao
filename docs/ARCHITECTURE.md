# Dounao — architecture technique

**Dernière mise à jour :** 11 décembre 2026

## Vue d'ensemble

```text
React PWA (Vite)
  ├─ Feed, profils, création, modération, duels
  ├─ Firebase Auth / Firestore (chargés à la demande)
  └─ Iframe sandboxée
        └─ Runtime de jeu + protocole postMessage

Cloud Functions (europe-west1)
  ├─ Génération IA → fournisseur Hy4 ou Agnes
  ├─ Modération et publication
  ├─ Recalcul des scores et classements
  └─ Duels 1v1
```

Le client ne calcule jamais le score officiel. Il envoie les réponses et un score indicatif ; le serveur recalcule à partir de la définition du jeu et refuse toute incohérence.

## Arborescence clé

| Chemin | Rôle |
|---|---|
| `src/modules/game/manifest.ts` | Source de vérité des moteurs : rendu, champs secrets, scoring, réponse parfaite |
| `src/modules/game/templates/` | Schéma Zod et score de chaque template |
| `src/modules/game/runtime/` | Construction de l'iframe, protocole et redaction des solutions |
| `src/modules/ai/` | Génération côté client, playtest et types |
| `src/modules/moderation/` | File, décisions, appels et signalements |
| `src/modules/leaderboard/` | Service et panneau de classement |
| `src/modules/duel/` | Création, jointure, score et résultat des duels |
| `functions/src/scoringCore.ts` | Unique implémentation du calcul de score |
| `functions/src/providers/` | Interface et implémentations des fournisseurs IA |
| `functions/src/seedDefinitions.ts` | Catalogue serveur généré depuis les jeux seed |
| `functions/src/templateManifest.ts` | Politique de score serveur générée depuis le manifeste client |
| `scripts/` | Synchronisation, validation et prérendu |
| `docs/` | Documentation collaborative |

## Moteurs de mini-jeux

Le manifeste déclare pour chaque moteur :

- son identifiant et sa catégorie ;
- son type de rendu (`memory`, `choice`, `sudoku`, `reflex`) ;
- le champ à afficher dans l'iframe ;
- les champs secrets à retirer avant l'envoi ;
- sa politique de score ;
- la réponse parfaite utilisée par le playtest.

Les listes de `base.ts`, `schema.ts`, `templateRegistry.ts` et de la page `/create` sont dérivées de ce manifeste. La redaction est **fail closed** : un template inconnu lève une erreur au lieu d'envoyer les solutions.

Le runtime reçoit une table de rendu et un `ABORT` explicite pour un moteur inconnu. Un moteur ne peut donc pas échouer silencieusement avec un score nul.

### Scoring

`functions/src/scoringCore.ts` est le seul calculateur. Les six templates, `functions/src/scoring.ts` et les Cloud Functions délèguent à cette fonction. `npm run sync:templates` génère `functions/src/templateManifest.ts` pour que le serveur connaisse la politique de score sans importer Zod. `npm run validate:scoring` vérifie l'égalité client/serveur sur les six jeux seed.

### Ajouter un 7e moteur

1. Déclarer le descripteur dans `src/modules/game/manifest.ts`.
2. Créer le module Zod + score dans `src/modules/game/templates/`.
3. L'ajouter au registre et à l'union de types de `src/modules/game/schema.ts`.
4. Fournir un seed dans `src/modules/game/seeds.ts`.
5. Lancer `npm run sync:seeds`, puis `npm run build`.

`validate:games`, `validate:scoring` et le playtest forment le gate automatique. Les fichiers `functions/src/seedDefinitions.ts` et `functions/src/templateManifest.ts` sont générés : ne pas les éditer à la main.

## Générateurs IA

`functions/src/providers/types.ts` définit une interface unique. `hy4Provider` et `agnesProvider` sont interchangeables via `AI_PROVIDER`. Les clés restent dans Secret Manager (`TOKENHUB_API_KEY`, `AGNES_API_KEY`) et ne sont jamais exposées au client.

`generateGame` applique un quota serveur réel (`GENERATION_DAILY_LIMIT`, défaut 5) et rembourse le quota en cas d'échec fournisseur. Le client valide la définition avec Zod, vérifie l'unicité du slug et relance une fois avec correction si nécessaire. `seedForTemplate()` refuse un moteur sans seed au lieu de retomber sur un autre template.

### Ajouter un fournisseur

Implémenter l'interface de `functions/src/providers/types.ts`, ajouter le provider dans `functions/src/providers/`, puis le sélectionner via `AI_PROVIDER`. Aucun appel direct à un SDK externe ne doit apparaître dans l'UI.

## Données Firestore

| Collection | Usage |
|---|---|
| `userProfiles` | Profil public, handle, indicateur `minor` |
| `follows` | Relations de suivi entre comptes |
| `gameDefinitions` | Définitions soumises et publiées |
| `moderationItems` | File de modération, décisions et appels |
| `reports` | Signalements de jeux |
| `playSessions` | Audit des parties, écriture serveur uniquement |
| `leaderboards` | Classements global et quotidien |
| `duels` | Duels 1v1, participants et résultats |
| `generationQuotas` | Quota quotidien de génération IA |

## Sécurité

- Iframe `sandbox="allow-scripts"` sans `allow-same-origin`.
- CSP stricte : `connect-src 'none'`, `object-src 'none'`, `form-action 'none'`.
- Vérification de `event.source`, de l'origine `null`, du `sessionId` et du hash.
- Timer de 60 secondes côté hôte ; `responseMs` de l'iframe ignoré.
- Règles Firestore : écritures clients interdites sur `gameDefinitions`, `playSessions`, `reports`, `moderationItems`, `leaderboards` et `duels`.
- Custom claims `role: moderator|admin` ou `moderator: true` pour la modération.
- Secrets uniquement dans Secret Manager ; `.env` et `.env.local` ignorés par Git.

## Décisions structurantes

- Un seul calcul de score, partagé client/serveur.
- Manifeste unique pour les moteurs, avec artefacts serveur générés.
- Redaction fail closed avant l'iframe.
- Mode démo local sans Firebase pour permettre l'itération sans backend.
- Identité démo stable par onglet et duels partagés entre onglets pour les tests.
- Soft launch déterministe par visiteur, sans cookie supplémentaire.

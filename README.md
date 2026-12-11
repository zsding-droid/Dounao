# Dounao

PWA de mini-jeux cérébraux de moins de 60 secondes, avec feed vertical swipe, publication créateur et générateur IA par templates.

## Identité

- **Nom :** Dounao — forme latine, lisible en français comme en anglais.
- **Baseline FR :** Swipe, joue, défie ton cerveau.
- **Baseline EN :** Swipe, play, challenge your brain.
- **Logo :** symbole abstrait sans lettres ni caractères, inspiré d'une pile de cartes swipe et d'un circuit cérébral.
  - SVG PWA : `public/logo.svg` et `public/icon.svg`
  - Image raster : `deliverables/dounao/logo-dounao.png`

Les deux baselines sont centralisées dans `src/brand.ts`. Le domaine `dounao.renso.io` est le nom visé ; la DNS et l'hébergement doivent être alignés avant déploiement.

## Démarrage rapide

Node.js 22 ou supérieur est requis (`firebase-admin` 14.x).

```bash
cd C:/DisqueD/Famitask/Dounao
npm install
cp .env.example .env.local
npm run dev
```

Les variables `VITE_FIREBASE_*` sont optionnelles en développement : sans elles, l'app fonctionne en **mode démo local** (compte, suivis et brouillons stockés dans `localStorage`). Pour activer les comptes réels, renseigner `.env.local`. Le projet Firebase par défaut dans `.firebaserc` est `dounao-dev`, à remplacer.

## Dépôt et collaboration

- Dépôt privé : <https://github.com/zsding-droid/Dounao>
- Branche de référence : `main`, synchronisée avec `C:/DisqueD/Famitask/Dounao`.
- Aucun push direct : travailler dans une branche `feature/`, `fix/` ou `chore/`, puis ouvrir une PR vers `main`.
- La CI GitHub Actions rejoue le typecheck, les quatre validations, le build et l'audit de production sur chaque PR et sur `main`.
- Le modèle de PR et les règles détaillées sont dans `.github/PULL_REQUEST_TEMPLATE.md` et `CONTRIBUTING.md`.

La protection native de branche nécessite un plan GitHub Pro ou un dépôt public. Le dépôt reste privé : la règle « PR obligatoire » est donc appliquée par convention et vérifiée en relecture.

## Génération IA

Le client n'appelle jamais TokenHub directement. La clé reste dans Secret Manager :

```bash
cd functions
npm install
npm run build
firebase functions:secrets:set TOKENHUB_API_KEY
cd ..
firebase deploy --only functions
```

Sans Firebase configuré, `/create` utilise un générateur local étiqueté `demo-local` pour que l'aperçu reste fonctionnel.

## Modération et publication

Un jeu soumis reste `pending` jusqu'à une décision humaine. Les contrôles automatiques partagés (`functions/src/autoCheck.ts`, client et serveur) vérifient longueurs, termes bloqués, données personnelles, liens, placeholders, similarité et mention IA. Cloud Functions expose `submitGame`, `getModerationQueue`, `getMySubmissions`, `reviewModeration`, `reportGame` et `appealModeration` dans `europe-west1`.

La file `/moderation` et les décisions nécessitent un custom claim `role: "moderator"`, `role: "admin"` ou `moderator: true`. À attribuer via Admin SDK :

```js
await admin.auth().setCustomUserClaims(uid, { role: 'moderator' });
```

En mode démo local, toute la boucle fonctionne dans `localStorage` : soumission, file, approbation, rejet, appel et signalement. Le feed, le profil et la page `/jeu/<slug>` reflètent les jeux approuvés.

Le prérendu peut inclure les jeux approuvés en écrivant `data/published-games.json` :

```json
[{ "content": { "...": "définition de jeu valide" }, "aiGenerated": true, "aiModel": "hy4-flash", "publishedAt": "2026-11-20T12:00:00Z" }]
```

## Consentement et AdSense

La CMP interne versionnée (`src/services/ads.ts`, `src/modules/ads/ConsentManager.tsx`) couvre trois finalités (`ads`, `analytics`, `personalization`), deux partenaires (`google`, `posthog`), le Consent Mode v2, la révocation via le bouton **Cookies** et la migration de l'ancien bandeau. `index.html` pousse le consentement `denied` avant le script AdSense.

Les unités (`src/modules/ads/AdSlot.tsx`) sont chargées paresseusement dans la page hôte uniquement. Aucune publicité n'est insérée dans le canvas sandboxé, aucun slot n'est poussé sans consentement publicitaire, et aucun refresh automatique n'est effectué.

Ajouter dans `.env.local` les IDs de slots fournis par AdSense :

```bash
VITE_ADSENSE_SLOT_FEED=
VITE_ADSENSE_SLOT_RESULT=
VITE_ADSENSE_SLOT_PUBLIC=
```

Sans ces IDs, Dounao affiche un emplacement explicitement « non configuré » en mode démo, sans appel publicitaire. La CMP interne doit être certifiée Google ou remplacée par une CMP certifiée avant la production.

## Scores, classements et duels

Le score d'une partie est toujours **recalculé côté serveur** à partir de la définition du jeu et des réponses : `functions/src/scoring.ts` couvre les six templates, et `scripts/validate-scoring.ts` vérifie l'égalité avec le score client sur les six jeux seed. Les jeux intégrés sont exportés vers `functions/src/seedDefinitions.ts` par `npm run sync:seeds`, ce qui évite toute dérive entre le catalogue client et le catalogue serveur.

`functions/src/scoreSubmission.ts` est le point d'entrée commun : il accepte un jeu publié dans Firestore ou un jeu seed, vérifie la cohérence du score annoncé par le client, puis écrit une session d'audit dans `playSessions` (écriture client interdite). Les callables `submitScore` et `getLeaderboard` alimentent un classement global et un classement du jour, avec meilleur score par joueur et départage par durée.

Les duels utilisent les mêmes contrôles. `createDuel` génère un code à 8 caractères, `joinDuel` réserve la deuxième place, `submitDuelScore` impose le jeu du duel et recalcule le score, `getDuel` reste privé aux participants. La règle de départage est partagée entre client et serveur dans `functions/src/duelOutcome.ts` : score, puis temps, puis égalité. En mode démo local, l'identité est stable par onglet (`sessionStorage`) et les duels sont partagés entre onglets (`localStorage`).

## Architecture des moteurs et des générateurs

Le point d’entrée d’un mini-jeu est `src/modules/game/manifest.ts` : il déclare pour chaque moteur son identifiant, sa catégorie, son libellé, son rendu (`memory`, `choice`, `sudoku`, `reflex`), le champ à afficher, les champs secrets à retirer avant l’iframe, la politique de score et la réponse parfaite du bot de playtest.

À partir de ce manifeste :

- `base.ts`, `schema.ts`, `templateRegistry.ts` et `/create` dérivent les listes de templates au lieu de les dupliquer ;
- `runtime/redact.ts` supprime les champs déclarés secrets et **refuse un template inconnu** (plus de fuite silencieuse de solution) ;
- `runtime/buildSrcDoc.ts` injecte une table de rendu dans l’iframe ; un moteur inconnu déclenche un `ABORT` visible au lieu d’un jeu vide ;
- `playtestBot.ts` utilise la réponse parfaite déclarée dans le manifeste, sans `switch` caché ;
- `functions/src/templateManifest.ts` est généré par `npm run sync:templates` (appelé par `sync:seeds` et `prebuild`) pour que le serveur connaisse la même politique de score sans importer Zod ;
- `functions/src/scoringCore.ts` est le **seul** calcul de score : les six templates et Cloud Functions délèguent à la même fonction. `validate:scoring` vérifie l’égalité 6/6 à chaque build.

Côté génération, `functions/src/providers/` expose une interface `AiProvider` unique. `hy4Provider` et `agnesProvider` sont interchangeables via `AI_PROVIDER`, les clés restent dans Secret Manager, et `generateGame` applique un quota serveur réel (`GENERATION_DAILY_LIMIT`, défaut 5). Le client n’appelle jamais le fournisseur directement ; `seedForTemplate()` fournit l’exemple few-shot et refuse un moteur sans seed au lieu de retomber sur un autre template.

Pour ajouter un 7ᵉ moteur : déclarer le descripteur dans le manifeste, créer son module Zod + score dans `templates/`, l’ajouter au registre et au type union de `schema.ts`, fournir un seed, puis lancer `npm run build`. `validate:games`, `validate:scoring` et le playtest constituent le gate automatique.

## Mode mineur et soft launch

Un compte peut être marqué `minor` à l’inscription ou depuis l’en-tête. Dans ce cas :

- le score est enregistré dans `playSessions` pour audit mais **exclu des classements**, côté client comme dans le callable `submitScore` ;
- les signaux Consent Mode `ad_user_data` et `ad_personalization` sont forcés à `denied`, même après acceptation : seules les publicités non personnalisées sont possibles ;
- un bandeau explicite s’affiche dans l’application.

Le champ `minor` est stocké dans `userProfiles`, validé comme booléen par les règles Firestore et lu par les Cloud Functions. Il ne s’agit pas d’un contrôle d’âge certifié : c’est une déclaration de l’utilisateur, à renforcer côté produit si un contrôle légal est exigé.

Le soft launch est déterministe : `VITE_SOFT_LAUNCH_PERCENT` (0 à 100, défaut 100) sélectionne une cohorte stable par visiteur pour `aiGeneration` et `duels`. À 0 %, ces deux fonctions sont masquées ; à 5 %, elles restent ouvertes uniquement à la cohorte retenue. Firebase Remote Config pourra remplacer cette valeur sans rebuild.

## PWA

Le manifest déclare `display: standalone`, quatre icônes (SVG, 192, 512 et 1024 px) et des métadonnées iOS. Le service worker `public/sw.js` met en cache le shell, le manifest et les icônes, et sert `index.html` hors ligne pour les navigations. Lighthouse local donne performance 93, accessibilité 89, best practices 100 et SEO 100 ; l'installabilité a été vérifiée manuellement car la catégorie PWA a été retirée des versions récentes de Lighthouse.

## Commandes

```bash
npm run dev              # serveur Vite
npm run validate:games   # valide les 6 jeux seed et la non-exposition des solutions
npm run validate:moderation # valide 7 cas de contrôle automatique
npm run validate:scoring # 6/6 scores identiques client/serveur et catalogue synchronisé
npm run validate:duels   # 5 cas de départage
npm run sync:templates   # régénère le manifeste serveur des moteurs
npm run sync:seeds       # régénère le catalogue serveur des jeux intégrés
npm run export:published # exporte Firestore → data/published-games.json (ADC requis)
npm run lint             # tsc --noEmit
npm run build            # prebuild (sync + validations + Functions) + Vite + prérendu
npm run prerender:games  # régénère uniquement les pages statiques et le sitemap
```

## Stack

React 18, Vite 6, TypeScript 5.8, Tailwind 4, React Router 7, Firebase 12.9, Zod 4.6, i18next.

## Routes

| Route | Rôle |
|---|---|
| `/` | Feed swipe |
| `/jeu/<slug>` | Page publique statique indexable |
| `/play/<slug>` | Moteur de jeu interactif |
| `/connexion` | Inscription / connexion |
| `/create` | Soumission d'un mini-jeu (compte requis, contrôles auto, statut `pending`) |
| `/u/<handle>` | Profil public, jeux approuvés et bouton Suivre |
| `/moderation` | File de modération, mes soumissions, appels |

## État

Semaines 1 à 11 livrées et semaine 12 préparée : socle, schéma et 6 templates, runtime sandboxé, feed swipe, pages publiques prérendues, comptes, profils, suivi, soumission, générateur IA avec playtest, modération, publication effective, CMP, emplacements AdSense, analytics consentis, scores validés côté serveur, classements, duels, polish PWA, mode mineur, soft launch déterministe et export des jeux publiés.

En attente : certification CMP, IDs de slots AdSense, clé PostHog, projet Firebase réel, claims modérateurs, DNS/domaine, DPIA, revue device et soumission AdSense. Décision détaillée : `C:/DisqueD/Famitask/deliverables/dounao/go-no-go-2026-11-21.md`.

Rapport complet : `C:/DisqueD/Famitask/deliverables/dounao/point-avancement-2026-11-19.md`.

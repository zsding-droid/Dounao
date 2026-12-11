# Dounao — état du projet

**Dernière mise à jour :** 11 décembre 2026  
**Branche de référence :** `main`  
**Décision de lancement :** No-Go public, Go technique

## 1. Résumé

Le produit est techniquement complet sur les boucles centrales : feed swipe, six mini-jeux sandboxés, comptes, profils, publication modérée, génération IA par templates, consentement, publicités hôte, scores validés serveur, classements, duels, mode mineur et PWA installable.

Le lancement public reste bloqué par des éléments externes au code : domaine et hébergement, certification CMP, slots AdSense, secret TokenHub, projet Firebase réel, claims modérateurs et revue juridique.

## 2. État Git et CI

| Élément | État |
|---|---|
| Dépôt | `zsding-droid/Dounao`, privé |
| Branche | `main`, synchronisée avec `origin/main` |
| CI GitHub Actions | Verte sur les derniers commits |
| Node requis | 22 ou supérieur |
| Build web | Vert |
| Build Cloud Functions | Vert |
| Validations | `validate:games` 6/6, `validate:moderation` 7 cas, `validate:scoring` 6/6, `validate:duels` 5 cas |
| Audit production | 0 vulnérabilité haute ; 1 avis moderate `i18next` à planifier |
| Protection de branche | Non disponible sur dépôt privé gratuit ; règle de PR appliquée par convention |

## 3. Tâches terminées

### Socle et PWA

- Projet React 18 / Vite 6 / TypeScript 5.8 / Tailwind 4.
- Firebase Auth, Firestore, Storage et Functions.
- Manifest, service worker, icônes 192/512 et métadonnées iOS.
- Routes principales et pages publiques prérendues.

### Moteurs et runtime

- Six templates : `MEMORY`, `LOGIC`, `MATH`, `SUDOKU`, `REFLEX`, `KNOWLEDGE`.
- Iframe sandboxée sans `allow-same-origin`, CSP stricte et protocole `postMessage`.
- Redaction des solutions avant l'iframe, fail closed sur template inconnu.
- Timer hôte de 60 secondes et score recalculé côté hôte.

### Feed et social

- Feed vertical swipe avec classement engagement / fraîcheur / diversité.
- Signaux de vue, complétion, rejeu, partage et difficulté.
- Comptes email/mot de passe et Google si Firebase est configuré.
- Profils publics, suivis et onglet Abonnements.

### Création et modération

- `/create` protégé par connexion, validation Zod et statut `pending`.
- Générateur IA avec fournisseur interchangeable, quota serveur et playtest.
- Contrôles automatiques : longueurs, termes bloqués, données personnelles, liens, placeholders, similarité, mention IA.
- File de modération, approbation/rejet, appels et signalements.
- Publication effective après décision humaine et badge AI Act.

### Consentement et monétisation

- CMP interne versionnée avec trois finalités et deux partenaires.
- Consent Mode v2, révocation via le bouton Cookies et migration de l'ancien bandeau.
- Emplacements AdSense dans la page hôte uniquement, chargés paresseusement.
- Aucune publicité dans l'iframe ni sur un contenu non modéré.

### Scores, classements et duels

- Recalcul serveur des six templates et des jeux publiés.
- Sessions d'audit `playSessions` en écriture serveur uniquement.
- Classements global et quotidien, meilleur score par joueur, départage par durée.
- Duels 1v1 avec code à 8 caractères et résultat privé aux participants.
- Règle de départage partagée client/serveur : score, puis temps, puis égalité.

### Lancement et exploitation

- Mode mineur : exclusion des classements et publicités non personnalisées.
- Soft launch déterministe via `VITE_SOFT_LAUNCH_PERCENT`.
- Export des jeux publiés via `npm run export:published`.
- Dossier Go/No-Go avec blockers, critères et plan de soft launch.
- Dépôt GitHub privé, CI, modèle de PR et règles de contribution.
- Documentation collaborative consolidée dans `docs/`.

## 4. Tâches restantes

### Blockers avant Go public

| # | Blocker | Action requise | Impact |
|---|---|---|---|
| B1 | `dounao.renso.io` non déclaré | Créer le DNS, ajouter le domaine à Firebase Hosting, déployer | Aucune URL publique |
| B2 | CMP interne non certifiée Google | Faire certifier ou remplacer par une CMP certifiée en conservant Consent Mode v2 | Refus ou limitation AdSense |
| B3 | Slots AdSense vides | Renseigner `VITE_ADSENSE_SLOT_FEED`, `_RESULT`, `_PUBLIC` | Aucune monétisation |
| B4 | `TOKENHUB_API_KEY` absent | `firebase functions:secrets:set TOKENHUB_API_KEY` | Génération IA réelle impossible |
| B5 | Firebase réel non configuré | Remplacer `dounao-dev`, créer `.env.local`, déployer règles, indexes et functions | Comptes et callables inactifs |
| B6 | Claims modérateurs absents | `setCustomUserClaims(uid, { role: 'moderator' })` | File de modération vide en production |
| B7 | DPIA / registre des traitements | Finaliser la documentation GDPR | Risque de conformité |
| B8 | Revue device des publicités | Vérifier distances, clics accidentels et comportement mineur sur mobile réel | Risque de refus AdSense |
| B9 | Conditions Hy4 / Agnes non confirmées | Obtenir confirmation écrite rétention + usage commercial | Risque fournisseur IA |
| B10 | Analytics désactivés | Renseigner `VITE_POSTHOG_KEY` après consentement | Pas de pilotage du soft launch |

### Dette technique et backlog collaboratif

- Migrer `i18next` vers la version 27 pour corriger l'avis moderate.
- Persister une suite de tests navigateur dans le dépôt (`npm test`) au lieu des scripts Playwright locaux.
- Brancher `npm run export:published` après chaque décision de modération, ou créer une Cloud Function de prérendu dédiée.
- Réserver les handles côté serveur pour garantir l'unicité en production.
- Remplacer `VITE_SOFT_LAUNCH_PERCENT` par Firebase Remote Config pour piloter le rollout sans rebuild.
- Ajouter un workflow de déploiement (Hosting + Functions) après validation des environnements.
- Activer la protection native de `main` si le dépôt passe en public ou en plan GitHub Pro.
- Ajouter des captures et un guide de test manuel dans `docs/`.

## 5. Risques et limites connues

| Risque | État |
|---|---|
| Score client | Le score officiel est recalculé serveur ; un score client incohérent est refusé. |
| Duels en mode démo | Fonctionnels entre onglets d'un même navigateur, pas entre appareils. Firebase lève cette limite. |
| CMP interne | Fonctionnelle mais non certifiée Google : bloquante avant production publicitaire. |
| Slots AdSense | Vides en mode démo : aucun appel publicitaire tant que les IDs ne sont pas fournis. |
| Prérendu UGC | L'export existe mais n'est pas encore automatisé après modération. |
| Identité mineure | Déclaration utilisateur, pas un contrôle d'âge certifié. |
| Conditions Hy4/Agnes | Rétention, usage commercial et SLA à confirmer par écrit. |
| AdSense sur UGC | Risque de refus : 30+ pages de qualité et modération stricte avant soumission. |
| `.firebaserc` | Pointe encore sur `dounao-dev`, à remplacer par le projet réel. |
| Secrets | `TOKENHUB_API_KEY` et `VITE_POSTHOG_KEY` absents ; aucun appel réel effectué. |
| Droits modérateurs | Aucun custom claim attribué : la file Firestore sera vide en production. |

## 6. Prochaines étapes recommandées

1. Inviter les collaborateurs sur le dépôt et vérifier leur accès.
2. Ouvrir une première branche `feature/...` et une PR pour valider le flux complet.
3. Lever B1 à B6, puis B7 à B10 avec les responsables concernés.
4. Déployer sur le projet Firebase réel et vérifier les indexes Firestore.
5. Rejouer le Go/No-Go sur un environnement réel.
6. Lancer le soft launch à 5 %, surveiller les indicateurs et appliquer les règles d'arrêt.

## 7. Commandes de validation

```bash
npm ci
npm ci --prefix functions
npm run lint
npm run validate:games
npm run validate:moderation
npm run validate:scoring
npm run validate:duels
npm run build
npm audit --omit=dev --audit-level=high
npm audit --prefix functions --omit=dev --audit-level=high
```

Le détail des commandes et des routes se trouve dans le [`README`](../README.md).

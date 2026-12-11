# Changelog

Les jalons sont listés du plus récent au plus ancien. Le détail des tâches terminées et restantes est dans [`docs/STATUS.md`](docs/STATUS.md).

## 2026-12-11 — Dépôt GitHub et documentation collaborative

- Création du dépôt privé `zsding-droid/Dounao` et premier push de la branche `main`.
- Ajout de `.gitignore`, `.gitattributes`, CI GitHub Actions, modèle de PR et `CONTRIBUTING.md`.
- Alignement de la CI et du runtime sur Node 22 (`firebase-admin` 14.x).
- Correction de l'alerte haute `websocket-driver` via `npm audit fix`.
- Consolidation de la documentation dans `docs/` : produit, architecture, état, Go/No-Go.
- CI verte sur les derniers commits.

## 2026-11-21 — Semaine 12 : préparation du lancement

- Mode mineur : exclusion des classements et publicités non personnalisées.
- Soft launch déterministe via `VITE_SOFT_LAUNCH_PERCENT`.
- Export des jeux publiés via `npm run export:published`.
- Dossier Go/No-Go avec 10 blockers externes.
- Décision : No-Go public, Go technique.

## 2026-11-20 — Semaine 11 : analytics, scores, classements et duels

- Analytics consentis avec file d'attente avant `analytics_storage`.
- Recalcul serveur des scores sur les six templates.
- Classements global et quotidien, meilleur score par joueur.
- Duels 1v1 avec code à 8 caractères et résultat privé.
- PWA : icônes 192/512, manifest complet et service worker `dounao-v3`.
- Lighthouse local : performance 93, accessibilité 89, best practices 100, SEO 100.

## 2026-11-19 — Semaines 1 à 10

- Socle Vite/React/TypeScript/Tailwind et PWA.
- Six templates de jeux et runtime sandboxé.
- Feed swipe et pages publiques prérendues.
- Comptes, profils, suivis et soumission de jeux.
- Générateur IA avec playtest, modération et publication effective.
- CMP interne, Consent Mode v2 et emplacements AdSense.

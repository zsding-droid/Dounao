## Contexte

<!-- Que change cette PR et pourquoi ? Lier l'issue si elle existe. -->

## Type de changement

- [ ] Correction de bug
- [ ] Nouvelle fonctionnalité
- [ ] Nouveau moteur / template de mini-jeu
- [ ] Générateur IA ou fournisseur
- [ ] Refactorisation technique
- [ ] Documentation / outillage

## Moteurs et générateurs impactés

- [ ] Aucun
- [ ] `src/modules/game/manifest.ts`
- [ ] Un module dans `src/modules/game/templates/`
- [ ] Runtime iframe (`src/modules/game/runtime/`)
- [ ] Scoring client ou serveur
- [ ] Fournisseur IA (`functions/src/providers/`)

## Validations

- [ ] `npm run build` passe
- [ ] `npm run validate:games`, `validate:scoring`, `validate:duels`, `validate:moderation` passent
- [ ] Artefacts générés resynchronisés (`npm run sync:seeds` si `seeds.ts` a changé)
- [ ] Parcours navigateur vérifié si l'UI ou le runtime a changé
- [ ] Documentation mise à jour dans `docs/` et `CHANGELOG.md` si le comportement ou un jalon change
- [ ] Aucun secret, `.env` ou artefact de test ajouté

## Remarques pour le relecteur

<!-- Zones à surveiller en priorité, compromis assumés, points ouverts. -->

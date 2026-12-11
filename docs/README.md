# Documentation Dounao

Point d'entrée pour toute personne qui rejoint le projet.

## Par où commencer

1. [`PRODUCT.md`](PRODUCT.md) — vision, parcours, périmètre et règles produit.
2. [`ARCHITECTURE.md`](ARCHITECTURE.md) — stack, moteurs de jeux, générateurs IA, données et sécurité.
3. [`STATUS.md`](STATUS.md) — ce qui est terminé, ce qui reste, blockers et risques.
4. [`GO-NO-GO.md`](GO-NO-GO.md) — décision de lancement, critères et plan de soft launch.
5. [`../CONTRIBUTING.md`](../CONTRIBUTING.md) — branches, PR, validations et règles de contribution.
6. [`../CHANGELOG.md`](../CHANGELOG.md) — jalons livrés, dans l'ordre chronologique.

## Règle de mise à jour

Toute PR qui change le comportement, les commandes, les routes, les blockers ou l'architecture doit mettre à jour le document concerné dans la même PR :

- changement produit ou parcours → `PRODUCT.md` ;
- changement de moteur, de scoring, de runtime ou de fournisseur IA → `ARCHITECTURE.md` ;
- tâche terminée, tâche restante ou blocker levé → `STATUS.md` ;
- décision de lancement ou critère Go/No-Go → `GO-NO-GO.md` ;
- jalon important → `CHANGELOG.md`.

La CI vérifie le code, pas la fraîcheur de la documentation : cette règle est donc appliquée en relecture de PR.

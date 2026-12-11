# Dounao — dossier Go/No-Go

**Décision initiale :** 21 novembre 2026  
**Dernière revue :** 11 décembre 2026  
**Décision actuelle :** **No-Go public, Go technique**

## 1. Synthèse

Le produit est techniquement complet sur les boucles centrales : swipe, six mini-jeux sandboxés, comptes, publication modérée, génération IA par templates, consentement, publicités hôte, scores validés serveur, classements, duels et PWA installable.

Le lancement public reste bloqué par des éléments externes au code : domaine et hébergement, certification de la CMP, identifiants de slots AdSense, secret TokenHub, projet Firebase réel, claims modérateurs et revue juridique.

## 2. Critères vérifiés

| Domaine | Critère | État | Preuve |
|---|---|---|---|
| Build | Lint, build web, build Functions | OK | `npm run lint`, `npm run build`, `npm --prefix functions run build` |
| Jeux | 6 templates conformes, solutions non exposées | OK | `npm run validate:games` : 6/6 |
| Modération | Contrôles automatiques | OK | `npm run validate:moderation` : 7 cas |
| Scores | Recalcul serveur identique au client | OK | `npm run validate:scoring` : 6/6 |
| Duels | Départage partagé | OK | `npm run validate:duels` : 5 cas |
| Sécurité | Aucune dépendance production vulnérable | OK | Audit high : 0 vulnérabilité |
| Parcours | Modération, consentement, duel en deux onglets | OK | Tests Playwright locaux |
| PWA | Manifest, icônes 192/512, service worker actif | OK | Installabilité vérifiée manuellement |
| Performance | Lighthouse local | OK | Perf 93, accessibilité 89, best practices 100, SEO 100 |
| Mineurs | Pas de classement public, publicités non personnalisées | OK | Compte mineur testé |
| Soft launch | Gate déterministe 0–100 % | OK | Build à 0 % testé |
| Prérendu | Export des jeux publiés | OK | `npm run export:published` opérationnel avec ADC |

## 3. Blockers avant Go public

| # | Blocker | Action requise | Responsable | Impact |
|---|---|---|---|---|
| B1 | `dounao.renso.io` non déclaré | Créer le DNS, ajouter le domaine à Firebase Hosting, déployer | Ops | Aucune URL publique |
| B2 | CMP interne non certifiée Google | Faire certifier ou remplacer par une CMP certifiée | Legal + Ads | Refus ou limitation AdSense |
| B3 | Slots AdSense vides | Renseigner les trois variables `VITE_ADSENSE_SLOT_*` | Ads | Aucune monétisation |
| B4 | `TOKENHUB_API_KEY` absent | Créer le secret dans Secret Manager | Backend | Génération IA réelle impossible |
| B5 | Firebase réel non configuré | Remplacer `dounao-dev`, créer `.env.local`, déployer | Backend | Comptes et callables inactifs |
| B6 | Claims modérateurs absents | Attribuer `role: moderator` via Admin SDK | Backend | File de modération vide |
| B7 | DPIA / registre des traitements | Finaliser la documentation GDPR | Legal | Risque de conformité |
| B8 | Revue device des publicités | Vérifier distances, clics accidentels et mode mineur | QA | Risque de refus AdSense |
| B9 | Conditions Hy4 / Agnes non confirmées | Obtenir confirmation écrite rétention + usage commercial | Legal | Risque fournisseur IA |
| B10 | Analytics désactivés | Renseigner `VITE_POSTHOG_KEY` après consentement | Produit | Pas de pilotage du soft launch |

## 4. Plan de soft launch 5 %

1. Régler `VITE_SOFT_LAUNCH_PERCENT=5` dans l'environnement de build.
2. Le gate est déterministe par visiteur (`src/services/rollout.ts`) : même utilisateur, même cohorte, sans cookie supplémentaire.
3. À 5 %, la génération IA et les duels restent masqués pour 95 % des visiteurs ; le feed, les jeux seed, la modération et les pages publiques restent disponibles.
4. Ouvrir d'abord aux comptes internes et à quelques comptes tests nommés, puis élargir à 5 % une fois B1–B6 levés.
5. Surveiller : taux d'erreur JS, taux de complétion, latence des callables, signalements, refus de consentement et recherches AdSense inhabituelles.
6. Arrêt immédiat si : erreur bloquante sur le feed, score serveur incohérent, publicité dans l'iframe, contenu non modéré signalé ou hausse anormale des clics accidentels.

## 5. Règles de décision

**Go** uniquement si :

- B1 à B8 sont levés et vérifiés en production ;
- 30 pages `/jeu/*` de qualité sont indexables avec modération effective ;
- la CMP est certifiée ou remplacée ;
- le soft launch montre un taux d'erreur inférieur à 1 % et aucune régression de scoring ;
- la revue device sur publicité est favorable.

**No-Go** si l'un de ces éléments manque. Le produit peut continuer en mode démo local et en préparation technique, mais ne pas être présenté comme prêt pour le public.

## 6. Décision actuelle

**No-Go public, Go technique.** La prochaine action n'est pas du code supplémentaire sur les boucles produit : ce sont les blockers B1 à B10, puis un déploiement réel et une revue sur device. Le dossier sera rejoué après cette étape.

Le suivi des tâches terminées et restantes est dans [`STATUS.md`](STATUS.md).

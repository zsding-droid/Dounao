# Dounao — description produit

**Dernière mise à jour :** 11 décembre 2026

## Vision

Dounao est une PWA de mini-jeux cérébraux de moins de 60 secondes, présentée sous forme de feed vertical à swiper. L'utilisateur découvre un jeu, joue immédiatement, voit son score, peut rejouer, partager ou défier quelqu'un.

La promesse est simple : **Swipe, joue, défie ton cerveau.** Aucun compte n'est nécessaire pour jouer aux jeux seed ; il le devient pour publier, suivre un créateur, apparaître dans un classement ou lancer un duel.

## Public

- Grand public mobile, sessions courtes, usage récréatif.
- Créateurs qui veulent proposer un mini-jeu sans écrire de code, via le générateur IA par templates.
- Joueurs compétitifs légers : classements, duels 1v1, meilleur score personnel.

## Parcours principal

1. **Découvrir** — le feed classe les jeux par engagement, fraîcheur et diversité.
2. **Jouer** — le jeu s'exécute dans une iframe sandboxée, sans accès au DOM hôte.
3. **Lire le résultat** — score, durée, timeout, classement top 5 et bouton Rejouer.
4. **Créer** — un compte connecté peut décrire une idée, générer un jeu par template, le tester puis le soumettre.
5. **Modérer** — un jeu soumis reste `pending` jusqu'à une décision humaine ; les contrôles automatiques préparent la file.
6. **Socialiser** — profil public, suivi d'un créateur, jeux approuvés visibles dans le feed et sur `/u/<handle>`.
7. **Défier** — un duel se crée avec un code à 8 caractères ; les deux scores sont recalculés côté serveur et le résultat reste privé aux participants.

## Périmètre livré

- 6 moteurs de jeux : `MEMORY`, `LOGIC`, `MATH`, `SUDOKU`, `REFLEX`, `KNOWLEDGE`.
- Runtime sandboxé avec protocole `postMessage`, hash de session et timer hôte.
- Feed swipe, pages publiques prérendues et sitemap.
- Comptes email/mot de passe et Google si Firebase est configuré ; mode démo local sinon.
- Profils, suivis et onglet Abonnements.
- Générateur IA avec fournisseur interchangeable, quota serveur et playtest automatique.
- Modération humaine, appels et signalements.
- CMP interne, Consent Mode v2 et emplacements AdSense hôte uniquement.
- Scores recalculés côté serveur, classements global et quotidien, duels 1v1.
- Mode mineur et soft launch déterministe.
- PWA installable avec service worker et icônes 192/512.

## Hors périmètre initial

- Application native, App Store, AdMob.
- Chat, notifications push, streaks et watch time.
- Publication automatique sans modération humaine.
- Publicité dans l'iframe du jeu ou sur un contenu non modéré.
- Contrôle d'âge certifié : le flag `minor` est une déclaration utilisateur.

## Règles produit

- Aucune publicité dans l'iframe sandboxée.
- Aucune publicité sur un jeu non modéré.
- Aucun dark pattern de consentement ; refus aussi simple qu'acceptation.
- Les scores affichés proviennent du recalcul serveur, jamais du seul score client.
- Un compte mineur est exclu des classements publics et ne reçoit pas de publicité personnalisée.
- Les solutions des jeux ne sont jamais envoyées à l'iframe avant la fin de la partie.

## Routes

| Route | Rôle |
|---|---|
| `/` | Feed swipe |
| `/jeu/<slug>` | Page publique statique indexable, ou page SPA pour un jeu approuvé non encore prérendu |
| `/play/<slug>` | Moteur de jeu interactif |
| `/connexion` | Inscription / connexion |
| `/create` | Soumission d'un mini-jeu, génération IA et playtest |
| `/u/<handle>` | Profil public, jeux approuvés et bouton Suivre |
| `/moderation` | File de modération, décisions, mes soumissions et appels |

## Indicateurs à suivre au soft launch

- Taux de complétion des parties et taux de rejeu.
- Taux d'erreur JS et latence des callables.
- Taux de refus du consentement publicitaire.
- Nombre de signalements et délai de modération.
- Cohérence des scores client/serveur et taux d'échec des duels.
- Recherches AdSense inhabituelles ou clics accidentels.

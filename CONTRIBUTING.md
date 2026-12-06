# Contribuer à Les Indés

Merci de votre aide ! Ce projet regroupe les séances des cinémas indépendants de Paris. Vous pouvez
y travailler seul·e ou avec Claude Code : le fichier [`CLAUDE.md`](CLAUDE.md) donne à Claude le
contexte, les règles et les pièges du projet.

## Comment proposer un changement

Vous n'avez besoin d'aucune autorisation : on passe par un **fork** et une **pull request**.

1. Cliquez sur **Fork** sur la page GitHub du projet, puis clonez **votre** fork.
2. Installez et lancez le site :
   ```bash
   npm install
   npm run dev        # http://localhost:3100
   ```
   Aucune clé d'API ni aucun compte n'est nécessaire.
3. Créez une branche (`git switch -c ma-modification`) et faites vos changements.
4. Avant de pousser :
   ```bash
   npm run typecheck
   npm run build      # doit se terminer sans erreur
   ```
5. Poussez la branche vers votre fork et ouvrez une **pull request** vers `main`. Décrivez ce qui change,
   pourquoi, et **comment le vérifier** (une capture d'écran aide pour tout ce qui est visuel).

Le propriétaire relit la pull request, la teste en local, puis la fusionne. La fusion déclenche
automatiquement le déploiement du site : rien n'est publié avant.

## Ce qu'il faut savoir

- **Ne commitez pas `data/showtimes.json`.** Une tâche GitHub le met à jour chaque nuit ; le modifier
  provoque des conflits. Si votre test de collecte l'a changé : `git checkout -- data`.
  (`data/directors.json` est l'exception, si votre pull request a justement pour objet les réalisateurs.)
- **La collecte interroge de vrais sites de cinémas.** Lancez `npm run scrape -- <salle>` pour une salle
  à la fois, sans boucle. Ne contournez jamais une protection, et n'utilisez que des données
  publiques, sans authentification.
- **Pas de clé d'API tierce ni de secret**, dans le code comme dans les données.
- **Pas d'information personnelle dans l'historique git.** Sur GitHub, activez *Keep my email addresses
  private* et utilisez l'adresse `…@users.noreply.github.com` pour vos commits.
- **Pas de nouvelle dépendance** sans en avoir parlé dans la pull request.
- **Testez le rendu sur mobile** (375 px) et au clavier. Pour tout ce qui touche à la carte, testez avec
  `npm run build && npm run start` : en mode développement, elle ne se comporte pas comme en production.

## Par où commencer

La liste « Idées de contributions » de [`CLAUDE.md`](CLAUDE.md) recense ce qui reste à faire. Les plus
accessibles : corriger l'adresse des affiches du Club de l'Étoile, retrouver le site de deux cinémas dont
le nom de domaine a disparu, ou lancer `npm run directors` par petits morceaux (`--limit 20`).

Pour **ajouter un cinéma**, suivez les étapes de la section « Ajouter un cinéma » de `CLAUDE.md` et
mettez à jour `docs/recensement.md`.

## Une question, un bug ?

Ouvrez une *issue* sur GitHub en décrivant ce que vous attendiez et ce que vous avez vu.

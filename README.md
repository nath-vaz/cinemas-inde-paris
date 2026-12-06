# Cinémas indépendants parisiens — collecte des séances

Agrège la programmation des cinémas indépendants de Paris intra-muros dans un format commun.
Recensement des salles et des plateformes : [docs/recensement.md](docs/recensement.md).

```bash
npm install
npm run scrape                  # tous les cinémas → data/showtimes.json
npm run scrape -- louxor champo # seulement certains
npm run directors -- --limit 5  # bios et filmographies (Wikipédia + Wikidata) → data/directors.json
npm run dev                     # site sur http://localhost:3100
```

## Site (Next.js)

- `/` : séances par jour, avec filtres (VO, horaire, salles) et deux vues (par film, par horaire). S'ouvre sur le prochain jour qui a des séances.
- `/film/[slug]` : toutes les séances d'un film, regroupées entre cinémas par titre normalisé (`lib/data.ts`).
- `/cinema/[id]` et `/cinemas` : programme par salle.
- `/carte` : carte Leaflet des salles (coordonnées dans `lib/geo.ts`), prochaines séances au clic. Tuiles OpenStreetMap : prévoir un fournisseur dédié pour la mise en ligne.

## Fiches films

Aucun service externe : chaque cinéma publie déjà la fiche de ses films (API Webedia et Dulac, JSON-LD schema.org de Grand Action, HTML des Cinéastes, open data SCARE). `npm run scrape` les range dans `filmInfos`, et `lib/data.ts` croise les fiches d'un même film : synopsis le plus complet, durée la plus citée, année la plus ancienne (sortie d'origine plutôt que ressortie).

## Sources (31 salles)

| Cinéma | Fichier | Technique | Réutilisable pour |
|---|---|---|---|
| Balzac, Entrepôt, Jeu de Paume, Archipel | `src/sources/cotecine.ts` | Page `/horaires/` des sites Cotecine ; horaire exact dans l'URL de réservation (`/D<timestamp>/`). Sens d'un « VO » simple réglé par salle | — |
| Christine, Écoles, Filmothèque, Lucernaire | `src/sources/cotecineVad.ts` | Listes publiques du formulaire de réservation Cotecine (`/reserver/ajax/` : films → jours → séances). Lecture seule, rien n'est réservé. Lent (~1 requête par film et par jour) | — |
| Studio Galande | `src/sources/galande.ts` | Fragments hebdomadaires `/FR/ajax/cine/faisan.horaires.journalier` | — |
| Studio 28 | `src/sources/studio28.ts` | Liens d'agenda `?occurrence=…&time=<timestamp>` de `/tous-les-films/` | — |
| Club de l'Étoile | `src/sources/clubEtoile.ts` | Liste `/programmation/` (séances événementielles) | — |
| Cinéma des Cinéastes | `src/sources/cineastes.ts` | HTML de `/movies/index` (rendu serveur) | — |
| Grand Action | `src/sources/grandAction.ts` | Grille JSON intégrée à `/programme/` + API WordPress publique | — |
| 12 salles Webedia (Louxor, Brady, Max Linder, 3 Luxembourg, Épée de Bois, Luminor, Nouvel Odéon, Panthéon, Saint-Germain-des-Prés, 5 Caumartin, 7 Parnassiens, Élysées Lincoln) | `src/sources/webedia.ts` | Relais Boxoffice de chaque site (`/api/gatsby-source-boxofficeapi/schedule`), `theaterId` lu dans le sitemap | — |
| 5 salles Dulac (Reflet Médicis, Arlequin, Escurial, Majestic Bastille, Majestic Passy) | `src/sources/dulac.ts` | API JSON:API Drupal publique de dulaccinemas.com | — |
| Le Champo | `src/sources/scareOpenData.ts` | Open data SCARE (Koumoul) | Toute salle présente dans le jeu de données |

Toutes les sources sont des données publiques servies sans authentification. Pas de navigateur requis.

## Limites connues

- **Champo** : l'open data ne couvre que 1 à 2 jours complets. Le site du cinéma n'affiche ses horaires que via le widget de billetterie CineOffice, qui exige un jeton d'API. Pistes : demander l'accès au cinéma, ou lire le PDF du programme hebdomadaire.
- Les versions ne sont pas encore harmonisées (`VOSF`, `VOST`, `VO`…).

## Design

Thème unique sombre, minimaliste, inspiré de l'univers de David Lynch : noir profond, rouge velours en seul accent, capitales espacées façon générique, grain de pellicule en fond, filet de chevrons sous l'en-tête, affiches désaturées qui reprennent leurs couleurs au survol (`app/globals.css`).

## Réalisateurs

`npm run directors` complète chaque réalisateur programmé avec une biographie (introduction de l'article Wikipédia FR, sinon EN, licence CC BY-SA, source citée sur la page) et sa filmographie datée (Wikidata, œuvres de cinéma seulement). Sans clé ni compte. Désambiguïsation : le candidat Wikidata doit avoir réalisé un film actuellement programmé, sinon porter exactement le même nom et un métier de cinéaste. Rythme limité à ~1 requête / 0,7 s (Wikidata renvoie HTTP 429 au-delà). Cache : `data/directors.json`. Page : `/realisateur/[slug]`.

## Mise à jour automatique

`.github/workflows/mise-a-jour.yml` lance la collecte chaque nuit (≈ 03h30 à Paris), puis commit `data/` sur `main` s'il a changé : Vercel redéploie alors tout seul. Lancement manuel : onglet **Actions → Mise à jour des séances → Run workflow**.

Le script ne perd jamais de données : une salle en échec (site en panne ou modifié) garde ses séances à venir de la veille, une salle qui passe d'un coup à zéro séance est traitée comme un échec, et l'exécution se termine alors en erreur (GitHub envoie un e-mail). Le détail par salle est dans le champ `report` de `data/showtimes.json` (`ok`, `error`, `keptPrevious`).

## Contribuer

Les contributions sont les bienvenues (fork + pull request) : voir [CONTRIBUTING.md](CONTRIBUTING.md). Le contexte et les règles du projet, pour Claude comme pour les humains, sont dans [CLAUDE.md](CLAUDE.md).

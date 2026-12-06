# Les Indés — contexte pour Claude

Site qui regroupe les séances de **31 cinémas indépendants de Paris intra-muros**.
Next.js 15 (App Router) + React 19 + TypeScript. Interface en **français**. Les pages sont
générées au build à partir de `data/*.json`. Déployé sur Vercel
(https://cinemas-inde-paris.vercel.app), **redéploiement automatique à chaque push sur `main`**.

## Commandes

```bash
npm install
npm run dev              # http://localhost:3100
npm run typecheck        # à lancer avant toute pull request
npm run build && npm run start   # rendu de production local (voir « Pièges »)
npm run scrape                   # collecte de toutes les salles → data/showtimes.json
npm run scrape -- louxor balzac  # seulement certaines salles (les autres gardent leurs données)
npm run directors -- --limit 5   # bios et filmographies des réalisateurs → data/directors.json
```

## Architecture

- `src/sources/*.ts` : **un fichier par technique de collecte**, chacun renvoie des `Showtime[]`
  (type dans `src/types.ts`). Les sources sont déclarées dans `src/sources/index.ts`. Plusieurs
  salles partagent la même plateforme : `webedia.ts` (12 salles), `cotecine.ts` et `cotecineVad.ts`
  (8), `dulac.ts` (5). Ajouter une salle de ces familles tient souvent en une ligne de configuration.
- `src/run.ts` : lance toutes les sources (8 en parallèle) puis **fusionne avec le fichier existant** :
  une salle en échec, ou qui passe soudain à zéro séance, garde ses séances précédentes et le
  script se termine en erreur. Il ne doit jamais appauvrir `data/showtimes.json`.
- `data/showtimes.json` : versionné, **mis à jour chaque nuit** par `.github/workflows/mise-a-jour.yml`
  (commit sur `main` → redéploiement). Ne le commitez pas à la main.
- `data/directors.json` : cache Wikipédia/Wikidata, mis à jour **seulement** par `npm run directors`.
- `lib/data.ts` : lit les données, regroupe les films par titre normalisé (`filmKey`) et fusionne les
  fiches des cinémas. Il lit le disque : **ne l'importez pas dans un composant client**. `lib/booking.ts`
  et `lib/format.ts` sont sans danger côté navigateur.
- `lib/geo.ts` : coordonnées des salles (la carte en dépend).
- `app/` : pages. `Programme.tsx` = accueil (composant client, filtres), `ui.tsx` = `Poster` et
  `TimePill`, `globals.css` = **tous les styles**, jetons en tête de fichier.
- `docs/recensement.md` : état de chaque salle et de sa plateforme.

## Ajouter un cinéma

1. Regarder comment son site publie ses horaires, en cherchant d'abord une source publique
   (JSON, HTML rendu côté serveur). Vérifier s'il appartient à une famille déjà gérée.
2. Écrire ou configurer la source dans `src/sources/`, puis l'enregistrer dans `index.ts`.
3. Ajouter ses coordonnées dans `lib/geo.ts` (API Adresse : https://api-adresse.data.gouv.fr).
4. `npm run scrape -- <id>`, puis contrôler : dates en **heure de Paris sans fuseau**
   (`2026-12-06T14:30`), versions `VO`/`VF`, liens de réservation, doublons.
5. Mettre à jour `docs/recensement.md` et le `README.md`.

## Règles du projet (décisions du propriétaire)

- **Aucune API tierce à clé** (TMDB a été refusé). Les infos sur les films viennent de ce que publient les
  cinémas ; seuls les réalisateurs passent par Wikipédia/Wikidata, sans clé.
- **Sources publiques, sans authentification.** N'extrayez jamais un jeton d'API d'une page de
  billetterie (CineOffice / cine.boutique : le Champo n'utilise que l'open data du SCARE). On lit les
  listes publiques comme un visiteur ; on ne réserve et ne paie jamais.
- **Rythme poli** : pas de rafales (3 à 4 requêtes simultanées par site ; Wikidata : 1 requête toutes
  les 0,7 s, sinon HTTP 429).
- Aucun secret ni information personnelle dans le code, les données ou les commits (utilisez
  l'adresse `…@users.noreply.github.com` de GitHub).
- Pas de nouvelle dépendance sans en discuter.
- **Ne poussez ni ne déployez rien sans que la personne l'ait demandé.** Un contributeur externe travaille
  sur une branche de son fork et ouvre une pull request ; seul le propriétaire pousse sur `main`.

## Design

Thème **sombre unique**, minimaliste, inspiré de l'univers de David Lynch : noir profond, ivoire,
capitales espacées, rouge velours, serif fin (Instrument Serif).

- `--accent` (rouge velours, 2,98:1) est **décoratif** (halos, traits, logo). Tout **texte ou filet rouge**
  utilise `--accent-text`. Le texte secondaire utilise `--ink-3` ou `--ink-2` (≥ 4,5:1).
- Pas de valeur « isolée » : si une couleur ou un espacement manque, ajoutez un jeton dans `:root`.
- Cibles tactiles ≥ 44 px sur mobile, texte ≥ 11 px, contour de focus visible.
- Textes courts, en français ; un bouton dit ce qui se passe.
- Contrôler le rendu à 375 px et sur ordinateur, au clavier, et chaque état (vide, long texte, nombreux éléments).

## Pièges connus

- **Leaflet** : ses styles par défaut écrasaient les nôtres **en production** (ordre de chargement du
  CSS). Ils sont préfixés `.carte`. Vérifiez toujours la carte sur `npm run build && npm run start`,
  pas seulement en `dev`.
- **« Maintenant »** n'est connu qu'au navigateur (`useEffect`) : évitez tout écart entre rendu serveur et client.
- Un même mot a des sens différents selon les cinémas : un « VO » sans sous-titres est du français
  (Entrepôt) ou du sous-titré (Jeu de Paume). Le réglage est fait salle par salle dans `cotecine.ts`.
- Certains cinémas publient les titres **en majuscules** ou avec des événements collés
  (« Titre • Ciné-club X ») : `lib/data.ts` s'en occupe, vérifiez après toute modification de la collecte.
- Linux est sensible à la casse des noms de fichiers, pas macOS : vérifiez vos `import`.
- Vercel bloque les versions de Next.js ayant des failles connues : gardez-le à jour (15.5.x).

## Idées de contributions

- **Réalisateurs** : 5 sur 331 sont traités. `npm run directors` (par morceaux avec `--limit`), puis commit de `data/directors.json`.
- **Club de l'Étoile** : 4 affiches ont une adresse relative (`/images/affiches/…`) et s'affichent cassées. À corriger dans `src/sources/clubEtoile.ts` (préfixer l'adresse du site).
- **Mac-Mahon** et **Chaplin Saint-Lambert** : leurs noms de domaine n'existent plus ; retrouver leur site ou leur programmation.
- **Fiches films** manquantes pour Christine, Écoles et la Filmothèque (le module de réservation ne donne que les titres).
- **Finitions UX** : deux colonnes au-delà de 1200 px, alignement des filtres, créneaux matin / après-midi / soir dans la vue « Horaires », micro-copie.
- Salles hors du réseau des Cinémas Indépendants Parisiens (Cinémathèque, Forum des images…) : statut à vérifier.

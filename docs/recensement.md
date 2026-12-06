# Recensement des cinémas indépendants — Paris intra-muros

_Établi le 23/11/2026. Source principale : la liste des 32 salles du réseau [Cinémas Indépendants Parisiens](https://www.cinemasindependantsparisiens.fr/les-cinemas/), complétée par [cine-indep.fr](https://www.cine-indep.fr/ville/paris.html) et l'open data du SCARE._

## Synthèse

- **36 cinémas** retenus : les 32 du réseau CIP + 4 salles indépendantes hors réseau (Champo, Filmothèque, Mac-Mahon, Chaplin Saint-Lambert).
- **3 plateformes techniques couvrent 22 salles** → 3 scrapers suffisent pour plus de la moitié du périmètre.
- L'open data du SCARE ([dataset Koumoul](https://koumoul.com/data-fair/api/v1/datasets/lyxgxtgaz5zfv0zu0fa11xq8/lines)) couvre 14 salles parisiennes, mais seulement les **2-3 prochains jours** de façon complète. → Utile en complément / contrôle, pas comme source principale.

## Regroupement par plateforme

| Plateforme | Salles | Comment récupérer |
|---|---|---|
| **Webedia Movies Pro / Boxoffice** (sites Gatsby) | 3 Luxembourg, Brady, Épée de Bois, Louxor, Luminor Hôtel de Ville, Max Linder, Nouvel Odéon, Cinéma du Panthéon, Le Saint-Germain-des-Prés, Multiciné ×3 (5 Caumartin, 7 Parnassiens, Élysées Lincoln) — **12** | Séances chargées en direct depuis l'API Boxoffice → 1 scraper générique |
| **CineOffice** (billetterie `*.cine.boutique`) | Champo, Grand Action, Saint-André des Arts, Studio des Ursulines, CiNey — **5** | Application de vente CineOffice → 1 scraper générique |
| **Dulac Cinémas** (dulaccinemas.com, Monnaie Services) | Reflet Médicis, Arlequin, Majestic Bastille, Majestic Passy, Escurial — **5** | Un seul site pour les 5 salles |
| **Paris Cinéma Club** (WordPress) | Écoles Cinéma Club, Christine Cinéma Club — **2** | Un seul site pour les 2 salles |
| **Sites individuels** | Jeu de Paume, Lucernaire, Entrepôt, Balzac, Archipel, Studio 28, Studio Galande, Club de l'Étoile, Cinéma des Cinéastes, Filmothèque, Mac-Mahon, Chaplin Saint-Lambert — **12** | À analyser un par un |

## Liste complète

| Cinéma | Arr. | Écrans | Site | Plateforme | Open data |
|---|---|---|---|---|---|
| Jeu de Paume | 1er | 1 | cinema.jeudepaume.org | Cotecine ✔ | — |
| Luminor Hôtel de Ville | 4e | 2 | luminor-hoteldeville.com | Webedia | partiel |
| Le Champo | 5e | 2 | cinema-lechampo.com | CineOffice | ✅ |
| Cinéma du Panthéon | 5e | 1 | cinemadupantheon.fr | Webedia | partiel |
| Écoles Cinéma Club | 5e | 2 | pariscinemaclub.com | Module de réservation Cotecine ✔ | — |
| Épée de Bois | 5e | 2 | cine-epeedebois.fr | Webedia | partiel |
| La Filmothèque du Quartier Latin | 5e | 2 | lafilmotheque.fr | Module de réservation Cotecine ✔ | — |
| Grand Action | 5e | 3 | legrandaction.com | CineOffice | ✅ |
| Reflet Médicis | 5e | 3 | dulaccinemas.com | Dulac | — |
| Studio des Ursulines | 5e | 1 | studiodesursulines.com | CineOffice | ✅ |
| Studio Galande | 5e | 1 | studiogalande.fr | Monnaie Services (Erakys) ✔ | — |
| Arlequin | 6e | 3 | dulaccinemas.com | Dulac | — |
| Christine Cinéma Club | 6e | 2 | pariscinemaclub.com | Module de réservation Cotecine ✔ | — |
| Les 3 Luxembourg | 6e | 3 | lestroisluxembourg.com | Webedia | — |
| Lucernaire | 6e | 3 | lucernaire.fr | Module de réservation Cotecine ✔ | — |
| Nouvel Odéon | 6e | 1 | nouvelodeon.com | Webedia | — |
| Saint-André des Arts | 6e | 3 | cinemasaintandre.com | CineOffice | ✅ |
| Le Saint-Germain-des-Prés | 6e | 1 | lesaintgermaindespres.com | Webedia | — |
| Le Balzac | 8e | 3 | cinemabalzac.com | Cotecine ✔ | ✅ |
| Élysées Lincoln (Multiciné) | 8e | 3 | multicine.fr | Webedia | partiel |
| 5 Caumartin (Multiciné) | 9e | 5 | multicine.fr | Webedia | partiel |
| Max Linder Panorama | 9e | 1 | maxlinder.com | Webedia | — |
| L'Archipel | 10e | 2 | larchipelcinema.com | Cotecine ✔ | — |
| Le Brady | 10e | 3 | lebrady.fr | Webedia | — |
| Le Louxor | 10e | 3 | cinemalouxor.fr | Webedia | partiel |
| Majestic Bastille | 11e | 2 | dulaccinemas.com | Dulac | — |
| Escurial | 13e | 2 | dulaccinemas.com | Dulac | — |
| L'Entrepôt | 14e | 3 | cinemalentrepot.fr | Cotecine ✔ | ✅ |
| 7 Parnassiens (Multiciné) | 14e | 7 | multicine.fr | Webedia | partiel |
| Chaplin Saint-Lambert | 15e | ? | chaplin-saint-lambert.fr | domaine inexistant (DNS) ✗ | partiel |
| Majestic Passy | 16e | 3 | dulaccinemas.com | Dulac | — |
| Cinéma des Cinéastes | 17e | 3 | cinema-des-cineastes.fr | HTML maison ✔ | — |
| Club de l'Étoile | 17e | 1 | clubdeletoile.fr | HTML maison ✔ (événements) | — |
| Mac-Mahon | 17e | 1 | cinemamacmahon.com | domaine inexistant (DNS) ✗ | — |
| Le CiNey | 18e | 2 | leciney.com | CineOffice | — |
| Studio 28 | 18e | 1 | cinema-studio28.fr | WordPress (agenda MEC) ✔ | — |

✅ = séances présentes dans l'open data SCARE · partiel = quelques séances seulement

## À décider plus tard (hors réseau CIP)

Lieux à intégrer éventuellement : Cinémathèque française (12e), Forum des images (1er), Fondation Jérôme Seydoux-Pathé (13e), La Clef Revival (5e), Grand Rex (2e). Leur statut et leur source de données restent à vérifier.

## Pilote proposé

4 cinémas pour valider l'architecture sur les 3 grandes plateformes :

1. **Le Champo** — CineOffice
2. **Grand Action** — CineOffice (vérifie qu'un scraper sert pour plusieurs salles)
3. **Le Louxor** — Webedia / Boxoffice
4. **Reflet Médicis** — Dulac

Une fois le pilote validé, l'extension aux 22 salles de ces plateformes demande surtout de la configuration.

### Résultat du pilote (23/11/2026)

Les 4 sources fonctionnent sans navigateur (voir le [README](../README.md)). Pour les plateformes, la technique réellement retenue diffère de l'hypothèse de départ :

- **Webedia** : chaque site sert un relais public `/api/gatsby-source-boxofficeapi/` → il suffit de connaître le `theaterId` (Louxor : `W7510`).
- **Dulac** : API Drupal publique, filtrable par cinéma (5 identifiants connus).
- **CineOffice** : l'API de billetterie exige un jeton. On ne l'utilise pas, donc pas de scraper générique pour le moment. Grand Action publie heureusement sa grille sur son propre site WordPress ; le Champo passe par l'open data, dont la couverture est limitée.

### État au 23/11/2026 (soir)

26 salles collectées (✔). Restent (✗) : Christine et Écoles Cinéma Club, Filmothèque, Lucernaire, Archipel ; Mac-Mahon et Chaplin Saint-Lambert ont un domaine qui ne résout plus.

### Mise à jour

31 salles collectées. Seuls Mac-Mahon et Chaplin Saint-Lambert manquent (domaines qui ne résolvent plus). Christine, Écoles, Filmothèque et Lucernaire passent par le module de réservation Cotecine (lecture des listes du formulaire, sans réserver) : titres seulement, fiches films à compléter depuis leurs sites.

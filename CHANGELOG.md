# Changelog

Toutes les modifications notables du projet sont consignées dans ce fichier.

Le format suit [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/) et le projet respecte le [versionnage sémantique](https://semver.org/lang/fr/).

## [Unreleased]

### Added

- Page « Historique des exécutions » de l'espace administration : liste des exécutions sauvegardées, puis pour chacune les règles utilisées, le résultat et un bouton pour la rejouer à l'identique. La page « Simulation » enregistre chaque lancement par défaut ; décocher « Enregistrer dans l'historique » fait un simple essai.
- Exécutions sauvegardées et rejouables : `POST /api/executions` lance une affectation et garde une copie de la configuration, des données d'entrée, des seeds et des résultats ; `GET /api/executions` et `GET /api/executions/{id}` les relisent ; `POST /api/executions/{id}/replay` refait le calcul sur cette copie et indique si le résultat est identique.
- Pages « Destinations » et fiche d'une destination dans l'espace étudiant : filtres (université ou ville, pays, score d'anglais, GPA, places) gardés dans l'adresse, tableau paginé, conditions d'accès et source de chaque destination, et bouton pour ajouter la destination à ses vœux.
- Page « Mes vœux » de l'espace étudiant : voir ses vœux, en ajouter, en retirer et les réordonner avec des boutons « Monter » et « Descendre » utilisables au clavier, puis les enregistrer. Chaque changement est annoncé aux lecteurs d'écran, et une erreur du serveur s'affiche sous le vœu concerné.
- Filtres du catalogue sur `GET /api/destinations` : pays (`country`), recherche dans le nom ou la ville (`q`), score d'anglais (`englishScore`), GPA (`gpa`) et nombre de places minimum (`minSeats`). Ils se combinent et `total` compte les résultats filtrés.
- Route `GET /api/destinations/{id}` : détail d'une destination, 404 si elle n'existe pas.
- Route `GET /api/destinations/countries` : les pays du catalogue, pour le filtre.
- Page « Mes vœux » de l'espace étudiant : voir ses vœux, en ajouter, en retirer et les réordonner avec des boutons « Monter » et « Descendre » utilisables au clavier, puis les enregistrer. Chaque changement est annoncé aux lecteurs d'écran, et une erreur du serveur s'affiche sous le vœu concerné.
- Routes étudiant `GET /api/me/wishes` et `PUT /api/me/wishes` : lire et enregistrer ses 5 vœux ordonnés (au plus 5, sans doublon, destinations du catalogue), avec un message d'erreur par position. Un étudiant ne lit et ne modifie que ses propres vœux.
- Second algorithme d'affectation, `min-cost` : affectation à coût minimal, qui place le plus d'étudiants possible avec la somme des rangs de vœux la plus basse. L'algorithme se choisit pour chaque configuration dans la page « Critères », et peut être remplacé pour une seule simulation dans la page « Simulation » (champ `algorithm` de `POST /api/simulations`), qui indique alors qu'il n'y a pas de déroulé par tours.

## [0.3.0] - 2026-12-14

Version du Suivi 3 : espace d'administration (connexion, étudiants, simulation, données générées) et routes d'API associées.

### Added

- Page « Critères » de l'espace administration : modifier les critères d'une configuration (poids, diviseur, seuil, ajout et retrait, ordre de départage), sans toucher au code.
- Route d'administration `GET /api/attributes` : liste les attributs, pour choisir un critère.
- Routes d'administration `POST /api/attributes` (créer un attribut et générer ses valeurs) et `PATCH /api/attributes/{clé}` (renommer). La génération d'un attribut utilise la seed globale stockée, et non plus la constante de départ.
- Section « Attributs » de la page « Critères » : créer et renommer un attribut.
- Page « Données générées » de l'espace administration : changer la seed globale et la seed de chaque champ, et régénérer les données sans relancer le seed (ADR 0010).
- Route d'administration `POST /api/generation/regenerate` : régénère toutes les données ou certains champs avec de nouvelles seeds, sans détruire comptes ni sessions (ADR 0010).
- Route d'administration `GET /api/generation` : seed globale et seed utilisée par chaque champ généré. Les seeds sont enregistrées en base (ADR 0010).
- La simulation renvoie le déroulé de l'affectation tour par tour : résumé de chaque tour et parcours de chaque étudiant (retenu, refusé, évincé).
- Page « Simulation » : tableau du déroulé tour par tour et parcours dépliable de chaque étudiant (retenu, refusé, évincé).
- Page « Simulation » de l'espace administration : lancement de l'affectation avec la configuration par défaut, statistiques, affectation de chaque étudiant avec son statut écrit en toutes lettres, et filtre par statut.
- Page « Étudiants » de l'espace administration : attributs, cinq vœux traduits en noms de destinations, recherche et pagination.
- Connexion de l'espace administration, déconnexion, garde de route par rôle et tests du frontend (Vitest, Testing Library) lancés par `npm test` et la CI.
- Le frontend appelle l'API sur sa propre origine (`/api`) pour que le cookie de session soit envoyé en production (ADR 0009).
- Route d'administration `POST /api/simulations` qui lance une affectation avec une configuration et renvoie ses statistiques et le résultat de chaque étudiant.
- Route d'administration `GET /api/students` qui liste les étudiants, leurs attributs et leurs vœux ordonnés.
- Route `GET /api/destinations` qui liste le catalogue, trié par nom et paginé.
- Routes d'administration pour lister, créer, remplacer une configuration et modifier un critère (poids, diviseur, seuil).

### Fixed

- Déploiement de l'API sur Vercel : le framework `nestjs` est déclaré dans `backend/vercel.json`. L'API était publiée comme un site statique et répondait 404.

## [0.2.0] - 2026-12-11

Version du Suivi 2 : cœur technique (générateur, moteur de règles, Gale-Shapley), authentification et déploiement continu.

### Added

- Socle frontend étudiant avec navigation, layout, client API et tokens graphiques provisoires.
- Vérification de santé de l'API backend et lint/build du frontend en CI.
- Lancement local du frontend, du backend et de PostgreSQL avec Docker Compose à la racine.
- Frontend, API et PostgreSQL liés à l'interface locale uniquement ; frontend par défaut sur le port 5173.
- Configuration Neon avec URLs poolée et directe, migrations TypeORM sur la connexion directe et scripts racine de build/lancement.
- Préparation du déploiement Vercel du frontend et de l'API NestJS avec exécution séparée des migrations.
- Déploiement continu de l'API puis du frontend sur Vercel par la CLI Vercel depuis GitHub Actions à chaque merge sur `main` (ADR 0008).
- Documentation de l’installation et du lancement du backend sur Neon.
- Base PostgreSQL locale avec Docker Compose.
- Connexion du backend à PostgreSQL avec TypeORM et migrations.
- Entité `Destination` et sa migration.
- Entités `Student` (attributs en `jsonb`) et `Wish`, et leur migration.
- Entités `Attribute`, `Configuration` et `Criterion` du moteur de règles, et leur migration.
- Algorithme de Gale-Shapley, proposé par les étudiants.
- Détection des paires bloquantes pour vérifier la stabilité d'une affectation.
- Calcul du score, des éliminations par seuil et du départage des étudiants.
- Validation de la configuration des critères et des données des étudiants avant calcul.
- Générateur reproductible des étudiants et de leurs 5 vœux, avec une seed par attribut.
- Données des 50 destinations réelles (nom, ville, pays, coordonnées), sourcées sur Wikidata.
- Conditions d'accès fictives des destinations (places, GPA et score d'anglais minimum), selon trois niveaux de sélectivité.
- Commande `npm run seed` qui charge les destinations et les 1 000 étudiants générés dans la base, en local comme en ligne.
- Ajout d'un critère sans modifier le code : définition et génération d'un attribut, ajout du critère avec contrôle côté serveur, relance de l'affectation avec Gale-Shapley.
- Spécification OpenAPI cible de l'API (`docs/openapi.yaml`) : routes, permissions, format des erreurs et exemples.
- Séparation dev et prod avec Docker Compose : PostgreSQL local et frontend dans le fichier override (dev), base externe via `DATABASE_URL` en prod, image backend de production multi-stage.
- Authentification par session (cookie `HttpOnly`) et rôles étudiant et administrateur : connexion, déconnexion, compte connecté, garde globale et décorateur `@Roles`. Le seed crée un compte par étudiant et un compte administrateur.
- Configuration par défaut créée par le seed (exemple de `docs/rules-engine.md`), pour lancer une affectation sans attendre l'écran d'administration.

### Changed

- `GET /api/database/migrations` est réservée aux administrateurs.

## [0.1.0] - 2026-11-10

Version du Suivi 1 : socle du dépôt, backend initial et documentation.

### Added

- Modèles de pull request et d'issues.
- Backend NestJS initial (scaffold), avec linter, formateur et tests.
- CI GitHub Actions : lint, formatage, tests unitaires et de bout en bout du backend.
- CD GitHub Actions : copie du dépôt vers le dépôt de rendu à chaque merge sur `main`.
- ADR du socle technique : base de données, backend, ORM.
- ADR du moteur de règles.
- ADR de la stratégie de branches, guide de contribution et changelog.
- README, licence MIT, code de conduite et `.env.example`.
- Documentation d'architecture et arborescence du dépôt.
- Documentation technique v1 : modèle de données, moteur de règles, données, exploitation.

[Unreleased]: https://github.com/skl1017/inter-mobility/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/skl1017/inter-mobility/releases/tag/v0.1.0

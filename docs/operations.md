# Exploitation

> **Version 1 (Suivi 1).** Configuration et pipeline actuels. Le déploiement complet est attendu au Suivi 4.

## Configuration

Les variables d'environnement sont lues dans `backend/.env`, créé à partir de [.env.example](../.env.example). Le fichier `.env` n'est jamais commité.

| Variable | Rôle | Exemple |
| --- | --- | --- |
| `PORT` | Port d'écoute de l'API | `3000` |
| `POSTGRES_USER` | Utilisateur de la base locale (Docker Compose) | `postgres` |
| `POSTGRES_PASSWORD` | Mot de passe de la base locale (Docker Compose) | `postgres` |
| `POSTGRES_DB` | Nom de la base locale (Docker Compose) | `inter_mobility` |
| `DATABASE_URL` | Connexion à PostgreSQL | `postgresql://postgres:postgres@localhost:5432/inter_mobility` |

Les secrets du pipeline (clés, mots de passe) sont dans les **secrets GitHub**, jamais dans le code. Les variables préfixées `VITE_` du frontend sont visibles dans le navigateur : elles ne contiennent jamais de secret.

## Base de données

En local, `docker compose up -d` (à la racine) lance PostgreSQL 17 dans un conteneur, avec les identifiants de `backend/.env` et un volume nommé pour garder les données. La base en ligne est hébergée à part.

| Environnement | Création des tables | Pourquoi |
| --- | --- | --- |
| Local | `synchronize: true` | Tables créées et mises à jour automatiquement |
| En ligne | Migrations | `synchronize` peut supprimer une colonne et ses données sans prévenir ; les migrations sont relues et appliquées de façon contrôlée |
Les tables sont créées par des **migrations** (`backend/src/database/migrations/`), en local comme en ligne : `synchronize` peut supprimer une colonne et ses données sans prévenir, alors qu'une migration est relue en PR et appliquée de façon contrôlée. Un seul mécanisme évite aussi que la base locale diverge de la base en ligne.

Les migrations en attente sont appliquées au démarrage du backend (`migrationsRun`). Commandes (dans `backend/`) :

| Commande | Rôle |
| --- | --- |
| `npm run migration:generate -- src/database/migrations/<Nom>` | Génère une migration à partir de l'écart entre les entités et la base |
| `npm run migration:run` | Applique les migrations en attente |
| `npm run migration:revert` | Annule la dernière migration appliquée |

Les tests utilisent PGlite, un PostgreSQL embarqué dans le processus : ils appliquent les vraies migrations sans Docker ni réseau.

## Intégration continue (CI)

Fichier : `.github/workflows/CI.yaml`. Déclenchée par les PR vers `dev` et vers `main`, et par les push sur `main`.

À venir : rendre ses jobs obligatoires dans les rulesets des branches. Tant que ce n'est pas fait, une PR dont la CI échoue reste techniquement mergeable.

| Job | Étapes |
| --- | --- |
| Backend - Lint | `npm ci`, linter (`npm run lint`), vérification du formatage (Prettier) |
| Backend - Tests | `npm ci`, tests unitaires (`npm test`), tests de bout en bout (`npm run test:e2e`) |

Les jobs tournent sur Ubuntu avec Node.js 24. Des jobs équivalents seront ajoutés pour le frontend.

## Déploiement continu (CD)

Fichier : `.github/workflows/CD.yaml`. Déclenché par un push sur `main`, c'est-à-dire un merge, jamais par l'ouverture d'une PR.

Étape actuelle : **copie du dépôt** vers le dépôt de rendu de l'école (miroir), avec une clé SSH stockée dans le secret `GIT_SSH_PRIVATE_KEY`.

À venir : déploiement sur un hébergeur (choix à faire et à justifier dans un ADR).

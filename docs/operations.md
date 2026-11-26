# Exploitation

> **Version 1 (Suivi 1).** Configuration et pipeline actuels. Le déploiement complet est attendu au Suivi 4.

## Configuration

Hors Docker, le backend lit les variables de `backend/.env`, créé à partir de
[.env.example](../.env.example). Avec Docker Compose, les paramètres de la base
locale sont injectés dans le conteneur backend ; aucun fichier `.env` n'est
nécessaire pour lancer la stack locale. Le fichier `backend/.env` n'est jamais
commité.

| Variable                | Rôle                                                      | Exemple                       |
| ----------------------- | --------------------------------------------------------- | ----------------------------- |
| `PORT`                  | Port d'écoute de l'API                                    | `3000`                        |
| `POSTGRES_USER`         | Utilisateur de la base locale (Docker Compose)            | `postgres`                    |
| `POSTGRES_PASSWORD`     | Mot de passe de la base locale (Docker Compose)           | `postgres`                    |
| `POSTGRES_DB`           | Nom de la base locale (Docker Compose)                    | `inter_mobility`              |
| `DATABASE_URL_POOLED`   | Connexion PostgreSQL poolée pour les requêtes de l'API    | Connexion Neon avec `-pooler` |
| `DATABASE_URL_UNPOOLED` | Connexion PostgreSQL directe pour les migrations          | Connexion Neon sans `-pooler` |
| `DATABASE_URL`          | Repli si l'URL poolée ou directe dédiée n'est pas définie | Connexion fournie par Neon    |
| `FRONTEND_URL`          | Origine autorisée par CORS pour l'API                     | `https://<domaine-frontend>`  |
| `VITE_API_BASE_URL`     | URL publique de l'API intégrée au build du frontend       | `https://<domaine-api>/api`   |

Les secrets du pipeline (clés, mots de passe) sont dans les **secrets GitHub**, jamais dans le code. Les variables préfixées `VITE_` du frontend sont visibles dans le navigateur : elles ne contiennent jamais de secret.

## Lancement local

À la racine du dépôt, `docker compose up --build` démarre PostgreSQL 17,
l'API NestJS et le frontend Vite. Les migrations sont appliquées au démarrage
du backend. Le frontend est disponible sur `http://localhost:5173`, l'API sur
`http://localhost:3000` et PostgreSQL sur `localhost:5432`. Les ports publiés
sont liés à l'interface loopback `127.0.0.1` et ne sont donc pas exposés aux
autres machines du réseau.

Le port frontend hôte est configurable avec `FRONTEND_PORT` (valeur par défaut :
`5173`). Vite écoute sur toutes les interfaces uniquement à l'intérieur du
conteneur afin que Docker puisse relayer les requêtes ; seul `127.0.0.1:5173`
est publié sur la machine hôte. Son adresse réseau interne n'est pas affichée.

Les sources backend et frontend sont montées dans les conteneurs pour le
rechargement à chaud. Les dépendances restent dans des volumes Docker dédiés.
Les données de la base persistent dans le volume `postgres-data`. Pour arrêter
les services sans effacer ces données : `docker compose down`. Pour tout
supprimer, y compris les données PostgreSQL : `docker compose down -v`.

Les identifiants PostgreSQL par défaut conviennent uniquement au développement.
Ils peuvent être remplacés avec `POSTGRES_USER`, `POSTGRES_PASSWORD` et
`POSTGRES_DB`. La base en ligne est hébergée à part.

| Environnement | Création des tables | Pourquoi                                                    |
| ------------- | ------------------- | ----------------------------------------------------------- |
| Local         | Migrations          | Mêmes migrations qu'en ligne pour éviter les divergences    |
| En ligne      | Migrations          | Les migrations sont relues et appliquées de façon contrôlée |

Les tables sont créées par des **migrations**
(`backend/src/database/migrations/`) en local comme en ligne :
`synchronize` peut supprimer une colonne et ses données sans prévenir, alors
qu'une migration est relue en PR et appliquée de façon contrôlée.

Les tables sont créées par des **migrations**
(`backend/src/database/migrations/`) en local comme en ligne :
`synchronize` peut supprimer une colonne et ses données sans prévenir, alors
qu'une migration est relue en PR et appliquée de façon contrôlée.

Les tables sont créées par les migrations versionnées de
`backend/src/database/migrations/` ; `synchronize` reste désactivé.

En local, les migrations en attente sont appliquées au démarrage du backend
avec `DATABASE_URL_UNPOOLED`. Sur Vercel, elles sont appliquées par la commande
de build de l'API avec cette même URL directe. Commandes (dans `backend/`) :

| Commande                                                      | Rôle                                                                  |
| ------------------------------------------------------------- | --------------------------------------------------------------------- |
| `npm run migration:generate -- src/database/migrations/<Nom>` | Génère une migration à partir de l'écart entre les entités et la base |
| `npm run migration:run`                                       | Applique les migrations en attente                                    |
| `npm run migration:revert`                                    | Annule la dernière migration appliquée                                |

Pour vérifier l'historique de la base utilisée par l'API, appeler
`GET /api/database/migrations`. La réponse contient les migrations appliquées
avec leur identifiant, leur horodatage et leur nom.

Les tests utilisent PGlite, un PostgreSQL embarqué dans le processus : ils appliquent les vraies migrations sans Docker ni réseau.

## Déploiement sur Vercel

Le dépôt se déploie comme deux projets Vercel reliés au même dépôt Git. Dans
Vercel, créer un projet pour chaque répertoire en définissant son **Root
Directory** :

| Projet   | Répertoire racine | Configuration                                                                                               |
| -------- | ----------------- | ----------------------------------------------------------------------------------------------------------- |
| Frontend | `frontend`        | Vite construit les fichiers statiques ; `frontend/vercel.json` redirige les routes SPA vers `index.html`.   |
| API      | `backend`         | Runtime Node.js 24 ; `backend/vercel.json` construit l'API et applique les migrations avant le déploiement. |

Activer l'accès aux variables système Vercel dans les paramètres des deux
projets. `VERCEL=1` permet au frontend d'exiger sa variable d'API et au backend
de distinguer le runtime Vercel.

Variables à définir dans les paramètres Vercel, pour Preview et Production :

- **API** : `DATABASE_URL_POOLED` (nom d'hôte Neon avec `-pooler`),
  `DATABASE_URL_UNPOOLED` (sans `-pooler`) et `FRONTEND_URL` (origine exacte
  autorisée, sans chemin ni slash final).
- **Frontend** : `VITE_API_BASE_URL` avec l'origine de l'API suivie de `/api`.
  Cette variable est intégrée au bundle au moment du build ; le build échoue
  si elle manque sur Vercel.

Configurer les URLs Preview et Production pour viser des branches Neon
distinctes. Pour Preview, définir les origines frontend/API correspondantes
dans les variables d'environnement, idéalement avec des domaines de branche
stables. Les migrations sont appliquées pendant le build de l'API avec
`DATABASE_URL_UNPOOLED`, pas au démarrage des fonctions. Le runtime Vercel
réutilise l'application NestJS par instance et attache son pool PostgreSQL au
cycle de vie des fonctions. La variable système `VERCEL` empêche le backend
de relancer les migrations au démarrage. Les fonctions utilisent
`DATABASE_URL_POOLED`.

Le déploiement distant n'est pas automatisé depuis le dépôt : il faut relier
les deux projets dans Vercel et y configurer les variables ci-dessus. Docker
Compose reste prévu pour le développement local.

## Intégration continue (CI)

Fichier : `.github/workflows/CI.yaml`. Déclenchée par les PR vers `dev` et vers `main`, et par les push sur `main`.

À venir : rendre ses jobs obligatoires dans les rulesets des branches. Tant que ce n'est pas fait, une PR dont la CI échoue reste techniquement mergeable.

| Job                       | Étapes                                                                             |
| ------------------------- | ---------------------------------------------------------------------------------- |
| Frontend - Lint and build | `npm ci`, linter (`npm run lint`), build (`npm run build`)                         |
| Backend - Lint            | `npm ci`, linter (`npm run lint`), vérification du formatage (Prettier)            |
| Backend - Tests           | `npm ci`, tests unitaires (`npm test`), tests de bout en bout (`npm run test:e2e`) |

Les jobs tournent sur Ubuntu avec Node.js 24.

## Déploiement continu (CD)

Fichier : `.github/workflows/CD.yaml`. Déclenché par un push sur `main`, c'est-à-dire un merge, jamais par l'ouverture d'une PR.

Étape actuelle : **copie du dépôt** vers le dépôt de rendu de l'école (miroir), avec une clé SSH stockée dans le secret `GIT_SSH_PRIVATE_KEY`.

À venir : déploiement sur un hébergeur (choix à faire et à justifier dans un ADR).

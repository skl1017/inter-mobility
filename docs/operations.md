# Exploitation

> **Version 1 (Suivi 1).** Configuration et pipeline actuels. Le déploiement complet est attendu au Suivi 4.

## Configuration

Hors Docker, le backend lit les variables de `backend/.env`, créé à partir de
[.env.example](../.env.example). Avec Docker Compose, les paramètres de la base
locale sont injectés dans le conteneur backend ; aucun fichier `.env` n'est
nécessaire pour lancer la stack locale. Le fichier `backend/.env` n'est jamais
commité.

| Variable | Rôle | Exemple |
| --- | --- | --- |
| `PORT` | Port d'écoute de l'API | `3000` |
| `POSTGRES_USER` | Utilisateur de la base locale (Docker Compose) | `postgres` |
| `POSTGRES_PASSWORD` | Mot de passe de la base locale (Docker Compose) | `postgres` |
| `POSTGRES_DB` | Nom de la base locale (Docker Compose) | `inter_mobility` |
| `DATABASE_URL` | Connexion PostgreSQL poolée pour l'API | Connexion fournie par Neon |
| `DATABASE_URL_UNPOOLED` | Connexion PostgreSQL directe pour les migrations | Connexion fournie par Neon |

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

### Dev et prod avec Docker Compose

La configuration est répartie en trois fichiers :

| Fichier | Rôle |
| --- | --- |
| `docker-compose.yml` | Commun : le backend, sans base de données |
| `docker-compose.override.yml` | Dev, chargé automatiquement : PostgreSQL local, sources montées, rechargement à chaud, frontend |
| `docker-compose.prod.yml` | Prod, chargé explicitement : image compilée, redémarrage automatique, `DATABASE_URL` obligatoire |

La base dépend de l'environnement : un conteneur PostgreSQL en dev, une base
hébergée (Neon) en prod. Le backend ne connaît que `DATABASE_URL`.

Le `Dockerfile` du backend a deux cibles : `dev` (`npm run start:dev`) et
`prod` (code compilé et dépendances de production uniquement, `node dist/main`).

| Besoin | Commande |
| --- | --- |
| Dev complet | `docker compose up --build` |
| Dev, backend et PostgreSQL seulement | `docker compose up backend` |
| PostgreSQL seul (backend lancé hors Docker) | `docker compose up postgres` |
| Prod | `docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build -d` |
| Voir la configuration fusionnée | remplacer `up ...` par `config` |

Les services `postgres` et `frontend` n'existent qu'en dev. En prod,
`DATABASE_URL` (et si besoin `DATABASE_URL_UNPOOLED`) est lue dans
l'environnement ou dans le `.env` à la racine ; le lancement échoue si elle
est absente.

### Remplir la base depuis le conteneur

Le seed vide puis recharge les destinations, les étudiants et les vœux.

| Environnement | Commande |
| --- | --- |
| Dev | `docker compose exec backend npm run seed` |
| Prod | `docker compose -f docker-compose.yml -f docker-compose.prod.yml exec backend node dist/database/seed/cli.js` |

En prod, l'image ne contient pas la CLI Nest (dépendance de dev) : on lance
directement le script déjà compilé.

Les identifiants PostgreSQL par défaut conviennent uniquement au développement.
Ils peuvent être remplacés avec `POSTGRES_USER`, `POSTGRES_PASSWORD` et
`POSTGRES_DB`. La base en ligne est hébergée à part.

| Environnement | Création des tables | Pourquoi |
| --- | --- | --- |
| Local | Migrations | Mêmes migrations qu'en ligne pour éviter les divergences |
| En ligne | Migrations | Les migrations sont relues et appliquées de façon contrôlée |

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

Les migrations en attente sont appliquées au démarrage du backend avec
`DATABASE_URL_UNPOOLED`. Commandes (dans `backend/`) :

| Commande | Rôle |
| --- | --- |
| `npm run migration:generate -- src/database/migrations/<Nom>` | Génère une migration à partir de l'écart entre les entités et la base |
| `npm run migration:run` | Applique les migrations en attente |
| `npm run migration:revert` | Annule la dernière migration appliquée |

Pour vérifier l'historique de la base utilisée par l'API, appeler
`GET /api/database/migrations`. La réponse contient les migrations appliquées
avec leur identifiant, leur horodatage et leur nom.

Les tests utilisent PGlite, un PostgreSQL embarqué dans le processus : ils appliquent les vraies migrations sans Docker ni réseau.

## Remplissage de la base (seed)

Dans `backend/`, `npm run seed` applique les migrations en attente, puis charge
les 50 destinations de `src/database/seed/destinations.json` et génère les
1 000 étudiants avec leurs 5 vœux (seed `42`). La commande utilise
`DATABASE_URL_UNPOOLED`, sinon `DATABASE_URL` : la même commande remplit la base
locale ou la base en ligne selon l'URL fournie.

- Les destinations, étudiants et vœux existants sont **remplacés**, dans une
  seule transaction : relancer la commande redonne exactement la même base.
- Les attributs sont **conservés** : les attributs initiaux sont ajoutés s'ils
  manquent, et un attribut ajouté par l'administration reçoit lui aussi ses
  valeurs générées.

Avec Docker Compose, lancer la commande depuis la machine hôte, une fois
PostgreSQL démarré :

```bash
cd backend
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/inter_mobility npm run seed
```

## Intégration continue (CI)

Fichier : `.github/workflows/CI.yaml`. Déclenchée par les PR vers `dev` et vers `main`, et par les push sur `main`.

À venir : rendre ses jobs obligatoires dans les rulesets des branches. Tant que ce n'est pas fait, une PR dont la CI échoue reste techniquement mergeable.

| Job | Étapes |
| --- | --- |
| Frontend - Lint and build | `npm ci`, linter (`npm run lint`), build (`npm run build`) |
| Backend - Lint | `npm ci`, linter (`npm run lint`), vérification du formatage (Prettier) |
| Backend - Tests | `npm ci`, tests unitaires (`npm test`), tests de bout en bout (`npm run test:e2e`) |

Les jobs tournent sur Ubuntu avec Node.js 24.

## Déploiement continu (CD)

Fichier : `.github/workflows/CD.yaml`. Déclenché par un push sur `main`, c'est-à-dire un merge, jamais par l'ouverture d'une PR.

Étape actuelle : **copie du dépôt** vers le dépôt de rendu de l'école (miroir), avec une clé SSH stockée dans le secret `GIT_SSH_PRIVATE_KEY`.

À venir : déploiement sur un hébergeur (choix à faire et à justifier dans un ADR).

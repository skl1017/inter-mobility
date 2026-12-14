# Exploitation

> **Version 2 (Suivi 2).** Configuration, pipeline CI et déploiement continu sur Vercel.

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
| `SEED_STUDENT_PASSWORD` | Mot de passe commun des comptes étudiants, posé par le seed | `etudiant-local` (en local seulement) |
| `SEED_ADMIN_PASSWORD`   | Mot de passe du compte administrateur, posé par le seed | `admin-local` (en local seulement) |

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

Le seed vide puis recharge les destinations, les étudiants, les vœux et les
comptes. Il lit les mots de passe dans `SEED_STUDENT_PASSWORD` et
`SEED_ADMIN_PASSWORD` : en dev, depuis `backend/.env` (monté dans le
conteneur) ; en prod, depuis l'environnement de la machine, transmis par `-e`.

| Environnement | Commande |
| --- | --- |
| Dev | `docker compose exec backend npm run seed` |
| Prod | `docker compose -f docker-compose.yml -f docker-compose.prod.yml exec -e SEED_STUDENT_PASSWORD -e SEED_ADMIN_PASSWORD backend node dist/database/seed/cli.js` |

En prod, l'image ne contient pas la CLI Nest (dépendance de dev) : on lance
directement le script déjà compilé.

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

En local, les migrations en attente sont appliquées au démarrage du backend
avec `DATABASE_URL_UNPOOLED`. Sur Vercel, elles sont appliquées par la commande
de build de l'API avec cette même URL directe. Commandes (dans `backend/`) :

| Commande                                                      | Rôle                                                                  |
| ------------------------------------------------------------- | --------------------------------------------------------------------- |
| `npm run migration:generate -- src/database/migrations/<Nom>` | Génère une migration à partir de l'écart entre les entités et la base |
| `npm run migration:run`                                       | Applique les migrations en attente                                    |
| `npm run migration:revert`                                    | Annule la dernière migration appliquée                                |

Pour vérifier l'historique de la base utilisée par l'API, appeler
`GET /api/database/migrations` connecté en administrateur. La réponse contient
les migrations appliquées avec leur identifiant, leur horodatage et leur nom.

Les tests utilisent PGlite, un PostgreSQL embarqué dans le processus : ils appliquent les vraies migrations sans Docker ni réseau.

## Déploiement sur Vercel

Le dépôt se déploie comme deux projets Vercel, un par répertoire. Ils ne sont
pas reliés au dépôt Git : c'est GitHub Actions qui les déploie (voir
[Déploiement continu](#déploiement-continu-cd) et l'[ADR 0008](adr/0008-deploiement-continu-cli-vercel.md)).
Pour créer un projet, lancer `npx vercel link` dans son répertoire ; le dossier
`.vercel/` ainsi créé est ignoré par Git.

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

Docker Compose reste prévu pour le développement local.

## Remplissage de la base (seed)

Dans `backend/`, `npm run seed` applique les migrations en attente, puis charge
les 50 destinations de `src/database/seed/destinations.json` et génère les
1 000 étudiants avec leurs 5 vœux (seed `42`). La commande utilise
`DATABASE_URL_UNPOOLED`, sinon `DATABASE_URL` : la même commande remplit la base
locale ou la base en ligne selon l'URL fournie.

- La seed utilisée est enregistrée en base, et les seeds propres des champs sont effacées : le seed remet tout à la seed `42`.
- Pour changer les données **sans** détruire les comptes ni les sessions, utiliser la régénération de l'API (`POST /api/generation/regenerate`, voir [Données](data.md#changer-les-seeds-en-direct)). Le seed reste la remise à zéro complète.
- Les destinations, étudiants, vœux et comptes existants sont **remplacés**,
  dans une seule transaction : relancer la commande redonne exactement la même
  base (seuls les hachages des mots de passe changent, à cause de leur sel
  aléatoire). Les sessions ouvertes sont fermées.
- Chaque étudiant reçoit un compte `etudiantN@inter-mobility.example` (N de 1
  à 1 000, comme son identifiant), avec le mot de passe
  `SEED_STUDENT_PASSWORD`. Un compte administrateur
  `admin@inter-mobility.example` est créé avec `SEED_ADMIN_PASSWORD`. La
  commande échoue si l'une de ces variables manque. Le domaine
  `.example` est réservé : aucune adresse ne reçoit de courrier.
- Les attributs sont **conservés** : les attributs initiaux sont ajoutés s'ils
  manquent, et un attribut ajouté par l'administration reçoit lui aussi ses
  valeurs générées.
- Les configurations sont **conservées** : la configuration par défaut (voir
  [Moteur de règles](rules-engine.md#configuration-par-défaut)) est ajoutée
  si elle n'existe pas.

Avec Docker Compose, lancer la commande depuis la machine hôte, une fois
PostgreSQL démarré :

```bash
cd backend
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/inter_mobility npm run seed
```

Les mots de passe sont lus dans `backend/.env` (voir `.env.example`). En ligne,
choisir des mots de passe forts et différents des valeurs d'exemple.

## Authentification

Connexion par `POST /api/auth/login` (email et mot de passe), qui pose un cookie
de session `sid` : `HttpOnly`, `SameSite=Lax`, `Secure` en production, valable
8 heures. `POST /api/auth/logout` ferme la session, `GET /api/auth/me` renvoie
le compte connecté. Les choix sont justifiés dans
l'[ADR 0007](adr/0007-authentication.md).

Toutes les routes exigent une session, sauf celles marquées `@Public()`
(connexion, `GET /api/health`). `@Roles('admin')` réserve une route aux
administrateurs : un étudiant reçoit `403`, un visiteur sans session `401`.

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

Deux workflows, déclenchés par un push (c'est-à-dire un merge), jamais par l'ouverture d'une PR :

| Fichier       | Déclencheur      | Jobs                                                                                                  |
| ------------- | ---------------- | ----------------------------------------------------------------------------------------------------- |
| `CD.yaml`     | push sur `main`  | `mirror` : copie du dépôt vers le dépôt de rendu de l'école, avec la clé SSH du secret `GIT_SSH_PRIVATE_KEY` |
| `deploy.yaml` | push sur `main` | Deploy API to Vercel, puis Deploy frontend to Vercel                                                  |

Chaque job de `deploy.yaml` lance `vercel pull`, `vercel build --prod` (build et, pour l'API, migrations) et `vercel deploy --prebuilt --prod` : la production suit `main`. `dev` n'est pas déployée ([ADR 0008](adr/0008-deploiement-continu-cli-vercel.md)).

L'API est déployée avant le frontend, car son build applique les migrations de la base.

Secrets GitHub nécessaires (Settings → Secrets and variables → Actions) :

| Secret                       | Valeur                                                                     |
| ---------------------------- | -------------------------------------------------------------------------- |
| `VERCEL_TOKEN`               | Jeton créé dans Vercel (Account Settings → Tokens)                         |
| `VERCEL_ORG_ID`              | `orgId` de `backend/.vercel/project.json` (identique pour les deux projets) |
| `VERCEL_BACKEND_PROJECT_ID`  | `projectId` de `backend/.vercel/project.json`                              |
| `VERCEL_FRONTEND_PROJECT_ID` | `projectId` de `frontend/.vercel/project.json`                             |

Les variables de l'application (connexions Neon, URLs) restent dans les projets Vercel, voir [Déploiement sur Vercel](#déploiement-sur-vercel).

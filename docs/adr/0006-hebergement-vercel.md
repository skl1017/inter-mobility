# ADR 0006 : Hébergement sur Vercel et Neon

- **Date** : 2026-11-26
- **Statut** : Accepté

## Contexte

Le projet doit héberger l'interface React et l'API NestJS tout en conservant
Neon comme base PostgreSQL. Le dépôt est un monorepo et le backend utilise
TypeORM pour les requêtes ainsi que les migrations.

## Options envisagées

### Option A : frontend et API sur Vercel

- Avantages : déploiements reliés au dépôt, prévisualisations par
  environnement et hébergement de l'API Node.js près du frontend.
- Inconvénients : l'API NestJS doit être adaptée au runtime serverless et
  les migrations doivent être séparées du démarrage des instances.

### Option B : frontend sur Vercel et API sur un hébergeur de conteneurs

- Avantages : le backend garde son fonctionnement serveur NestJS permanent et
  son image Docker.
- Inconvénients : deux plateformes à configurer et à surveiller ; CORS doit
  être configuré entre leurs domaines.

## Décision

**Option A.** Le frontend statique et l'API sont déployés comme deux projets
Vercel distincts, chacun avec son propre répertoire racine dans le monorepo.
L'API utilise le runtime Node.js et la connexion Neon poolée ; la commande de
build exécute les migrations avec la connexion directe.

## Conséquences

- Les variables de connexion Neon sont configurées dans les environnements
  Vercel, jamais dans le dépôt. Les environnements Preview et Production
  doivent utiliser les branches Neon correspondantes.
- Le backend n'exécute pas de migrations à l'initialisation des fonctions
  Vercel ; elles sont appliquées pendant le build de l'API.
- Le frontend reçoit l'URL de l'API au build via `VITE_API_BASE_URL`, et le
  backend autorise uniquement l'origine configurée dans `FRONTEND_URL`.
- Docker Compose reste le mode de développement local.

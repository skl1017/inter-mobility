# ADR 0003 : ORM : TypeORM

- **Date** : 2026-11-09
- **Statut** : Proposé

## Contexte

Le backend NestJS ([ADR 0002](0002-backend-nestjs.md)) accède à PostgreSQL avec une colonne `jsonb` d'attributs ([ADR 0001](0001-database.md)).

Le moteur de règles fait **tout son calcul en mémoire**, en TypeScript, sur 1 000 étudiants : la base stocke et relit le JSON, sans jamais filtrer sur ses clés. La puissance des requêtes JSON d'un ORM n'est donc pas un critère. Le critère décisif est la simplicité d'intégration avec NestJS.

## Options envisagées

### Option A : TypeORM

- Avantages : package officiel `@nestjs/typeorm` ; même style à décorateurs que NestJS (entités, injection des repositories) ; nombreux exemples ; migrations intégrées.
- Inconvénients : typage moins strict que Prisma ou Drizzle ; support des requêtes JSON limité (sans impact ici).

### Option B : Prisma

- Avantages : typage généré très précis, schéma lisible.
- Inconvénients : pas de package NestJS officiel ; style différent du framework (schéma à part, client généré).

### Option C : MikroORM

- Avantages : bon support des requêtes JSON, unité de travail.
- Inconvénients : moins répandu, concepts plus avancés ; son principal atout (requêtes JSON) nous est inutile.

### Option D : Drizzle

- Avantages : léger, très proche du SQL, bien typé.
- Inconvénients : demande d'être à l'aise avec le SQL, moins guidé pour un binôme qui découvre le backend.

## Décision

**Option A** : TypeORM, pour son intégration native avec NestJS. Le calcul étant fait en mémoire, ses limites sur les requêtes JSON ne nous gênent pas.

## Conséquences

- Les entités restent dans leur module (`autoLoadEntities`).
- `synchronize: true` uniquement en local ; migrations pour tout environnement en ligne.
- Le calcul en mémoire convient au volume du projet (1 000 étudiants). Limite à documenter : il ne passerait pas à une échelle beaucoup plus grande.
- La logique d'affectation, en TypeScript pur, est plus facile à tester que du SQL.

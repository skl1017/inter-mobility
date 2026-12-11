# ADR 0006 : Authentification par sessions en base

- **Date** : 2026-12-11
- **Statut** : Proposé

## Contexte

L'application a deux rôles, étudiant et administrateur (#35). Un étudiant ne doit voir et modifier que ses propres données, et seul un administrateur peut toucher aux règles et lancer des affectations. Il n'y a pas d'inscription publique : les 1 000 comptes étudiants et le compte administrateur sont créés par le seed.

Contraintes propres au projet :

- le frontend et l'API sont servis sous la même origine (proxy `/api` de Vite en local) : un cookie suffit, pas besoin d'en-tête `Authorization` ;
- la déconnexion doit vraiment fermer la session, et une session doit expirer ;
- les tests tournent sans réseau, sur PGlite ;
- projet étudiant : le moins de dépendances et de concepts possible.

## Options envisagées

### Option A : jeton JWT dans un cookie `HttpOnly`

- Avantages : rien à stocker côté serveur ; très répandu.
- Inconvénients : un jeton ne peut pas être révoqué avant son expiration, donc la déconnexion ne ferme rien côté serveur (il faudrait une liste de jetons révoqués, ce qui revient à stocker des sessions) ; une clé de signature à gérer comme secret ; une dépendance de plus.

### Option B : `express-session` avec un stockage PostgreSQL (`connect-pg-simple`)

- Avantages : solution éprouvée, sessions révocables.
- Inconvénients : deux dépendances ; le stockage crée et gère sa propre table hors de nos migrations TypeORM, et passe par sa propre connexion `pg`, ce qui complique les tests sur PGlite ; un secret de signature à gérer.

### Option C : table `sessions` gérée par nous, via TypeORM

- Avantages : sessions révocables et expirables ; la table passe par nos migrations ; testable sur PGlite comme le reste ; aucune dépendance ni secret de signature : le jeton est un aléa de 256 bits, et seule son empreinte SHA-256 est stockée.
- Inconvénients : une trentaine de lignes de code de sécurité à écrire et à tester nous-mêmes ; les sessions expirées ne sont supprimées que lorsqu'elles sont présentées.

## Décision

**Option C.** C'est la plus simple pour nos besoins : la déconnexion ferme réellement la session, tout passe par les migrations et les tests existants, sans dépendance ni secret supplémentaire.

Mots de passe hachés avec **argon2id** (paquet `argon2`, paramètres par défaut), recommandé par l'OWASP et demandé par #35.

Permissions : une **garde globale** exige une session sur toutes les routes, sauf celles marquées `@Public()` ; `@Roles('admin')` restreint au rôle administrateur. Une route oubliée est donc fermée par défaut.

## Conséquences

- Cookie `sid` : `HttpOnly` (illisible en JavaScript), `SameSite=Lax` (non envoyé par un formulaire d'un autre site), `Secure` en production, durée de 8 heures.
- Même réponse pour un email inconnu et un mauvais mot de passe, avec un temps de réponse comparable : on ne peut pas deviner quels comptes existent.
- Les mots de passe de démonstration viennent de variables d'environnement (`SEED_STUDENT_PASSWORD`, `SEED_ADMIN_PASSWORD`), jamais du code. Tous les étudiants partagent le même mot de passe : un seul hachage est calculé, sinon le seed prendrait plusieurs minutes.
- À surveiller : pas encore de limitation du nombre de tentatives de connexion (à traiter avec la revue de sécurité, #90) ; les sessions expirées non présentées restent en base jusqu'au prochain seed.

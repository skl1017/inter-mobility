# Contribuer à inter-mobility

Ce guide décrit comment installer le projet pour développer et comment proposer une modification.

## Installation pour développer

Prérequis : Node.js 24 et npm, Git, Docker avec Docker Compose.

```bash
git clone git@github.com:skl1017/inter-mobility.git
cd inter-mobility
cp .env.example backend/.env   # valeurs par défaut prêtes pour le local
docker compose up -d           # base PostgreSQL locale sur le port 5432
cd backend
npm ci
npm run start:dev   # serveur en mode développement
```

La base locale est décrite dans `docker-compose.yml` : PostgreSQL 17 (même version majeure que la base hébergée), identifiants lus dans `backend/.env`, données conservées dans le volume `postgres-data` entre deux redémarrages. `docker compose down` l'arrête ; `docker compose down -v` la supprime avec ses données. Elle sert au développement uniquement : la base en ligne est hébergée à part.

Commandes utiles (dans `backend/`) :

| Commande | Rôle |
| --- | --- |
| `npm run lint` | Linter (oxlint) |
| `npm run format` | Formatage (Prettier) |
| `npm test` | Tests unitaires (Vitest) |
| `npm run test:e2e` | Tests de bout en bout |
| `npm run migration:generate -- src/database/migrations/<Nom>` | Génère une migration après modification d'une entité |

Le frontend sera documenté ici lors de sa création.

## Branches

La stratégie est justifiée dans l'[ADR 0005](docs/adr/0005-branching-strategy.md).

- `dev` : branche par défaut, intégration du travail en cours.
- `main` : versions livrées, déployées automatiquement.
- Une branche de travail par issue, créée depuis `dev`, nommée en anglais : `feat/…`, `fix/…`, `docs/…`, `chore/…`, `test/…`, `ci/…`.
- Les spikes (explorations) vivent sur `spike/…` et ne sont jamais mergés.

`dev` et `main` sont protégées par des rulesets GitHub : pas de push direct ni de force push, une PR approuvée et des discussions résolues pour merger.

## Convention de commits

Les messages de commit sont en **anglais** et suivent [Conventional Commits](https://www.conventionalcommits.org/fr/v1.0.0/) :

```
<type>(<portée optionnelle>): <description à l'impératif>
```

| Type | Usage |
| --- | --- |
| `feat` | Nouvelle fonctionnalité |
| `fix` | Correction de bug |
| `docs` | Documentation seule |
| `test` | Ajout ou modification de tests |
| `refactor` | Restructuration sans changement de comportement |
| `chore` | Maintenance (dépendances, configuration) |
| `ci` | Pipeline CI/CD |

Exemples : `feat(rules): add threshold check`, `fix(auth): reject expired sessions`, `docs: add rules engine ADR`.

## Déroulé d'une contribution

1. **Issue** : tout travail part d'une issue (responsable, label, jalon). Taille visée : quelques heures à deux jours ; au-delà, on découpe.
2. **Branche** : créée depuis `dev`, dédiée à l'issue.
3. **Pull request** vers `dev`, reliée à son issue par `Closes #n` dans la description. Une PR = une issue.
4. **Relecture** : l'autre membre du binôme approuve la PR, toutes les discussions sont résolues et la CI est verte.
5. **Merge en squash** dans `dev` (seul mode autorisé) : la PR devient un seul commit. La branche de travail est ensuite supprimée.

À chaque suivi, `dev` est mergée dans `main` avec un **merge commit** (seul mode autorisé sur `main`) et une version est taguée (voir plus bas).

## Definition of Done

Une PR est terminée quand toute la checklist du [modèle de PR](.github/pull_request_template.md) est cochée :

- la PR est reliée à son issue ;
- le lint et les tests passent ;
- le nouveau code est couvert par des tests ;
- la documentation est à jour (`docs/`, README) ;
- l'accessibilité est vérifiée si l'interface est touchée ;
- aucun secret ni donnée personnelle réelle n'est commité ;
- le [CHANGELOG](CHANGELOG.md) est mis à jour si le changement est visible.

## Versions

Le projet suit le [versionnage sémantique](https://semver.org/lang/fr/) (`MAJEUR.MINEUR.CORRECTIF`).

| Jalon | Version |
| --- | --- |
| Suivi 1 | `0.1.0` |
| Suivi 2 | `0.2.0` |
| Suivi 3 | `0.3.0` |
| Suivi 4 (fonctionnalités gelées) | `1.0.0` |

Une correction entre deux suivis incrémente le dernier chiffre (`0.2.1`).

Pour livrer une version :

1. merger `dev` dans `main` par une PR, avec un merge commit ;
2. dans le CHANGELOG, renommer `[Unreleased]` en `[x.y.z] - AAAA-MM-JJ` et rouvrir une section `[Unreleased]` vide ;
3. taguer `main` (`git tag vx.y.z` puis `git push origin vx.y.z`) et créer la GitHub Release correspondante.

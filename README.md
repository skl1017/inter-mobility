# inter-mobility

[![CI](https://github.com/skl1017/inter-mobility/actions/workflows/CI.yaml/badge.svg)](https://github.com/skl1017/inter-mobility/actions/workflows/CI.yaml)
[![Deploy](https://github.com/skl1017/inter-mobility/actions/workflows/deploy.yaml/badge.svg?branch=main)](https://github.com/skl1017/inter-mobility/actions/workflows/deploy.yaml)

Plateforme web de **mobilité internationale** pour une école fictive : les étudiants consultent un catalogue de destinations et saisissent leurs vœux, l'administration configure les règles d'affectation et lance les affectations.

> **Projet pédagogique : partenariats fictifs.** L'école, les étudiants et les accords avec les universités sont inventés. Les destinations sont réelles, et chacune de leurs données est sourcée.

## Fonctionnalités

- Catalogue de 50 destinations réelles, sur une carte et dans une vue liste équivalente.
- 1 000 étudiants fictifs générés de façon reproductible.
- Saisie de 5 vœux ordonnés par étudiant.
- Moteur de règles configurable par l'administration : **ajouter un critère sans modifier le code**.
- Deux algorithmes d'affectation (dont Gale-Shapley) et leur comparatif chiffré.
- Résultat expliqué à chaque étudiant.

## Captures d'écran

À venir avec la première interface (Suivi 3).

## Version en ligne

- [Application](https://inter-mobility-front.vercel.app/)
- [API](https://inter-mobility-api.vercel.app/api/health)

Frontend et API hébergés sur Vercel, base PostgreSQL sur Neon. Chaque merge sur `main` met la version en ligne à jour automatiquement (voir [Exploitation](docs/operations.md#déploiement-continu-cd)).

## Prérequis

- Docker avec Docker Compose

## Installation et lancement

```bash
git clone git@github.com:skl1017/inter-mobility.git
cd inter-mobility
docker compose up --build
```

L'application est alors disponible uniquement sur [http://localhost:5173](http://localhost:5173).
L'API et PostgreSQL sont aussi publiés uniquement sur l'interface locale,
respectivement aux ports `3000` et `5432`. Compose démarre PostgreSQL, attend sa
disponibilité, lance les migrations du backend, puis démarre le frontend. Les
sources sont montées dans les conteneurs pour permettre le rechargement à chaud.

Le port frontend hôte est configurable avec `FRONTEND_PORT` (valeur par défaut :
`5173`). Les conteneurs ne sont pas publiés sur les interfaces réseau externes.

Pour arrêter les services, utiliser `Ctrl+C`, puis `docker compose down`. Les
données PostgreSQL sont conservées dans un volume nommé. Pour les supprimer
également, lancer `docker compose down -v`.

Les identifiants PostgreSQL locaux par défaut sont réservés au développement et
peuvent être remplacés via les variables d'environnement `POSTGRES_USER`,
`POSTGRES_PASSWORD` et `POSTGRES_DB`.

## Tests

```bash
cd backend
npm test            # tests unitaires
npm run test:e2e    # tests de bout en bout
npm run lint        # linter
```

```bash
cd frontend
npm test            # tests unitaires (Vitest, Testing Library)
npm run lint        # linter
```

## Documentation

- [Documentation technique](docs/)
- [Décisions d'architecture (ADR)](docs/adr/)
- [Guide de contribution](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md)

## Usage de l'IA

| Outil | Usage |
| --- | --- |
| Claude (Claude Code) | Mise en forme des issues et de la documentation (ADR, guides) à partir de nos brouillons ; relecture et explications techniques |

Les décisions sont prises par le binôme ; tout contenu produit par une IA est relu et vérifié. Aucune donnée générée par une IA n'est utilisée sans être rattachée à une source réelle.

## Licence

[MIT](LICENSE) : licence courte et permissive, qui permet à chacun de réutiliser le code d'un projet pédagogique à condition de citer ses auteurs.

Ce projet adopte un [code de conduite](CODE_OF_CONDUCT.md).

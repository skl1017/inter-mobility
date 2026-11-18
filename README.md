# inter-mobility

[![CI](https://github.com/skl1017/inter-mobility/actions/workflows/CI.yaml/badge.svg)](https://github.com/skl1017/inter-mobility/actions/workflows/CI.yaml)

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

À venir avec le choix de l'hébergement.

## Prérequis

- Node.js 24 et npm
- Docker avec Docker Compose (base PostgreSQL locale)

## Installation et lancement

```bash
git clone git@github.com:skl1017/inter-mobility.git
cd inter-mobility
cp .env.example backend/.env    # puis adapter les valeurs
docker compose up -d            # base PostgreSQL locale
cd backend
npm ci
npm run start:dev               # API sur http://localhost:3000
```

Les variables d'environnement sont décrites dans [.env.example](.env.example).

## Tests

```bash
cd backend
npm test            # tests unitaires
npm run test:e2e    # tests de bout en bout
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

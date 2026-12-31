# Architecture

> **Version 1 (Suivi 1).** Ce document décrit l'architecture **cible**. Le dépôt montre l'état réel : un dossier n'apparaît dans le code qu'avec son premier contenu.

## Vue d'ensemble

```mermaid
flowchart LR
    user["Navigateur<br/>étudiant / administrateur"]
    front["Frontend<br/>React + Vite<br/>(fichiers statiques)"]
    api["Backend<br/>API NestJS"]
    db[("PostgreSQL<br/>tables + jsonb")]
    tiles["Fond de carte<br/>(service externe)"]

    user --> front
    front -- "HTTP / JSON" --> api
    api -- "TypeORM" --> db
    front -- "tuiles de carte" --> tiles
```

| Brique | Rôle | Décision |
| --- | --- | --- |
| Frontend | Application monopage : socle étudiant livré, puis catalogue, carte, vœux, résultats et espace d'administration | React + Vite |
| Backend | API, permissions, moteur de règles, algorithmes d'affectation | [ADR 0002](adr/0002-backend-nestjs.md) |
| Base de données | Comptes, étudiants (attributs en `jsonb`), destinations, vœux, exécutions | [ADR 0001](adr/0001-database.md), [ADR 0003](adr/0003-orm-typeorm.md) |
| Fond de carte | Tuiles affichées par la carte. Si le service ne répond pas, la vue liste prend le relais | Leaflet et OpenStreetMap, [ADR 0011](adr/0011-carte-leaflet-openstreetmap.md) |
| Hébergement | Fichiers statiques du front, serveur Node, base PostgreSQL | À décider (ADR à venir) |

Le calcul d'affectation se fait **en mémoire** dans le backend : la base stocke et relit les données, elle ne calcule pas ([ADR 0004](adr/0004-rules-engine.md)).

## Backend : modules prévus

Le backend est découpé **par domaine** : chaque module regroupe son contrôleur, son service, ses entités et ses DTO.

| Module | Responsabilité |
| --- | --- |
| `auth/` | Connexion, sessions, gardes et rôles |
| `users/` | Comptes : email, mot de passe haché, rôle `student` ou `admin` |
| `students/` | Étudiants : attributs (`jsonb`), vœux ordonnés ; reliés à un compte |
| `destinations/` | Catalogue des universités, places et conditions d'accès |
| `rules/` | Moteur de règles : attributs, critères, seuils, score, départage |
| `assignments/` | Exécutions d'affectation et algorithmes (`algorithms/`) |
| `database/` | Connexion, migrations, seed |

L'administration n'est pas un module à part : ses routes sont dans chaque module concerné, protégées côté serveur par le décorateur `@Roles('admin')`.

Rôle des fichiers d'un module :

| Fichier | Rôle |
| --- | --- |
| `*.controller.ts` | Routes de l'API : reçoit les requêtes, renvoie les réponses |
| `*.service.ts` | Logique métier |
| `*.entity.ts` | Description d'une table (TypeORM), chargée automatiquement (`autoLoadEntities`) |
| `dto/` | Format et validation des données échangées avec le frontend |
| `algorithms/` | Algorithmes d'affectation, en **fonctions pures** : données en entrée, affectation en sortie, aucun accès à la base |

## Arborescence du dépôt

```
inter-mobility/
├── backend/                 API NestJS
│   ├── src/                 code source, un dossier par module
│   └── test/                tests de bout en bout
├── frontend/                application React (socle étudiant)
├── docs/                    documentation officielle
│   ├── adr/                 décisions d'architecture
│   └── architecture.md      ce document
├── .github/
│   ├── ISSUE_TEMPLATE/      modèles d'issues
│   ├── pull_request_template.md
│   └── workflows/           CI (lint, tests) et CD
├── README.md
├── CONTRIBUTING.md
└── CHANGELOG.md
```

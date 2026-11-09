# ADR 0002 : Backend : NestJS

- **Date** : 2026-11-09
- **Statut** : Accepté

## Contexte

Le backend expose une API pour les étudiants et l'administration, contient le moteur de règles et les algorithmes d'affectation, et gère les permissions.

Le projet doit pouvoir être repris : une structure claire et des tests isolés comptent. Le frontend est en TypeScript (React), et le binôme veut apprendre un framework backend reconnu.

## Options envisagées

### Option A : NestJS (TypeScript)

- Avantages : architecture imposée (modules, contrôleurs, services, injection de dépendances) qui donne un découpage naturel par domaine ; chaque service se teste seul avec ses dépendances simulées ; gardes intégrés pour les permissions ; même langage que le frontend.
- Inconvénients : plus de concepts à apprendre ; risque de sur-ingénierie (couches et abstractions inutiles pour un projet de cette taille).

### Option B : Express.js seul

- Avantages : minimaliste, rapide à démarrer.
- Inconvénients : aucune structure imposée, architecture et conventions entièrement à construire nous-mêmes. NestJS utilise d'ailleurs Express comme serveur HTTP par défaut.

### Option C : Rust (ex. Axum)

- Avantages : performances, typage strict.
- Inconvénients : langage non maîtrisé par le binôme ; développement plus lent pour une application faite surtout de formulaires et d'API ; performances inutiles à ce volume ; pas de langage commun avec le frontend.

## Décision

**Option A** : NestJS. Sa structure imposée rend le code lisible et testable, et le binôme partage le TypeScript entre frontend et backend.

## Conséquences

- Un module par domaine : `auth`, `users`, `students`, `destinations`, `rules`, `assignments`.
- Permissions vérifiées côté serveur par des gardes et le décorateur `@Roles`.
- **Risque de sur-ingénierie accepté.** Parade : n'ajouter une couche (abstraction, pattern, module) que lorsqu'elle sert un besoin réel.

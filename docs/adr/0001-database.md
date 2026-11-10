# ADR 0001 : Base de données : PostgreSQL, relationnel + colonne JSON

- **Date** : 2026-11-09
- **Statut** : Accepté

## Contexte

L'administration doit pouvoir **ajouter un critère sans modifier le code**, donc ajouter un attribut aux étudiants (GPA, score d'anglais, absences…) sans changer le schéma de la base.

Le reste du modèle est très relationnel : comptes, étudiants, vœux ordonnés, destinations, exécutions d'affectation. Il demande des clés étrangères, de l'intégrité et des transactions.

Le volume est faible : 1 000 étudiants et 50 destinations.

## Options envisagées

### Option A : PostgreSQL, tables relationnelles + colonne `jsonb` d'attributs

- Avantages : intégrité et transactions pour tout le modèle ; un nouvel attribut est une nouvelle clé du JSON, sans migration.
- Inconvénients : la base ne valide pas le contenu du JSON, c'est au moteur de le faire.

### Option B : MongoDB (base orientée documents)

- Avantages : schéma libre, l'ajout d'attribut est naturel.
- Inconvénients : relations et intégrité moins naturelles alors que la majorité du modèle est relationnelle (vœux → destinations, exécutions → étudiants).

### Option C : table clé-valeur (EAV : étudiant, attribut, valeur)

- Avantages : reste dans une base relationnelle classique.
- Inconvénients : requêtes lourdes (une jointure par attribut), valeurs stockées en texte et à convertir.

## Décision

**Option A** : PostgreSQL, avec une colonne `jsonb` d'attributs par étudiant. On garde le relationnel là où il sert et on ne met en JSON que ce qui doit être extensible.

## Conséquences

- Ajouter un attribut ne demande ni migration ni modification du code.
- Le moteur de règles valide les attributs avant chaque calcul : une valeur manquante lève une exception.
- On ne fait pas de requêtes SQL sur les clés du JSON : il est relu en entier et traité en mémoire (voir [ADR 0003](0003-orm-typeorm.md)).

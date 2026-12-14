# ADR 0010 : Changer les seeds en direct, sans détruire la base

- **Date** : 2026-12-14
- **Statut** : Accepté

## Contexte

Les 1 000 étudiants fictifs sont générés à partir d'une seed (42), constante du seed. Pour générer d'autres données, il fallait relancer `npm run seed`, qui vide les tables, comptes et sessions compris : la session de l'administrateur connecté disparaît et les comptes changent.

L'administration doit pouvoir changer la seed depuis l'application, comme dans un simulateur, et choisir une seed pour chaque champ. Le projet exige aussi que les affectations puissent être rejouées à l'identique (`CLAUDE.md`, « Exécutions immuables »).

## Options envisagées

### Option A : régénérer sur place, avec des seeds enregistrées

Les seeds sont stockées en base (`generation_settings` pour la seed globale et celle des vœux, `attributes.seed` pour un champ). Une régénération réécrit les valeurs des étudiants existants dans une seule transaction, avec les seeds enregistrées.

- Avantages : pas de destruction ; comptes, sessions et identifiants restent identiques ; la base dit toujours d'où viennent ses données.
- Inconvénients : il faut garder l'invariant « les seeds enregistrées décrivent les données actuelles » ; une exécution doit copier ses données d'entrée pour rester rejouable.

### Option B : relancer le seed depuis l'application

- Avantages : aucune nouvelle table ; le code existe déjà.
- Inconvénients : détruit les comptes et les sessions ; impossible à utiliser en démonstration.

### Option C : garder des jeux de données versionnés

Chaque jeu de données serait une copie complète de la base, nommée et conservée.

- Avantages : chaque jeu reste intact.
- Inconvénients : trop lourd pour un projet étudiant (un jeu de 1 000 étudiants et 5 000 vœux par version).

## Décision

**Option A.** Une seed change toujours avec les données qu'elle produit, dans la même transaction. Une seed globale ne peut être changée qu'en régénérant toutes les données : sinon la base mentirait sur l'origine de valeurs partielles.

## Conséquences

- L'invariant est testé : après une régénération, régénérer tout avec la seed `s` donne exactement les données d'un seed neuf avec `s`.
- Les comptes, sessions et identifiants des étudiants ne changent jamais.
- L'exécution d'une affectation (issue #53) devra **copier** ses données d'entrée (étudiants, vœux, seeds utilisées) : régénérer ne modifiera jamais une exécution passée.
- Un attribut ajouté (issue #38) prend la seed globale : sa seed propre reste `NULL`.
- `npm run seed` remet la seed globale à 42 et efface les seeds propres : il reste la remise à zéro complète.
- Les paramètres de génération (minimum, maximum, probabilité) ne sont pas modifiables ici ; cela pourrait faire l'objet d'un autre ADR.

# Moteur de règles

> **Version 1 (Suivi 1).** Format de configuration envisagé, avant codage. Les justifications sont dans l'[ADR 0004](adr/0004-rules-engine.md).

## Principe

Les règles d'affectation sont des **données** modifiables depuis l'espace d'administration. Ajouter un critère ne demande aucune modification du code :

1. définir un **attribut** (ex. `absences`) et le générer pour les 1 000 étudiants ;
2. l'ajouter comme **critère** à une configuration : poids, diviseur, seuil éventuel ;
3. relancer une affectation.

## Ajouter un critère

La procédure ne touche qu'aux données. L'étape 3 passe par l'API
d'administration ; les autres passent encore par les services du backend :

| Étape | Service ou route | Ce qui est vérifié |
| --- | --- | --- |
| 1. Définir l'attribut | `RulesService.addAttribute` | La clé est unique |
| 2. Le générer pour tous les étudiants | `RulesService.addAttribute` (même transaction) | Chaque étudiant reçoit une valeur, tirée avec la seed de l'attribut |
| 3. L'ajouter comme critère | `PUT /api/configurations/{id}` (configuration complète) | Côté serveur : l'attribut existe, le critère est complet, l'ordre de départage contient chaque critère une fois |
| 4. Relancer l'affectation | `AssignmentsService.run` | Configuration, puis données de chaque étudiant |

## Modifier une configuration par l'API

Routes réservées au rôle `admin`, au format de la section suivante (détail
dans [`openapi.yaml`](openapi.yaml)) :

| Route | Rôle |
| --- | --- |
| `GET /api/attributes` | Lister les attributs (pour choisir un critère) |
| `POST /api/attributes` | Créer un attribut et générer sa valeur pour chaque étudiant |
| `PATCH /api/attributes/{clé}` | Renommer un attribut (clé, type et génération restent fixes) |
| `GET /api/configurations` | Lister les configurations |
| `POST /api/configurations` | Créer une configuration |
| `GET /api/configurations/{id}` | Lire une configuration |
| `PUT /api/configurations/{id}` | Remplacer nom, algorithme, critères et ordre de départage |
| `PATCH /api/configurations/{id}/criteria/{attribut}` | Modifier le poids, le diviseur ou le seuil d'un critère (`threshold: null` le retire) |

Une erreur de saisie renvoie `400` avec le champ en cause et une correction
(ex. `criteria[1].attribute` : l'attribut n'existe pas). L'algorithme est
`gale-shapley` ou `min-cost` (voir « Algorithmes d'affectation »).
Modifier une configuration remplace l'ancienne valeur, mais chaque exécution
garde la version avec laquelle elle a été lancée (voir « Sauvegarder et rejouer
une exécution »).

La page « Critères » de l'espace administration fait l'étape 3 sans API à
écrire : choisir la configuration et son algorithme, ajouter un attribut,
régler poids, diviseur et seuil, puis enregistrer (un `PUT` de la configuration entière).

Les étapes 1 et 2 sont faites ensemble : un attribut ne peut pas exister sans
valeur pour un étudiant. Si c'est le cas malgré tout (attribut ajouté
directement en base), l'affectation s'arrête sur une exception.

Le test `backend/src/rules/rules.service.spec.ts` déroule ces quatre étapes avec
un nouvel attribut, `motivation` (0 à 20, seuil minimum 10) : les étudiants sous
le seuil sont écartés et l'affectation change.

Les étudiants éliminés par un seuil ne reçoivent aucune destination. Les
conditions propres à chaque destination (GPA et score d'anglais minimum) ne
sont pas encore appliquées.

## Configuration par défaut

Le seed crée une configuration « Configuration par défaut » qui reprend
l'exemple ci-dessous (Gale-Shapley, quatre critères, seuils sur l'anglais et
les absences). Elle permet de lancer une affectation dès le seed, avant que
l'administration ait défini ses propres règles. Elle n'est créée que si elle
n'existe pas : relancer le seed ne l'écrase pas.

Avec les valeurs actuelles, tirées uniformément, ses deux seuils écartent
environ 80 % des étudiants (61 % ont moins de 600 en anglais, 48 % plus de
10 absences). Une distribution plus réaliste des valeurs (voir
[Données](data.md#à-préciser)) ou des seuils plus bas rendront la démonstration
plus parlante.

## Format de configuration envisagé

```json
{
  "name": "Configuration 2027",
  "algorithm": "gale-shapley",
  "criteria": [
    { "attribute": "gpa",              "weight": 0.5,  "divisor": 4 },
    { "attribute": "english_score",    "weight": 0.3,  "divisor": 990,
      "threshold": { "type": "minimum", "value": 600 } },
    { "attribute": "associative_life", "weight": 0.2,  "divisor": 1 },
    { "attribute": "absences",         "weight": -0.1, "divisor": 20,
      "threshold": { "type": "maximum", "value": 10 } }
  ],
  "tieBreakOrder": ["gpa", "english_score", "absences", "associative_life"]
}
```

| Champ | Rôle |
| --- | --- |
| `attribute` | Clé de l'attribut dans la map `jsonb` de l'étudiant |
| `weight` | Importance dans le score ; négatif si une valeur haute est défavorable |
| `divisor` | Ramène la valeur entre 0 et 1 |
| `threshold` | Optionnel. `minimum` ou `maximum`, en valeur brute, éliminatoire |
| `tieBreakOrder` | Ordre des critères pour départager les égalités |

Un booléen vaut 1 (vrai) ou 0 (faux).

## Exemple de calcul

Étudiant : `gpa` 3,2, `english_score` 750, `associative_life` vrai, `absences` 4.

1. **Seuils** : anglais 750 ≥ 600 et absences 4 ≤ 10, l'étudiant est retenu.
2. **Score** :

| Critère | Calcul | Contribution |
| --- | --- | --- |
| `gpa` | 0,5 × 3,2 / 4 | 0,400 |
| `english_score` | 0,3 × 750 / 990 | 0,227 |
| `associative_life` | 0,2 × 1 / 1 | 0,200 |
| `absences` | -0,1 × 4 / 20 | -0,020 |
| **Score** | | **0,807** |

3. **Départage** (si égalité de score) : on compare les contributions dans l'ordre de `tieBreakOrder`, la plus grande gagne ; si tout est égal, l'identifiant le plus grand passe devant.

## Validation avant calcul

1. **Configuration** : chaque critère est complet et référence un attribut existant.
2. **Données** : chaque étudiant a une valeur pour chaque critère. Sinon, le calcul s'arrête avec une exception.

## Lancer une simulation

`POST /api/simulations` avec `{ "configurationId": 1 }` (admin uniquement)
lance l'affectation et renvoie, sans rien sauvegarder :

- les statistiques : étudiants affectés, écartés par un seuil, retenus mais
  sans place, répartition par rang de vœu obtenu, paires bloquantes ;
- une ligne par étudiant : écarté ou non, score, destination, rang du vœu.

Un champ `algorithm` facultatif (`gale-shapley` ou `min-cost`) remplace celui de
la configuration pour cette simulation seulement : pratique pour comparer les
deux algorithmes sur les mêmes critères. La page « Simulation » le propose dans
une liste.

### Déroulé par tours

L'affectation Gale-Shapley se déroule par tours. À chaque tour, chaque étudiant
sans place à qui il reste un vœu propose à son vœu suivant. Chaque destination
garde les étudiants les mieux classés, dans la limite de ses places : un
étudiant déjà retenu peut alors être **évincé** par de meilleurs candidats, et
il proposera à son vœu suivant au tour d'après. L'algorithme s'arrête quand plus
aucun étudiant ne peut proposer.

La simulation renvoie un résumé de chaque tour et le parcours de chaque étudiant
(retenu, refusé, évincé). L'ordre des propositions ne change pas le résultat
final, qui reste la même affectation stable.

L'algorithme `min-cost` ne procède pas par tours : la simulation renvoie alors
une liste de tours vide et aucun parcours.

Si la validation échoue (donnée manquante, configuration invalide), la route
répond `422` avec le message de l'exception, sans calculer.

## Sauvegarder et rejouer une exécution

Une simulation est un essai : rien n'est gardé. Une **exécution** fait le même
calcul et le sauvegarde (admin uniquement) :

| Route | Rôle |
| --- | --- |
| `POST /api/executions` | Lancer une affectation et la sauvegarder (même corps qu'une simulation) |
| `GET /api/executions` | Lister les exécutions, de la plus récente à la plus ancienne |
| `GET /api/executions/{id}` | Lire une exécution : paramètres, statistiques, tours et résultats |
| `POST /api/executions/{id}/replay` | Rejouer une exécution et comparer les résultats |

Une exécution copie tout ce que le calcul a lu : la configuration (avec
l'algorithme réellement utilisé), les attributs et les vœux des étudiants, les
places et conditions des destinations, et la seed de chaque champ généré. Cette
copie sert de **version** de la configuration : il n'y a pas d'historique séparé
à tenir à jour, et chaque résultat est lié aux règles exactes qui l'ont produit.
Aucune route ne modifie une exécution ; supprimer la configuration d'origine ne
l'efface pas.

Le rejeu relance le calcul sur la copie, jamais sur l'état actuel de la base, et
répond par exemple `{ "executionId": 7, "identical": true, "differences": 0 }`.
`differences` compte les étudiants dont le résultat diffère. Un rejeu non
identique signale que le code du calcul a changé depuis, ou que l'exécution a
été modifiée en base.

## Algorithmes d'affectation

Les deux algorithmes reçoivent les mêmes données (les étudiants retenus par les
seuils, leurs vœux, les places et le classement par score) et renvoient une
affectation. Ce sont des fonctions pures, dans `assignments/algorithms/`, que
la configuration choisit par son nom.

| | `gale-shapley` | `min-cost` |
| --- | --- | --- |
| Principe | Les étudiants proposent par tours ; chaque destination garde les mieux classés. | La somme des rangs de vœux obtenus est la plus basse possible. |
| Rôle du score | Décide de chaque place disputée. | Décide seulement qui est placé quand les places manquent. |
| Stabilité | Aucune paire bloquante. | Des paires bloquantes possibles. |
| Déroulé | Un résumé par tour. | Aucun : calcul d'un seul bloc. |

### Affectation à coût minimal

Le coût d'un étudiant placé est le rang du vœu obtenu (1 pour le premier). Les
étudiants sont pris du mieux classé au moins bien classé. Chacun est placé si
une place peut lui être trouvée, au coût le plus bas : une place libre, ou une
place libérée en déplaçant des étudiants déjà placés vers un autre de leurs
vœux. Un étudiant placé peut être déplacé, jamais retiré. Le chemin le moins
coûteux se calcule avec l'algorithme de Bellman-Ford (un déplacement coûte la
différence entre les rangs des deux vœux).

Résultat : le plus grand nombre possible d'étudiants est placé, les mieux
classés d'abord quand les places manquent, et, pour ces étudiants, la somme
des rangs de vœux est la plus basse possible.

Exemple : l'étudiant A (mieux classé) demande Lyon puis Lille, B demande
seulement Lyon, une place chacune. Gale-Shapley donne Lyon à A et rien à B ;
le coût minimal donne Lille à A et Lyon à B. A préfère Lyon et passe devant B :
la paire (A, Lyon) est bloquante.

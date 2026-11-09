# ADR 0004 : Moteur de règles

- **Date** : 2026-11-09
- **Statut** : Accepté

## Contexte

Exigence centrale du sujet : l'administration doit pouvoir **ajouter un critère d'affectation sans modifier le code**, relancer une affectation et la **rejouer à l'identique**. La démonstration se fait en direct à la soutenance.

Les données des étudiants (GPA, score d'anglais, engagement associatif…) sont stockées dans une colonne `jsonb` ([ADR 0001](0001-database.md)) et le calcul se fait en mémoire ([ADR 0003](0003-orm-typeorm.md)).

## Décision

Les règles sont des **données**, modifiables depuis l'espace d'administration. Le moteur les lit et les applique.

### Attribut et critère : deux notions distinctes

- **Attribut** : *ce qui existe* chez l'étudiant. Clé, nom, type (nombre, booléen…) et paramètres de génération. Exemple : `english_score`, nombre de 0 à 990.
- **Critère** : *comment on l'utilise* dans une configuration d'affectation. Un attribut peut exister sans être un critère, et deux configurations peuvent l'utiliser différemment.

Un critère porte :

| Champ | Rôle |
| --- | --- |
| Attribut | Clé de l'attribut utilisé |
| Poids | Importance dans le score ; **négatif** si une valeur haute est défavorable (ex. absences) |
| Diviseur | Ramène la valeur entre 0 et 1 (ex. 990 pour le score d'anglais) |
| Seuil (optionnel) | `minimum` ou `maximum`, en **valeur brute** (ex. anglais minimum 600) |

### Calcul

1. **Seuils** : appliqués en premier, ils éliminent sans compensation. Un étudiant sous le seuil d'anglais est écarté, quel que soit son GPA. Cela rend le résultat explicable (« niveau d'anglais insuffisant »).
2. **Score** = somme des `poids × valeur / diviseur`. Seul l'**ordre** des étudiants compte : un score négatif n'est pas un problème.
3. **Départage** des égalités : on compare les **contributions** (`poids × valeur / diviseur`) critère par critère, dans l'ordre choisi par l'administrateur ; la plus grande gagne. Si tout est égal, l'**identifiant le plus grand** passe devant.

### Validation en deux niveaux

1. **Configuration** : chaque critère est complet et référence un attribut existant.
2. **Données** : chaque étudiant a une valeur pour chaque critère. Sinon, **exception** : un score calculé sur des données incomplètes fausserait toute l'affectation.

### Exécutions immuables

Chaque lancement crée une **exécution** qui sauvegarde ses paramètres (critères, ordre de départage, algorithme), ses données d'entrée (attributs et vœux des étudiants, places et conditions des destinations) et ses résultats. Elle n'est plus jamais modifiée. La rejouer, c'est relancer le calcul sur ces mêmes données et obtenir exactement les mêmes résultats.

### Génération reproductible

Chaque attribut a sa propre seed, **dérivée de la seed globale et de sa clé**. Ajouter un attribut ne modifie donc aucune valeur existante.

## Options écartées

| Option | Retenu à la place | Raison |
| --- | --- | --- |
| Critères codés en dur | Règles stockées comme données | Contraire à l'exigence centrale du sujet |
| Champ « sens » (croissant / décroissant) | Poids négatif | Pas de champ en plus, une seule formule |
| Seuil comme règle à part | Seuil attaché au critère | Pas de seuil orphelin quand on supprime un critère |
| Seuil en valeur normalisée | Valeur brute | Même résultat, plus lisible pour l'administrateur |
| Type porté par le critère | Type porté par l'attribut | Le type décrit la donnée, pas son usage |
| Départage sur valeurs brutes, inversé si poids négatif | Départage sur contributions | Même résultat, une règle de moins à coder et à tester |
| Tirage au sort avec seed sauvegardée | Identifiant le plus grand | Plus simple, rien à conserver ; égalités parfaites très rares |
| Import CSV des valeurs | Génération depuis l'interface | Non demandé par le sujet ; amélioration possible |
| Une seed globale pour tous les attributs | Une seed par attribut | Avec une seed unique, ajouter un attribut décalerait les valeurs des autres |

## Conséquences

- Ajouter un critère se fait entièrement depuis l'interface : définir l'attribut, le générer, l'ajouter à la configuration, relancer.
- Le contenu du JSON n'est pas validé par la base : le moteur doit le faire avant chaque calcul.
- Tests prioritaires : calcul du score, seuils, départage, exception sur valeur manquante, rejeu identique, stabilité des valeurs existantes après ajout d'un attribut.

### Limites assumées

- **Calcul en mémoire** : adapté à 1 000 étudiants, il ne passerait pas à une échelle beaucoup plus grande.
- **Biais du départage par identifiant** : en cas d'égalité parfaite, ce sont toujours les mêmes étudiants qui gagnent. À signaler dans l'explication du résultat.
- **Volume des exécutions** : chaque exécution copie les données des 1 000 étudiants.

### Points à trancher

- Le diviseur suffit-il quand l'échelle d'un attribut ne commence pas à 0 ?
- Poids libres, ou somme imposée à 1 ?
- Interface : comment rendre le signe du poids visible, pour éviter qu'un oubli du « - » inverse un critère ?
- Quels types d'attributs accepter, avec quels paramètres de génération ?
- Que conserver de chaque décision pour expliquer le résultat à l'étudiant ?
- La clé d'un attribut est-elle modifiable après sa création ?
- Faut-il pouvoir supprimer d'anciennes exécutions ?

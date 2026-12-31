# Modèle de données

> **Version 1 (Suivi 1).** Premier schéma des entités, avant leur codage. Le dictionnaire complet des champs est attendu au Suivi 4.

## Schéma

```mermaid
erDiagram
    USER ||--o| STUDENT : "possède"
    USER ||--o{ SESSION : "ouvre"
    STUDENT ||--o{ WISH : "formule (5 max)"
    DESTINATION ||--o{ WISH : "est visée par"
    ATTRIBUTE ||--o{ CRITERION : "est utilisé par"
    CONFIGURATION ||--|{ CRITERION : "contient"
    CONFIGURATION ||--o{ EXECUTION : "est lancée en"

    USER {
        int id PK
        string email
        string password_hash
        string role "student | admin"
    }
    SESSION {
        string id PK "SHA-256 du jeton du cookie"
        int user_id FK
        timestamp expires_at
    }
    GENERATION_SETTINGS {
        int id PK "toujours 1"
        int seed "seed globale"
        int wishes_seed "seed des vœux, NULL = globale"
    }
    STUDENT {
        int id PK
        int user_id FK
        jsonb attributes "ex. gpa, english_score"
    }
    DESTINATION {
        int id PK
        string name
        string city
        string country
        float latitude
        float longitude
        int seats
        float min_gpa
        int min_english_score
        string source_url
    }
    WISH {
        int student_id PK, FK
        int destination_id PK, FK
        int rank "1 à 5"
    }
    ATTRIBUTE {
        string key PK
        string name
        string type "number | integer | boolean"
        jsonb generation "paramètres du générateur"
    }
    CONFIGURATION {
        int id PK
        string name
        string algorithm
    }
    CRITERION {
        int id PK
        int configuration_id FK
        string attribute_key FK
        float weight
        float divisor
        string threshold_type "minimum | maximum, optionnel"
        float threshold_value
        int tie_break_rank
    }
    EXECUTION {
        int id PK
        int configuration_id FK "NULL si la configuration est supprimée"
        timestamp created_at
        jsonb parameters "configuration utilisée"
        jsonb input "étudiants, vœux, destinations, seeds"
        jsonb statistics
        jsonb rounds "déroulé par tours"
        jsonb results "une ligne par étudiant"
    }
```

## Entités

| Entité | Rôle |
| --- | --- |
| Compte (`USER`) | Identifiant de connexion et rôle. Pas d'inscription publique : les comptes sont créés par le seed. Contraintes en base : email unique, rôle `student` ou `admin`. Seul le hachage argon2id du mot de passe est stocké. |
| Session | Connexion ouverte par un compte. Son identifiant est l'empreinte SHA-256 du jeton envoyé dans le cookie : la table seule ne permet pas de se connecter. Supprimer un compte supprime ses sessions. Voir l'[ADR 0007](adr/0007-authentication.md). |
| Étudiant (`STUDENT`) | Profil relié à un compte. Ses attributs sont une map `jsonb` : un nouvel attribut ne change pas le schéma. La base vérifie seulement que c'est un objet JSON ; le contenu est validé par le moteur. Relié à un compte par `user_id` (unique) ; supprimer le compte supprime l'étudiant. La colonne accepte `NULL` pour les étudiants créés avant les comptes, mais le seed la renseigne toujours. |
| Destination | Université du catalogue : localisation pour la carte, places et conditions d'accès, URL de la source des données. Contraintes en base : places > 0, latitude entre -90 et 90, longitude entre -180 et 180, GPA minimum entre 0 et 4, score d'anglais minimum entre 0 et 990. |
| Vœu (`WISH`) | Choix d'un étudiant pour une destination, avec son rang (1 à 5). Contraintes en base : clé primaire (`student_id`, `destination_id`), donc pas deux vœux pour la même destination ; rang entre 1 et 5 et unique par étudiant, donc au plus 5 vœux. Supprimer un étudiant supprime ses vœux ; une destination visée par un vœu ne peut pas être supprimée. |
| Attribut | Définition d'une donnée des étudiants et de sa génération (voir [moteur de règles](rules-engine.md)). Contraintes en base : clé unique (clé primaire), type `number`, `integer` ou `boolean`, paramètres de génération en objet JSON, seed propre optionnelle (`seed`, positive, `NULL` = dérivée de la seed globale). Un attribut utilisé par un critère ne peut pas être supprimé. |
| Paramètres de génération (`GENERATION_SETTINGS`) | Seed globale des données générées et seed des vœux (`wishes_seed`, `NULL` = la globale). Une seule ligne (`id = 1`). Les seeds ne changent qu'avec les données qu'elles produisent (ADR 0010). |
| Configuration | Jeu de critères et algorithme utilisés pour une affectation. Supprimer une configuration supprime ses critères. |
| Critère | Usage d'un attribut dans une configuration : poids, diviseur, seuil, rang de départage. Contraintes en base : l'attribut et la configuration existent ; diviseur strictement positif (le signe est porté par le poids) ; type de seuil `minimum` ou `maximum`, et type et valeur du seuil renseignés ensemble ou absents ensemble ; dans une configuration, un attribut et un rang de départage (à partir de 1) ne servent qu'une fois. |
| Exécution | Lancement d'une affectation. **Immuable** : copie des paramètres, des données d'entrée et des résultats, pour la rejouer à l'identique. Supprimer la configuration d'origine vide `configuration_id` sans effacer l'exécution. |

## Choix notables

- Les **exécutions copient** leurs données d'entrée : une simulation travaille sur une copie et n'écrase jamais les vœux saisis par les étudiants.
- Les **conditions d'accès** propres à une destination (GPA, anglais) restent sur la destination ; les seuils des critères s'appliquent à tous.

## À préciser

- Champs de présentation des destinations (photo, auteur et licence, description).
- Contenu exact de `results` pour expliquer le résultat à chaque étudiant.

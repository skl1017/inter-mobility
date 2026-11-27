# Données

> **Version 1 (Suivi 1).** Méthode envisagée. Les sources et licences de chaque donnée sont attendues au Suivi 4.

## Destinations

50 universités **réelles**. Les partenariats, eux, sont fictifs.

### Collecte

- Saisie manuelle depuis des sources publiques (site officiel de l'université pour son nom et sa ville, bases ouvertes comme Wikidata pour les coordonnées).
- **Chaque donnée est sourcée** : l'URL de la source est conservée avec la destination.
- Aucune donnée n'est récupérée automatiquement depuis l'intranet d'une école : ce serait contraire à ses conditions d'utilisation.
- Toute donnée proposée par une IA est vérifiée et rattachée à une source réelle avant d'être utilisée.

### Photos

- Uniquement sous **licence libre** (par exemple Wikimedia Commons), avec auteur, licence et texte alternatif.
- Jamais récupérées sur un moteur de recherche ni sur le site d'une université.

### Conditions d'accès

Places, GPA minimum et score d'anglais minimum sont **fictifs mais cohérents** (une université très sélective demande un GPA et un niveau d'anglais plus élevés). Les références utilisées pour les fixer restent à définir.

## Générateur d'étudiants

Génère **1 000 étudiants fictifs** de façon **reproductible** : avec la même seed, il produit exactement les mêmes données.

| Paramètre | Valeur |
| --- | --- |
| Nombre d'étudiants | 1 000 |
| Seed globale | Fixée dans la configuration du générateur |
| Seed d'un attribut | Dérivée de la seed globale et de la clé de l'attribut |
| Vœux | 5 destinations distinctes et ordonnées par étudiant |

La seed par attribut garantit qu'**ajouter un attribut ne modifie aucune valeur existante**.

Attributs initiaux :

| Clé | Nom | Type | Génération |
| --- | --- | --- | --- |
| `gpa` | Moyenne générale (GPA) | nombre | 0 à 4 |
| `english_score` | Score d'anglais | entier | 0 à 990 |
| `associative_life` | Engagement associatif | booléen | vrai dans 30 % des cas |
| `absences` | Nombre d'absences | entier | 0 à 20 |

Les valeurs sont tirées **uniformément** dans leur intervalle (nombres arrondis à 2 décimales), et les vœux uniformément parmi les destinations. Le code est dans `backend/src/students/generator.ts`.

Chaque étudiant reçoit un compte (rôle `student`). Il n'y a pas d'inscription publique.

## À préciser

- Distribution plus réaliste des valeurs (centrée sur une moyenne) au lieu de l'uniforme actuelle.
- Répartition des vœux plus concentrée sur certaines destinations, pour créer des situations de tension.

# Données

> **Version 1 (Suivi 1).** Méthode envisagée. Les sources et licences de chaque donnée sont attendues au Suivi 4.

## Destinations

50 universités **réelles**. Les partenariats, eux, sont fictifs.

### Collecte

Les 50 destinations sont dans un fichier unique, versionné : `backend/src/database/seed/destinations.json`. Chaque entrée donne le nom, la ville, le pays et les coordonnées GPS.

| Continent | Destinations |
| --- | --- |
| Europe | 20 |
| Asie | 10 |
| Amérique du Nord | 9 |
| Amérique du Sud | 4 |
| Océanie | 4 |
| Afrique | 3 |

- **Source : la fiche Wikidata de l'université** (`sourceUrl`). Une seule fiche couvre le nom (libellé ou alias), le pays et les coordonnées.
- La ville est choisie à partir de la localisation indiquée par la fiche ; quand celle-ci désigne un quartier ou une région (ex. Hongō pour l'université de Tokyo), on retient la ville qui le contient.
- Le nom retenu est le nom d'usage de l'université (souvent en anglais ou dans la langue du pays) ; la ville et le pays sont en français.
- Quand la fiche de l'université n'a pas de coordonnées (KU Leuven, University of Tartu), elles proviennent de la fiche de son bâtiment principal, indiquée dans `coordinatesSourceUrl`.
- **Chaque donnée est sourcée** : l'URL de la source est conservée avec la destination.
- Aucune donnée n'est récupérée automatiquement depuis l'intranet d'une école : ce serait contraire à ses conditions d'utilisation.
- Toute donnée proposée par une IA est vérifiée et rattachée à une source réelle avant d'être utilisée.

### Photos

- Uniquement sous **licence libre** (par exemple Wikimedia Commons), avec auteur, licence et texte alternatif.
- Jamais récupérées sur un moteur de recherche ni sur le site d'une université.

### Conditions d'accès

Places, GPA minimum et score d'anglais minimum sont **fictifs mais cohérents** : plus une université est sélective, moins elle a de places et plus ses seuils sont élevés. Chaque destination est classée dans l'un de trois niveaux, puis ses valeurs varient légèrement autour de celles de son niveau.

| Niveau | Destinations | Places | GPA minimum | Score d'anglais minimum |
| --- | --- | --- | --- | --- |
| Très sélective | 10 | 11 à 13 | 3,4 à 3,6 | 875 à 925 |
| Intermédiaire | 21 | 18 à 22 | 2,9 à 3,1 | 775 à 825 |
| Accessible | 19 | 22 à 28 | 2,3 à 2,7 | 650 à 750 |

Le total est de **1 011 places**, de quoi accueillir les 1 000 étudiants générés.

## Générateur d'étudiants

Génère **1 000 étudiants fictifs** de façon **reproductible** : avec la même seed, il produit exactement les mêmes données.

| Paramètre | Valeur |
| --- | --- |
| Nombre d'étudiants | 1 000 |
| Seed globale | Fixée dans la configuration du générateur |
| Seed d'un attribut | Dérivée de la seed globale et de la clé de l'attribut |
| Vœux | 5 destinations distinctes et ordonnées par étudiant |

La seed par attribut garantit qu'**ajouter un attribut ne modifie aucune valeur existante**.

Chaque champ peut avoir sa **seed propre** ; à défaut, il utilise la seed globale enregistrée en base (`GET /api/generation`). La seed globale ne peut changer qu'en régénérant toutes les données, et une seed propre ne change qu'avec le champ qu'elle produit (ADR 0010).

Attributs initiaux :

| Clé | Nom | Type | Génération |
| --- | --- | --- | --- |
| `gpa` | Moyenne générale (GPA) | nombre | 0 à 4 |
| `english_score` | Score d'anglais | entier | 0 à 990 |
| `associative_life` | Engagement associatif | booléen | vrai dans 30 % des cas |
| `absences` | Nombre d'absences | entier | 0 à 20 |

Les valeurs sont tirées **uniformément** dans leur intervalle (nombres arrondis à 2 décimales), et les vœux uniformément parmi les destinations. Le code est dans `backend/src/students/generator.ts` ; la commande `npm run seed` l'utilise pour remplir la base (voir [Exploitation](operations.md#remplissage-de-la-base-seed)).

Chaque étudiant reçoit un compte (rôle `student`) : `etudiantN@inter-mobility.example`, où N est son identifiant. Il n'y a pas d'inscription publique (voir [Exploitation](operations.md#remplissage-de-la-base-seed)).

## Changer les seeds en direct

L'administration peut changer les seeds depuis l'application (`POST /api/generation/regenerate`, ADR 0010) sans relancer le seed :

- **Tout régénérer** avec une nouvelle seed globale (`targets: 'all'`) : les 1 000 étudiants reçoivent les valeurs de cette seed, exactement comme un seed neuf avec elle. Les comptes, sessions et identifiants ne changent pas.
- **Régénérer un champ** (`targets: ['gpa']`) : seul ce champ change. Sa seed propre (`seeds.gpa`) remplace la seed globale ; `null` la retire. Les autres champs et les vœux ne bougent pas.
- **Les vœux** se régénèrent comme un champ, avec la clé `wishes`.

La seed globale ne peut changer qu'avec une régénération complète : une seed enregistrée décrit toujours les données qu'elle a produites. Les données sont calculées en mémoire puis écrites dans une seule transaction, avec un verrou sur les seeds.

## À préciser

- Distribution plus réaliste des valeurs (centrée sur une moyenne) au lieu de l'uniforme actuelle.
- Répartition des vœux plus concentrée sur certaines destinations, pour créer des situations de tension.

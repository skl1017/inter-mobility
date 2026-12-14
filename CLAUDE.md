# CLAUDE.md

Ce fichier décrit le projet et ses règles de travail. Le lire avant toute modification.

## Le projet

Plateforme web de **mobilité internationale** pour une école fictive (projet pédagogique, partenariats fictifs) :

- catalogue de 50 destinations réelles, consultable sur une **carte** et dans une **vue liste équivalente** ;
- 1 000 étudiants fictifs **générés** de façon reproductible (seed) ;
- saisie de **5 vœux ordonnés** par étudiant ;
- **moteur de règles** configurable par l'administration, sans modifier le code ;
- deux **algorithmes d'affectation** (Gale-Shapley et un second) et leur comparatif chiffré ;
- résultat **expliqué** à chaque étudiant (ex. « vœu 1 refusé : niveau d'anglais insuffisant ») ;
- espace d'administration : règles, critères, simulations, statistiques.

Exigence centrale : **ajouter un critère sans modifier le code**, relancer une affectation et la rejouer à l'identique.

### Source détaillée : Notion

Les informations détaillées (exigences, réflexions, questions pour l'encadrant) sont dans la page Notion [INTER-MOBILITY](https://app.notion.com/p/40d8ebd8a8738025a7d0cbc5b044848f), accessible via le connecteur Notion. Pages utiles :

- [Exigences](https://app.notion.com/p/45cecbe50b6743babced4c2400752461) (base de données)
- [Stack](https://app.notion.com/p/40e8ebd8a87381649367db714511767c)
- [Architecture backend](https://app.notion.com/p/4108ebd8a87381c78418df7ac0389920)
- [Moteur de règles](https://app.notion.com/p/40e8ebd8a8738166aa92da44bdbee351)
- [Méthode de gestion de projet](https://app.notion.com/p/40d8ebd8a8738114950ad1ed338df0a4)
- [Questions pour l'encadrant](https://app.notion.com/p/40d8ebd8a87381dea738c045072ff934)

La consulter quand une tâche demande plus de contexte que ce fichier. Notion sert à préparer le travail ; ce qui est décidé est reporté dans le dépôt (`docs/`, ADR). En cas de contradiction, **ce fichier et `docs/` font foi**.

## Collaboration avec Claude

- Projet étudiant : rester **simple**, ne pas sur-concevoir. Proposer le minimum qui répond au besoin.
- Être **pédagogique** : expliquer les choix, ne pas tout faire à la place du développeur sauf demande explicite.
- Répondre en **français**.
- **Ne jamais committer ni pousser** sans demande explicite.
- Ne pas créer de dossiers ou de fichiers « pour plus tard » : un dossier apparaît avec son premier code.

## Stack

| Couche | Choix |
| --- | --- |
| Backend | NestJS (TypeScript) |
| ORM | TypeORM |
| Base | PostgreSQL, colonne `jsonb` pour les attributs des étudiants |
| Frontend | React (TypeScript) + Vite, application monopage |
| Tests | Jest (backend), Vitest + React Testing Library (frontend) |
| CI/CD | GitHub Actions |

Les décisions et leurs justifications sont dans `docs/adr/`. Ne pas changer de technologie sans nouvel ADR.

## Arborescence

```
backend/            API NestJS
frontend/           application React
docs/               documentation officielle (Markdown)
  adr/              décisions d'architecture
.github/            modèles de PR et d'issues, workflows CI/CD
```

### Backend : découpage par domaine

```
backend/src/
├── auth/           connexion, gardes, rôles
├── users/          comptes (email, mot de passe haché, rôle student | admin)
├── students/       étudiants (attributs jsonb, vœux), reliés à un compte
├── destinations/   catalogue des universités
├── rules/          moteur de règles
├── assignments/    exécutions et algorithms/
└── database/       connexion, migrations, seed
```

- Chaque module contient son contrôleur, son service, ses entités (`*.entity.ts`) et ses `dto/`.
- Ne pas regrouper tous les DTO ou toutes les entités dans un dossier global.
- Les entités restent dans leur module (`autoLoadEntities`).
- Tables créées par des **migrations**, en local comme en ligne ; jamais de `synchronize`.

## Moteur de règles

- **Attribut** : donnée d'un étudiant (clé, nom, type, paramètres de génération), stockée dans sa map `jsonb`. Chaque attribut a sa propre seed, dérivée de la seed globale et de sa clé : en ajouter un ne modifie jamais les valeurs existantes. Une seed propre peut remplacer la dérivation (`attributes.seed`) et se change à chaud (ADR 0010).
- **Critère** : usage d'un attribut dans une configuration : poids (négatif si une valeur haute est défavorable), diviseur (normalisation entre 0 et 1), seuil optionnel (`minimum` ou `maximum`, en valeur brute).
- **Calcul** : les seuils éliminent d'abord, puis score = somme des `poids × valeur / diviseur`.
- **Départage** : comparaison des contributions selon l'ordre de critères défini par l'admin, puis identifiant le plus grand.
- **Validation** avant calcul : configuration, puis données. Une valeur manquante lève une **exception** : ne jamais calculer avec des données incomplètes.
- **Exécutions immuables** : chaque lancement sauvegarde ses paramètres, ses données d'entrée et ses résultats, et doit pouvoir être rejoué à l'identique.
- Le calcul se fait **en mémoire**, en TypeScript ; pas de requêtes SQL sur les clés du JSON.
- Les **algorithmes** sont des **fonctions pures** (données en entrée, affectation en sortie, aucun accès à la base).

## Bonnes pratiques

### Sécurité

- Permissions vérifiées **côté serveur**, sur chaque route : gardes NestJS et décorateur `@Roles('admin')`.
- Un étudiant ne voit et ne modifie que **ses** données : le service filtre avec l'id de l'utilisateur connecté, **jamais** avec un id envoyé par le client.
- Mots de passe hachés, sessions sécurisées, protection contre le Top 10 OWASP.
- Aucun secret dans le code ni dans l'historique : `.env` (non commité) et `.env.example` documenté.
- Les variables `VITE_` sont visibles dans le navigateur : jamais de secret dedans.
- Pas d'inscription publique : comptes créés par le générateur et le seed.

### Accessibilité (RGAA / WCAG AA)

- HTML sémantique, titres hiérarchisés, un libellé sur chaque champ ; ARIA seulement si nécessaire.
- Contrastes 4,5:1 ; l'information n'est jamais portée par la seule couleur.
- Texte alternatif pertinent ; images décoratives ignorées.
- Erreurs de formulaire explicites, liées au champ, avec une suggestion de correction.
- La carte a toujours une vue liste équivalente, qui sert aussi de repli si le fond de carte ne répond pas.
- Dans les tests, rechercher les éléments par rôle et libellé (`getByRole`, `getByLabelText`).

### Tests

- Les tests se lancent en **une seule commande**, sans connexion réseau : les services externes sont simulés.
- À couvrir en priorité : moteur de règles, algorithmes, absence de paire bloquante (Gale-Shapley), reproductibilité du générateur, rejeu d'une exécution à l'identique, exception sur valeur manquante, permissions.
- Tout nouveau code est accompagné de ses tests.

### Code

- Pas de code mort, pas de fichiers orphelins, pas de code commenté laissé « au cas où ».
- Linter et formateur appliqués ; la CI échoue s'ils ne passent pas.
- Dépendances verrouillées (lockfile commité).
- Une seule langue pour la documentation.

## Git et contributions

- Branches longues : `dev` (par défaut) et `main`, protégées : pas de push direct, PR relue, CI verte obligatoire.
- Chaque travail part d'une **issue**, sur une branche dédiée, et revient par une **PR reliée à son issue** (`Closes #n`).
- **Une issue = une PR = quelques heures à deux jours de travail.** Plus gros : découper.
- Ne pas lier plusieurs issues à une même PR, sauf modifications indissociables.
- Convention de commits commune (Conventional Commits : `feat:`, `fix:`, `docs:`, `chore:`, `test:`…).
- Les spikes (explorations) vivent sur une branche à part et ne sont jamais mergés tels quels.
- La checklist du modèle de PR est la **Definition of Done** : lint et tests, tests du nouveau code, documentation à jour, accessibilité vérifiée, aucun secret, CHANGELOG mis à jour.

## CI/CD

- **CI** (`.github/workflows/CI.yaml`) : à chaque PR vers `dev` et `main` : lint, tests, build, pour `backend/` et `frontend/`.
- **CD** : sur push (c'est-à-dire un merge), jamais à l'ouverture d'une PR.
  - `.github/workflows/deploy.yaml` : déploiement de l'API puis du frontend sur Vercel, sur push sur `main` (ADR 0008).
  - `.github/workflows/CD.yaml` : sur push sur `main`, copie vers le dépôt de rendu.
- Les secrets du pipeline sont dans les secrets GitHub.

## Documentation et versions

- Documentation officielle en Markdown dans `docs/`, modifiée par PR comme le code. Pas de wiki.
- **ADR** : un fichier par décision dans `docs/adr/` (numéro, date, statut, contexte, options envisagées, décision, conséquences). On ne réécrit pas un ADR : on en crée un nouveau qui le remplace. Les arguments portent sur **notre** projet, pas sur la technologie en général.
- **CHANGELOG** au format Keep a Changelog : chaque PR visible ajoute une ligne dans `[Unreleased]`.
- **Versionnage sémantique** : une version taguée et une GitHub Release à chaque suivi ; `1.0.0` quand les fonctionnalités sont gelées.
- Le README déclare l'usage de l'IA (outils et usages). Toute donnée produite par une IA est vérifiée et rattachée à une source réelle.

## Données

- Destinations réelles, chaque donnée **sourcée**. Photos sous licence libre uniquement (auteur, licence, texte alternatif), jamais récupérées sur un moteur de recherche ni sur le site d'une université.
- Conditions d'accès (places, GPA minimum, niveau d'anglais) fictives mais cohérentes.
- Aucune référence à une école existante (nom, logo, couleurs, vocabulaire interne).

## Commandes

À compléter une fois les projets générés :

```bash
# backend
cd backend && npm install
npm run start:dev
npm test

# frontend
cd frontend && npm install
npm run dev
npm test
```

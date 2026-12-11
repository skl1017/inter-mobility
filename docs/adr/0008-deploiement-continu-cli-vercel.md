# ADR 0008 : Déploiement continu par la CLI Vercel depuis GitHub Actions

- **Date** : 2026-12-11
- **Statut** : Accepté
- **Complète** : [ADR 0006](0006-hebergement-vercel.md)

## Contexte

L'[ADR 0006](0006-hebergement-vercel.md) choisit Vercel pour le frontend et
l'API. Le sujet exige que chaque merge sur `main` mette à jour automatiquement
l'environnement en ligne, avec les secrets du pipeline dans les secrets GitHub.
Dans notre flux ([ADR 0005](0005-branching-strategy.md)), le travail est
intégré en continu sur `dev`, tandis que `main` ne reçoit que les versions
livrées.

Le dépôt appartient au compte GitHub personnel d'un membre du binôme, alors que
les projets Vercel sont sur le compte de l'autre membre. L'import Git de Vercel
exige que son application GitHub soit installée par le propriétaire du dépôt :
depuis un autre compte, Vercel propose seulement de forker le dépôt, et le fork
ne recevrait pas les merges du dépôt principal.

## Options envisagées

### Option A : import Git par le propriétaire du dépôt

- Avantages : aucune configuration dans le dépôt, prévisualisations
  automatiques des PR.
- Inconvénients : les projets Vercel dépendent du compte du propriétaire, que
  l'autre membre ne peut pas administrer avec l'offre gratuite ; le déploiement
  n'apparaît pas dans le pipeline du dépôt.

### Option B : CLI Vercel lancée par GitHub Actions

- Avantages : le déploiement est décrit dans un workflow, versionné et relu en PR
  comme le reste ; il ne dépend pas du propriétaire du dépôt GitHub ; il ne
  s'exécute qu'après un merge.
- Inconvénients : quatre secrets à créer dans GitHub ; pas de prévisualisation
  automatique des PR.

## Décision

**Option B.** Un workflow dédié, `deploy.yaml`, déploie en production l'API
puis le frontend sur chaque push sur `main`, avec `vercel pull`,
`vercel build --prod` et `vercel deploy --prebuilt --prod`. L'API passe en
premier, car son build applique les migrations. Les projets Vercel ne sont pas
reliés au dépôt Git.

Aucun environnement de prévisualisation n'est déployé pour `dev` : chaque
déploiement Preview a une URL différente, alors que le frontend (URL de l'API
au build) et l'API (origine autorisée par CORS) ont besoin d'adresses fixes.
Il faudrait des domaines stables et une base Neon de plus, une complexité que
le projet ne justifie pas.

## Conséquences

- Un merge sur `main`, la branche principale, met à jour la production, comme
  l'exige le sujet. Le travail mergé sur `dev` n'est visible en ligne qu'après
  une livraison sur `main`.
- Les secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_BACKEND_PROJECT_ID` et
  `VERCEL_FRONTEND_PROJECT_ID` sont ajoutés dans les secrets GitHub par le
  propriétaire du dépôt.
- Les variables d'environnement de l'application restent configurées dans
  l'environnement Production des projets Vercel, comme le prévoit l'ADR 0006.
- `CD.yaml` garde la copie vers le dépôt de rendu, sur `main`.
- Les dossiers `.vercel/` créés par `vercel link` ne sont jamais commités.
- La version de la CLI Vercel est fixée dans le workflow et mise à jour par PR.

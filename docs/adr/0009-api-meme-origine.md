# ADR 0009 : Le frontend appelle l'API sur sa propre origine

- **Date** : 2026-12-14
- **Statut** : Accepté
- **Complète** : [ADR 0006](0006-hebergement-vercel.md) et [ADR 0007](0007-authentication.md)

## Contexte

Le frontend et l'API sont deux projets Vercel, donc deux domaines
(`inter-mobility.vercel.app` et `inter-mobility-api.vercel.app`). La session
([ADR 0007](0007-authentication.md)) repose sur un cookie `HttpOnly` en
`SameSite=Lax`. Un navigateur n'envoie pas ce cookie sur un appel `fetch`
vers un autre site : en production, la connexion échouerait alors qu'elle
fonctionne en local grâce au proxy `/api` de Vite.

## Options envisagées

### Option A : réécrire `/api` vers l'API dans Vercel

- Avantages : le navigateur ne voit qu'une origine, donc le cookie est envoyé ; aucun changement de code ; la configuration reste dans `frontend/vercel.json`.
- Inconvénients : l'adresse de l'API est écrite dans `vercel.json` ; le frontend doit appeler `/api` avec `VITE_API_BASE_URL=/api`.

### Option B : `SameSite=None; Secure` et CORS avec identifiants

- Avantages : pas de réécriture.
- Inconvénients : affaiblit la protection contre les requêtes inter-sites que ce cookie assure ; CORS avec identifiants à maintenir ; le navigateur peut bloquer les cookies tiers.

## Décision

Option A. Le frontend appelle `/api/...` sur sa propre origine. Vercel transmet ces appels à l'API. En local, le proxy de Vite joue le même rôle.

## Conséquences

- La variable `VITE_API_BASE_URL` du projet Vercel du frontend doit valoir `/api` (à régler à la main dans Vercel).
- L'adresse de l'API est dans `frontend/vercel.json` : à mettre à jour si le projet API change de nom.
- Le cookie `SameSite=Lax` reste valable, sans changement.

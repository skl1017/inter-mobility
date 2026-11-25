# Frontend

Application React monopage de la plateforme Inter mobilité, construite avec
TypeScript et Vite.

## Développement local

Dans un premier terminal, démarrer l'API sur le port `3000` :

```bash
cd backend
npm run start:dev
```

Puis démarrer le frontend :

```bash
cd frontend
npm ci
npm run dev
```

Vite relaie les requêtes `/api` vers `http://localhost:3000`. La page
d'accueil étudiant vérifie cette connexion via `/api/health`. Pour utiliser une
autre base d'API, définir `VITE_API_BASE_URL` dans l'environnement du frontend.

Les couleurs et typographies provisoires sont centralisées dans
`src/styles/tokens.css` ; elles seront remplacées par les design tokens de la
charte graphique.

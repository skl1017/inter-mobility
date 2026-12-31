# Décisions d'architecture (ADR)

Chaque décision structurante est consignée dans un fichier numéroté, à partir du [gabarit](0000-template.md).

Un ADR ne se réécrit pas : pour changer une décision, on en crée un nouveau, et l'ancien passe au statut « Remplacé ».

| N° | Titre | Statut |
| --- | --- | --- |
| [0001](0001-database.md) | Base de données : PostgreSQL, relationnel + colonne JSON | Accepté |
| [0002](0002-backend-nestjs.md) | Backend : NestJS | Accepté |
| [0003](0003-orm-typeorm.md) | ORM : TypeORM | Accepté |
| [0004](0004-rules-engine.md) | Moteur de règles | Accepté |
| [0005](0005-branching-strategy.md) | Stratégie de branches | Accepté |
| [0006](0006-hebergement-vercel.md) | Hébergement sur Vercel et Neon | Accepté |
| [0007](0007-authentication.md) | Authentification par sessions en base | Proposé |
| [0008](0008-deploiement-continu-cli-vercel.md) | Déploiement continu par la CLI Vercel | Accepté |
| [0009](0009-api-meme-origine.md) | Le frontend appelle l'API sur sa propre origine | Accepté |
| [0010](0010-regeneration-des-donnees-en-direct.md) | Changer les seeds en direct, sans détruire la base | Accepté |
| [0011](0011-carte-leaflet-openstreetmap.md) | Carte avec Leaflet et les tuiles OpenStreetMap | Proposé |

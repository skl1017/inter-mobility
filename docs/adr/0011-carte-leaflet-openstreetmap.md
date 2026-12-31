# ADR 0011 : Carte avec Leaflet et les tuiles OpenStreetMap

- **Date** : 2026-12-31
- **Statut** : Proposé

## Contexte

L'espace étudiant doit montrer les 50 destinations sur une carte du monde (issue #73). La carte défile avec un curseur, se zoome, et regroupe les points proches quand on dézoome. Chaque point doit s'atteindre au clavier, et les tests se lancent sans réseau.

`docs/architecture.md` prévoyait un fond en tuiles, avec une bibliothèque et un fournisseur à choisir.

## Options envisagées

### Option A : planisphère Leaflet et tuiles OpenStreetMap

- Avantages : toutes les destinations visibles d'un coup ; fond détaillé jusqu'à la ville ; déplacement, molette et tactile fournis ; aucune clé ni compte à gérer.
- Inconvénients : dépend d'un service externe, qui voit l'adresse IP des visiteurs ; le regroupement est à notre charge ou demande une extension.

### Option B : globe SVG avec `d3-geo` et des contours embarqués

Cette option a été réalisée puis comparée à la première.

- Avantages : aucun service externe ; se teste sans réseau.
- Inconvénients : la moitié du monde est toujours cachée ; ni villes ni routes ; zoom et déplacement à écrire nous-mêmes.

### Option C : MapLibre GL et des tuiles vectorielles

- Avantages : globe et planisphère, zoom et regroupement déjà fournis.
- Inconvénients : demande WebGL, absent de jsdom ; points dessinés dans un canvas, donc à rendre accessibles à part.

## Décision

**Option A.** Pour choisir une destination, l'étudiant gagne à voir toutes les universités à la fois, puis à zoomer jusqu'à la ville.

Les points ne sont pas des marqueurs Leaflet mais des liens et des boutons React placés au-dessus de la carte : ils sont utilisables au clavier sans code particulier.

## Conséquences

- Si OpenStreetMap ne répond pas, les points restent affichés sur un fond uni et la vue liste reste disponible. Prévenir l'étudiant est l'objet de l'issue #76.
- Le serveur de tuiles d'OpenStreetMap est gratuit mais sans garantie, et réservé à un usage modéré : suffisant pour un projet pédagogique. L'attribution doit rester affichée. Changer de fournisseur revient à changer une adresse dans `WorldMap.tsx`.
- L'animation de zoom de Leaflet doit rester active : sans elle, Leaflet retire toutes les tuiles à chaque zoom et la carte clignote. Les points suivent les tuiles par une transition CSS de même durée.
- Le regroupement (`frontend/src/lib/clusterDestinations.ts`) compare toutes les paires de destinations : convient à 50 destinations, à revoir pour plusieurs centaines.
- Deux universités au même endroit resteraient groupées au zoom maximal : il faudrait alors lister les membres du groupe. Ce n'est pas le cas dans le catalogue actuel.

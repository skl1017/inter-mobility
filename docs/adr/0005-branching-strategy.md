# ADR 0005 : Stratégie de branches

- **Date** : 2026-11-09
- **Statut** : Accepté

## Contexte

Le projet est développé en binôme, avec des livraisons à chaque suivi. Le sujet demande une stratégie de branches documentée, une relecture du code et une CI qui bloque le code défaillant.

Le déploiement (CD) se déclenche sur un push sur `main` : tout ce qui arrive sur `main` part en ligne.

## Options envisagées

### Option A : `main` seule (trunk-based)

- Avantages : le plus simple ; une seule branche longue.
- Inconvénients : chaque merge part en ligne, même en cours de suivi ; pas d'endroit pour assembler et vérifier plusieurs fonctionnalités avant une livraison.

### Option B : deux branches longues, `dev` et `main`

- Avantages : `dev` intègre le travail au fil de l'eau, `main` ne reçoit que des versions livrables ; le déploiement suit le rythme des suivis.
- Inconvénients : une étape de merge en plus (`dev` → `main`) à chaque livraison.

### Option C : Git Flow complet (`develop`, `main`, `release/*`, `hotfix/*`)

- Avantages : modèle très cadré, adapté à plusieurs versions maintenues en parallèle.
- Inconvénients : trop lourd pour un binôme et une seule version en ligne.

## Décision

**Option B.**

- `dev` : branche par défaut, où arrivent toutes les PR de travail.
- `main` : versions livrées. On y merge `dev` à chaque suivi, ce qui déclenche le déploiement, puis on tague la version.
- Branches de travail : une par issue, créées depuis `dev`, nommées en anglais avec un préfixe de type (`feat/`, `fix/`, `docs/`, `chore/`, `test/`, `ci/`), par exemple `feat/rules-engine-score`.
- Branches de spike (`spike/…`) : poussées pour garder la trace, **jamais mergées**.
- `dev` et `main` sont **protégées** : pas de push direct, une relecture approuvée et une CI verte sont obligatoires avant tout merge.
- Les PR de travail sont mergées en **squash** : une issue donne un seul commit sur `dev`.
- Les livraisons (`dev` → `main`) sont mergées avec un **merge commit** : il relie `main` à l'historique de `dev`, ce qui évite qu'une livraison réaffiche les précédentes ou crée de faux conflits.

## Conséquences

- La protection repose sur deux **rulesets** GitHub (Settings → Rules → Rulesets), « Protect dev » et « Protect main » : PR obligatoire, une approbation, discussions résolues, pas de suppression ni de force push. Seule différence : squash uniquement sur `dev`, merge commit uniquement sur `main`.
- **Reste à configurer** : la CI verte n'est pas encore exigée. Il faut d'abord que la CI tourne sur les PR vers `dev` **et** vers `main`, puis ajouter ses jobs comme « status checks » obligatoires dans les deux rulesets.
- Une branche construite sur une autre branche de travail doit être rebasée sur `dev` après le merge en squash de la première.
- Le déroulé complet d'une contribution est décrit dans [CONTRIBUTING.md](../../CONTRIBUTING.md).

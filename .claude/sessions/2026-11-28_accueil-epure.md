# Session TL — 2026-11-28 (suite) : français simple Droits et devoirs, accueil épuré

## Réalisé (tout en production, v1.37.0)
- **Français simple « Droits et devoirs »** (#172, v1.35.1) : 119 explications ; journal #173.
- **Batch « Accueil épuré »** (liste archivée), né du retour d'un proche : « 7 boutons, on se sent perdu ».
  - **Carte A, bienvenue** (#174, v1.36.0) : écran de bienvenue plein vert (variante B), puis choix du titre sans « En savoir plus ».
    - Écrans distingués par `step` dans l'état d'historique ; transitions par « écran » (`screenOf`) ; entrée périmée sans affichage (`isStaleFirstVisitEntry`, `src/lib/first-visit.ts`).
    - Journal #175.
  - **Carte B, accueil épuré** (#176, v1.37.0) : accueil = 4 étapes + message de lancement (2 lignes) + pied.
    - Étape 2 toujours vers `/examen-blanc` ; « Affichage » devient « Réglages » (titre visé + « Changer », absent en examen) ; « Derniers examens » sur `/examen-blanc` ; « Vos thèmes » cliquables dans la révision ; lien officiel dans les mentions légales.
    - Journal #177.
- TNR en production verte après chaque merge (45 passés).
- Canevas : page « Carte · Accueil épuré » (clair, sombre, grand écran, marquée livrée) ; « Application actuelle » à jour en v1.37.0.
- Tableau de bord nettoyé : #160, #161, #164, #165 et #168, mergées, retirées. Plus aucune entrée Test civique.

## Décisions du jour (utilisateur)
- Proposition « Votre parcours » groupé rejetée. Retenus :
  - bienvenue B plein vert, bouton jaune ;
  - accueil réduit au minimum ;
  - étape 2 qui passe toujours par « Examen blanc » ;
  - 2 cartes, A puis B.
- Pas de transition choix du titre → accueil sur Android Chrome (déjà le cas en prod, non reproduit en simulation) : « tant pis, faisons sans ». Carte bug au Backlog pour mémoire (https://trello.com/c/2vShTeph).
- Laissé : à texte 200 %, « Bienvenue » dépasse un peu dans la marge.

## Reste à faire
- Français simple : « Vie en société », puis « Histoire, géographie et culture » (même chaîne). Proposé, go pas encore donné.
- Toujours en suspens depuis le matin : comm (modèle de message, flyer A5), Search Console à regarder, post LinkedIn lundi 2026-11-30.

## Blockers / points ouverts
- Aucune PR ouverte (vérifié). Todo, En cours et En review / test vides.
- Branche locale `proto/accueil-compact` (prototype, jamais poussée) : peut être supprimée.
- Worktrees dev et revue en HEAD détaché. Aucun serveur lancé par la session.

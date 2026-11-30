# Redesign Projet 97 : « C renforcée »

Référence visuelle : `mockups/*.dc.html` (sections « Après »), validées le 2026-11-30.
Ouvrables telles quelles dans un navigateur.

## Intention

L'interface actuelle est jugée ni belle, ni pratique, et « générée par IA ».
Cible : noir franc, grand « 97 » comme indicateur d'état, SOS rouge plein à portée de pouce.

## Objectifs

- Appliquer les 5 écrans : Protection, Réglages, Urgence, Code PIN, Archives.
- Conserver toutes les fonctions, tous les états et les 4 langues (fr, en, he, ar).

## Hors périmètre

- Logique : voix, secousses, SOS, notifications, SMS, réseau, swipe.
- Textes codés en dur non traduits, PIN en clair dans `localStorage`,
  secousse infinie du PIN erroné, réglage « réseau Guardian » sans contrôle.
- Nouvelles dépendances, migration hors Tailwind CDN.

## Changements visibles validés

- Orbe animée remplacée par le « 97 » (blanc actif, gris inactif).
- Alerte reçue remontée en haut de Protection (ambre).
- Cartes remplacées par des listes à filets ; archives en liste chronologique.
- Barre d'onglets : icônes et libellés, onglet actif en pastille blanche.
- Urgence : fond rouge, état d'envoi et nombre de gardiens en haut, carte au centre.
- Menu langue sans drapeaux emoji.
- Droite à gauche : clavier PIN et numéros de téléphone forcés en `ltr`.

## Approches

- **Retenue :** nouveaux tokens et classes `p97-*` dans `index.html`, JSX des composants adapté. Suit l'existant.
- Écartée : migration Tailwind compilé. Dépendances et risque sans lien avec la demande.
- Écartée : thème par simple changement de couleurs. Ne reproduit pas la mise en page validée.

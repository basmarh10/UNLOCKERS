# Refonte coopérative des énigmes (Alan)

> Plan de la refonte demandée le 03/12/2026 : des énigmes plus élaborées, plus originales, vraiment coopératives,
> inspirées des jeux coop (The Big Walk, Keep Talking and Nobody Explodes, We Were Here, Operation: Tango).
> La pharmacie v3 sert de modèle (`docs/modules/pharmacie.md`).

## Les règles communes

1. **3 joueurs minimum.** Une version à 2 n'existe que pour survivre au départ d'un joueur (redistribution).
2. **Personne n'est un clavier.** Chaque téléphone a quelque chose à chercher ET quelque chose à faire.
3. **Au moins un vrai geste** par énigme : faire glisser, maintenir, tourner, écouter, pointer. Pas que des boutons.
4. **Information croisée** : aucune pièce ne suffit seule, et au moins un indice doit passer par la voix.
5. **Un déclic** par énigme (motif caché, double sens, piège) plutôt qu'un calcul.
6. **Un moment de synchronisation** quand c'est possible (agir ensemble, au bon moment).
7. Partie de 5 à 8 minutes par énigme, solution vérifiable dans le bac à sable.

## Shanghai 1941

### 1. La pharmacie (faite, v3)
Lettre à message caché, armoire en chinois, loupe sur les étiquettes, courbe de fièvre et posologie.

### 2. La morgue : « Les lanternes » (refonte de l'autopsie)
- **Inspiration** : le garde à éviter, la lumière qui révèle.
- **Écran** : la morgue dans le noir, 5 corps sous des draps, le gardien qui fait sa ronde.
- **Chaque téléphone est une lanterne** : en faisant glisser le doigt, on éclaire une zone d'un corps (bras, cou, main, dos) que les autres ne voient pas. Le tatouage de la Bande Verte est découpé : chacun voit un morceau différent sur des corps différents. Il faut reconstituer le motif à voix haute (« j'ai une queue de dragon sur le 3 »).
- **Le guetteur** : un joueur entend les pas du gardien (son sur son téléphone seulement, de plus en plus fort). À son signal, TOUT LE MONDE doit éteindre sa lanterne (maintenir un bouton) avant 3 s, sinon erreur.
- **Fin** : désigner le corps, puis retrouver la balle et l'arme comme avant (la planche des armes reste).

### 3. Le standard téléphonique (à la place du télégramme, si on ne garde pas celui de Basma)
- **Inspiration** : le puzzle des micros de The Big Walk (un joueur entend sans voir, les autres voient sans entendre).
- **Écran** : le standard à fiches, 8 lignes avec leur lampe.
- **L'opératrice** porte le casque : son téléphone joue l'appel (rythmes de sonnerie et voix codée en tons). Elle seule entend.
- **Les brancheurs** : chacun a 4 des 8 prises sur son téléphone et branche les câbles en les faisant glisser.
- **L'annuaire** (en chinois et japonais avec lexique) dit quel rythme correspond à quel poste.
- **Synchronisation** : pour écouter l'appel Ma ↔ Kuroda il faut brancher les deux bouts EN MÊME TEMPS (deux joueurs maintiennent leur câble), sinon l'appel coupe.

## Florence 1503

### 4. Le codex miroir : « Les bandes déchirées »
- **Déclic** : la page de Léonard a été déchirée en bandes verticales. Deux joueurs ont chacun la moitié des bandes, en écriture miroir.
- **Geste** : remettre les bandes dans l'ordre en les faisant glisser ; le dessin de la machine continue d'une bande à l'autre, c'est ce qui permet de les raccorder (« ma bande finit par une roue coupée en haut »).
- Une fois recollée, la phrase en italien se lit (au miroir), le lexique la traduit, et l'opérateur actionne les pièces sur l'écran avec la légende des signes.

### 5. Les pigments : « À plusieurs mains »
- **Geste partagé** : chaque joueur tient UN ou deux pots sur son téléphone et verse en MAINTENANT le doigt (la quantité dépend de la durée).
- **Écran** : la fresque et le mélange qui change de couleur en direct dans le godet.
- **Information** : un seul joueur voit la vraie couleur à atteindre (« à la lumière de la bougie » ; les autres la voient faussée), le carnet de recettes donne les proportions en italien (« due parti di… »), la règle de l'orpiment reste.
- **Synchronisation** : verser à deux en même temps, « plus de jaune, stop ! ». Valider quand la teinte est assez proche.

### 6. Les engrenages : « L'établi partagé »
- **Inspiration** : les énigmes spatiales de We Were Here.
- **L'établi est découpé** en 3 sections, une par téléphone (gauche : manivelle, milieu, droite : aile).
- **Geste** : chacun pose et fait tourner des roues de tailles différentes dans sa section ; une roue posée au bord doit s'engrener avec celle du voisin, à la même hauteur (« ma roue sort en case 4 du bord droit »).
- **Écran** : la machine complète apparaît seulement quand on actionne l'essai ; elle tourne, se bloque ou fait monter l'aile.
- La roue fêlée et la note de Léonard sur le sens de l'aile restent comme contraintes.

## Néo-Paris 2087

### 7. Les drones : « Infiltration »
- **Inspiration** : Operation: Tango (agent sur le terrain, hacker à distance).
- **L'agent** ne voit que les 3 × 3 cases autour de lui et se déplace.
- **Le hacker** voit le plan entier et les rondes des drones (qui bougent en temps réel), mais pas l'agent.
- **Le technicien** ouvre et ferme les portes laser, chacune pendant quelques secondes.
- Temps réel (le `tick` du serveur) : il faut annoncer « drone dans 2 secondes », « porte ouverte, vas-y ».

### 8. La mélodie : « Le chœur »
- **Inspiration** : Big Walk encore : un seul entend.
- **L'auditeur** (casque) entend la mélodie de la serrure vocale ; il change à chaque manche.
- **Les pads sont répartis** : chaque autre joueur n'a que 2 ou 3 notes sur son téléphone. Il faut jouer la mélodie ENSEMBLE, chacun sa note au bon moment, comme un carillon à plusieurs.
- Trois manches de plus en plus longues ; le rythme compte à la dernière.

### 9. Les hologrammes : « L'interrogatoire »
- **Chaque joueur interroge** les hologrammes sur son téléphone (questions à choisir) ; les réponses n'arrivent QUE sur son téléphone.
- **Déclic** : un seul fondateur ment, et ses réponses contredisent celles qu'il a données à un autre joueur. Il faut comparer à voix haute pour trouver la contradiction.
- Les cases à barrer restent.

## Final : le coffre-fort
Logique de Basma, écran de Sara : inchangé par cette refonte.

## Ordre de travail proposé
1. Pharmacie (fait) · 2. Pigments · 3. Mélodie · 4. Morgue · 5. Hologrammes · 6. Codex · 7. Drones · 8. Engrenages · 9. Standard (selon la décision sur le télégramme).
Chaque énigme : fiche → code par Codex → relecture et test à l'écran par Claude → commit.

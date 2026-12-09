# Énigmes des 3 époques

> Proposition d'Alan (rôle C, conception des énigmes), à valider en équipe. Lore : [lore.md](lore.md).
> Les fiches détaillées de chaque module sont dans `modules/<id>/README.md` et `docs/modules/`.

## Principes (valables pour toutes les énigmes)

1. **Rapide** : une énigme se résout en 1 à 2 minutes. Une partie = une époque = 3 énigmes + le coffre-fort final, environ 5 minutes.
2. **Original mais simple** : on réfléchit, on parle, on observe. Pas de calcul long (leçon du télégramme : soustraire 16 chiffres n'est pas dur, c'est pénible).
3. **Personne ne peut résoudre seul** : l'écran montre l'objet, chaque téléphone a une pièce différente.
4. **Les langues obligent à se parler** : un document en langue étrangère (chinois, italien…) va chez un joueur, son **lexique chez un autre**. Le texte étranger n'est jamais seul avec sa traduction : c'est ce qui donne du sens à la langue, quel que soit le nombre de joueurs.
5. **Difficulté graduelle selon le nombre de joueurs** : à 2, l'énigme de base ; à 3 et 4, une étape ou une contrainte en plus (un leurre, une règle, une pièce de plus), jamais un mur.
6. **Variété** : chaque énigme est générée au hasard (graine par partie) et chaque époque a son propre lot d'énigmes : on ne rejoue jamais deux fois la même partie.
7. **Debug** : chaque module d'Alan exporte `debug.solution` et `debug.solve`, visibles dans le bac à sable (`phone/sandbox.html`, jamais en ligne).

## Les époques

| Ordre | Époque | Anomalie | Énigmes | Fin |
|---|---|---|---|---|
| 1 | **Shanghai, avril 1941** | Le Sérum de l'Aube | Pharmacie · Autopsie · Télégramme (Basma) | Coffre-fort |
| 2 | **Florence, 1503** | Un engrenage en alliage de 2087 dans la machine volante de Léonard | Codex miroir · Pigments · Engrenages | Coffre-fort |
| 3 | **Néo-Paris, 2087** | Le laboratoire du Cartographe sous la tour Eiffel végétalisée | Drones · Mélodie · Hologrammes | Coffre-fort + révélation |

Florence remplace les Andes du lore (plus facile à reconnaître pour un public, et très visuelle). Néo-Paris garde la révélation finale : le Cartographe est le fondateur de l'Agence.

---

## Shanghai 1941

### Pharmacie (`pharmacy`, Alan) · version 2

Le patient de la chambre 12 a besoin du bon flacon.

- **Écran** : l'armoire et ses flacons (couleur de bouchon + symbole).
- **Pièces** : ordonnance (français) · registre **en chinois seulement** (奎宁 → ◆) · **lexique** chinois → français · fiche des bouchons contaminés · cahier des doses.
- **Langue** : le registre et le lexique sont toujours sur deux téléphones différents.
- **Difficulté** : 2 joueurs, 4 flacons et 1 couleur interdite, dose fixe. 3 joueurs, 6 flacons, 2 couleurs interdites et le cahier des doses. 4 joueurs, la même chose avec chaque pièce sur un téléphone différent.

### Autopsie (`autopsy`, Alan) · remplace l'ancienne morgue

La morgue a reçu 5 corps cette nuit. Gu Sanye est sous l'un des draps.

- **Écran** : 5 corps sous des draps, et la **lanterne du gardien** qui balaie la salle (elle passe d'un drap à l'autre toutes les 2 s).
- **L'examinateur** (un seul joueur) peut soulever un drap : il voit le corps **sur son téléphone uniquement**, pendant 4 s. Soulever un drap quand la lanterne l'éclaire = **erreur** (le gardien vous voit).
- **Les autres** ont chacun un morceau du signalement de Gu Sanye (tatouage de la Bande Verte, dent en or, cicatrice…).
- **Étape 2** : sur le bon corps, l'examinateur trouve la balle (calibre, rainures). Un autre joueur a la planche des armes : le Mauser C96 désigne le Juntong. Choisir la bonne arme résout le module.
- **Difficulté** : 2 joueurs, 2 traits à vérifier ; 3, 3 traits ; 4, 4 traits et la lanterne plus rapide.

### Télégramme (`telegram`, Basma)

Module de Basma. Proposition d'équilibrage envoyée : 2 groupes au lieu de 4 et une clé d'un seul chiffre.

---

## Florence 1503 · L'atelier de Léonard

### Codex miroir (`codex`, Alan)

Léonard écrit à l'envers, de droite à gauche, et en italien.

- **Écran** : la machine volante, avec 6 pièces numérotées.
- **Le lecteur** voit une page du codex **en écriture miroir** (astuce réelle : tenir le téléphone devant un miroir, ou lire à l'envers) : « Prima la LEVA, poi la RUOTA… ».
- **Le traducteur** a le lexique italien → français.
- **L'opérateur** a des boutons en français (levier, roue, corde…) et doit les actionner dans l'ordre.
- **Difficulté** : 2 joueurs, 3 étapes (le lecteur a aussi le lexique, l'opérateur appuie) ; 3 joueurs, 4 étapes ; 4 joueurs, 4 étapes et une phrase piège (« NON la vela »).

### Pigments (`pigments`, Alan)

Une fresque est inachevée : il faut retrouver la couleur exacte qui manque.

- **Écran** : la fresque, avec la zone manquante peinte dans la couleur cible, et les pots fermés (étiquettes en italien, sans couleur visible).
- **Pièces** : le carnet de recettes (pigment → couleur, en italien : *lapislazzuli = azzurro*) · le lexique des couleurs (*azzurro = bleu*) · une règle d'atelier.
- **Action** : choisir les pots à mélanger, puis « Mélanger ». Le mélange suit l'intuition de tout le monde : bleu + jaune = vert, rouge + blanc = rose…
- **Difficulté** : 2 joueurs, 2 pots ; 3 joueurs, une règle (« l'orpiment est un poison, jamais avec le blanc de plomb ») ; 4 joueurs, 3 pots (« vert clair » = bleu + jaune + blanc).

### Engrenages (`gears`, Alan)

La machine doit faire monter l'aile.

- **Écran** : un train d'engrenages animé, avec une manivelle et deux chemins possibles.
- **Pièces** : la note de Léonard (« l'aile monte quand la dernière roue tourne dans le sens des aiguilles ») · l'état des roues (« la roue du lion est fêlée », qui ferme un chemin) · la règle des roues sur le même axe (elles tournent ensemble).
- **Raisonnement** : deux roues qui s'engrènent tournent en sens inverse. On compte les roues du bon chemin, on choisit le chemin et le sens de la manivelle. Aucun calcul, juste « pair ou impair ».
- **Difficulté** : 3 roues à 2 joueurs, 5 roues et un axe partagé à 4.

---

## Néo-Paris 2087 · Le laboratoire du Cartographe

### Drones (`drones`, Alan)

Traverser le laboratoire sans toucher les murs laser invisibles.

- **Écran** : la grille du laboratoire, l'agent et la sortie. Les murs sont **invisibles** ; les drones patrouillent à l'écran.
- **Le plan** (murs) est sur un autre téléphone ; à 4 joueurs, il est coupé en deux moitiés.
- **Le pilote** a les flèches.
- Toucher un mur ou entrer dans la lumière d'un drone = erreur et retour au départ.
- **Difficulté** : 0 drone à 2 joueurs, 1 à 3, 2 à 4.

### Mélodie (`melody`, Alan)

La porte s'ouvre avec la voix du Cartographe : une mélodie.

- **L'auditeur** appuie sur « Écouter » : son téléphone joue une mélodie sifflée de 5 à 7 notes. Lui seul l'entend.
- **Le musicien** a 4 pads sonores sur son téléphone. Il cherche les notes à l'oreille, guidé par l'auditeur (« plus aigu », « la même que la première »…).
- **L'écran** affiche une onde qui réagit, et les notes déjà validées.
- **Difficulté** : 5 notes à 2 joueurs, 6 à 3, 7 à 4 (la mélodie coupée entre plusieurs auditeurs).

### Hologrammes (`holograms`, Alan)

Qui est le Cartographe ? Les fondateurs de l'Agence sont projetés en hologramme.

- **Écran** : 5 hologrammes (implant, cicatrice, insigne, couleur des yeux, accessoire).
- **Pièces** : des souvenirs récupérés dans les époques précédentes, un par téléphone, positifs ou négatifs. Chacun est **nécessaire** (élimination).
- **Action** : désigner le bon hologramme. La révélation finale du lore suit.
- **Difficulté** : 3 indices à 2 joueurs, 4 à 3 et 4 joueurs.

---

## Son et voix

- **Narrateur** (voix IA, fichiers MP3) : textes dans [narration.md](narration.md). Les briefings et répliques côté téléphone sont joués par la page téléphone (domaine d'Alan). Les annonces sur l'écran commun et la musique de fond relèvent de Sara : les fichiers et les textes lui sont fournis.
- **Effets sonores du téléphone** : succès, erreur, notes de la mélodie, générés par le navigateur (Web Audio), sans fichier.

## Ce qui demande le serveur (propositions pour Basma)

1. **Une époque par partie** : `config.json` de chaque module porte `"epoch"`. Le moteur tire une époque, puis prend ses modules (aujourd'hui `pickModules` mélange tout).
2. **3 énigmes + le coffre** au lieu de 4 + le coffre, ou une durée réglable (démo 5 min = 3 énigmes ; normal 10 min = 4 à 5).
3. **Réglage de la durée dans le lobby** (déjà prévu en bonus dans le PLAN).

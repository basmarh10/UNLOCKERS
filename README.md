# UNLOCKERS

UNLOCKERS est un escape game coopératif de deux à quatre joueurs. Un écran commun montre la scène. Chaque joueur rejoint la salle avec son téléphone et reçoit des indices ou des commandes différents. Pour avancer, les joueurs doivent se parler.

## Les dix énigmes

| Époque         | Parcours                                        |
| -------------- | ----------------------------------------------- |
| Shanghai 1941  | La pharmacie → L’autopsie → Le boulier          |
| Florence 1503  | Le codex miroir → Les pigments → Les engrenages |
| Néo-Paris 2087 | Les drones → La mélodie → Les hologrammes       |
| Final          | Les ordres croisés                              |

Le serveur lance le mode histoire par défaut, avec quatre minutes par énigme. Régler `MODULE_DURATION=0` pour revenir au mode d’origine. [Fiches des énigmes](docs/modules/README.md)

## Lancer le jeu

Avec Node.js 22 ou plus, installer les dépendances et copier `.env.example` vers `.env` à la racine.

```bash
npm install
npm run dev
```

Ouvrir l’écran commun sur `http://localhost:5173/`, créer une salle et se connecter avec le QR code ou le code de salle. Pour jouer sur le même Wi-Fi, mettre l’adresse du PC dans `PUBLIC_URL` (par exemple `http://192.168.1.20:5174`). Les téléphones rejoignent la partie sur le port 5174. [Bac à sable, démo et tests](docs/guide-du-code.md#lancer-et-tester-le-projet)

## Documentation

- [Guide du code](docs/guide-du-code.md)
- [Histoire](docs/lore.md) et [narration](docs/narration.md)
- [Architecture du serveur](docs/architecture.md) et [déploiement](docs/DEPLOIEMENT.md)
- [Plan de projet](docs/PLAN.md) et [répartition de l’équipe](docs/REPARTITION.md)

Projet Web de l’ESME. Basma Rhilane s’occupe du serveur, de la base de données et du déploiement. Sara El Abassi s’occupe de l’écran commun Phaser, de la direction artistique et des sons. Alan André s’occupe des téléphones, des dix énigmes et des voix.

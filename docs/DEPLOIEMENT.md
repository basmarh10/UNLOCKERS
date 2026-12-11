# Déploiement en ligne (Render)

> Tâche Notion #49. La démo du 18/12 se fait sur la version en ligne, pour ne pas dépendre du Wi-Fi de l'école.

## Ce qui tourne en ligne

Un seul service Node (`npm start`) qui sert tout sur la même adresse :

| URL | Contenu |
|---|---|
| `/` | Écran commun (build de `screen/`, `screen/dist`) |
| `/play?code=XXXX` | Page téléphone (build de `phone/`, `phone/dist`) |
| `/api/*` | API REST |
| `/socket.io` | Temps réel |

Tant qu'un front n'est pas buildé, le serveur démarre quand même et sert le client de test (`server/playtest/`).

**Sans caméra** : l'écran affiche sous le QR code l'adresse courte `unlockers.onrender.com/play` et le code de salle à taper (comme jackbox.tv).

**Pour Sara et Alan** : `npm run build` à la racine lance le script `build` de chaque workspace. Il faut donc un script `"build": "vite build"` dans `screen/package.json` et `phone/package.json`, et pour le téléphone `base: '/play/'` dans sa config Vite (ses fichiers sont servis sous `/play/`).

## Mise en ligne (une seule fois)

1. Créer un compte sur [render.com](https://render.com) (connexion avec GitHub).
2. **New → Blueprint**, choisir le dépôt `basmarh10/UNLOCKERS`. Render lit `render.yaml` à la racine.
3. Valider : Render installe, build et démarre le service `unlockers` (offre gratuite, région Francfort).
4. L'adresse publique est `https://unlockers.onrender.com` (ou proche si le nom est pris). Les liens et QR codes l'utilisent automatiquement (`RENDER_EXTERNAL_URL`).
5. Vérifier `https://<adresse>/api/health` → `{"status":"ok",…}`.

Ensuite, chaque push sur la branche déployée redéploie automatiquement (`autoDeploy`).

> **Branche déployée : `backend`** tant que la PR n°3 (S3 + S4) n'est pas fusionnée dans `main`. Après la fusion :
> 1. remettre `branch: main` dans `render.yaml` (par une petite PR vers `main`) ;
> 2. sur Render, vérifier dans *Settings → Build & Deploy → Branch* du service `unlockers` (et dans le Blueprint) que c'est bien `main` qui est suivie : si le Blueprint a été créé depuis `backend`, il lit encore le `render.yaml` de `backend` ;
> 3. contrôler `/api/health` après le redéploiement.
>
> Attention : tant que c'est `backend` qui est déployée, **chaque push sur `backend` redéploie la version en ligne** et coupe les parties en cours.

## Configuration (`render.yaml`)

| Réglage | Valeur | Pourquoi |
|---|---|---|
| `buildCommand` | `npm ci --include=dev && npm run build` | Vite est une dépendance de dev, nécessaire au build |
| `startCommand` | `npm start` | Démarre `server/src/index.js` |
| `healthCheckPath` | `/api/health` | Render vérifie que le serveur répond |
| `NODE_VERSION` | `22` | Comme `.nvmrc` et la CI |
| `DB_FILE` | `./data/unlockers.db` | SQLite sur le disque du conteneur |

Variables facultatives (onglet *Environment* de Render) : `PUBLIC_URL` (si on branche un nom de domaine), `MODULE_DURATION` (240 s par énigme par défaut, `0` pour le mode d'origine), `GAME_EPOCHS` (époques à jouer), `GAME_DURATION` (chrono du mode d'origine), `MAX_ERRORS`, `RECONNECT_GRACE_MS`, `SERVE_STATIC=false`.

## Limites de l'offre gratuite (à connaître pour la démo)

- **Mise en veille après 15 min sans visite** : le premier chargement prend ~30-60 s (mesuré le 08/12 : 37 s pour la première réponse de `/api/health`). Voir la procédure ci-dessous.
- **Disque non persistant** : la base SQLite repart de zéro à chaque déploiement ou redémarrage. Les parties en cours sont perdues si le service redémarre. Pour garder l'historique (statistiques du rapport), exporter `game_events` avant un redéploiement, ou passer sur un disque persistant (offre payante).
- **Une seule instance** : obligatoire de toute façon, l'état des parties vit en mémoire.

## 5 minutes avant la démo

1. **Réveiller le serveur** : ouvrir `https://unlockers.onrender.com/api/health` et attendre `{"status":"ok",…}`. La première réponse peut mettre jusqu'à une minute : c'est normal, ne pas recharger en boucle.
2. **Ouvrir l'écran commun** sur le PC du projecteur : `https://unlockers.onrender.com/`, plein écran (F11). Vérifier que le lobby affiche le QR, l'adresse et le code, et que le son est activé (bouton « SON »).
3. **Test express avec un téléphone** : scanner le QR, entrer un pseudo, vérifier que P1 apparaît dans le lobby. Fermer l'onglet du téléphone : en lobby, la place se libère toute seule.
4. **Ne plus rien pousser** sur la branche déployée à partir d'une heure avant la démo : un push relance un build (1 à 3 min) et coupe les parties en cours.
5. **Garder l'onglet de l'écran ouvert** jusqu'à la démo. Si on a dû le fermer plus de 10 minutes, refaire l'étape 1 avant de rouvrir l'écran.
6. Téléphones des joueurs : Wi-Fi ou 4G, luminosité au maximum, mise en veille automatique désactivée si possible (une veille déclenche la pause de 60 s).

## Plan B

Si le réseau de l'école bloque Render : lancer le serveur sur un PC en partage de connexion (`npm run build && npm start`, puis `PUBLIC_URL=http://<IP-du-PC>:3000`) et garder la vidéo de secours.

# Proposition pour Sara : de vraies musiques sur l'écran commun

> Alan, 09/12. Retour des tests : l'ambiance actuelle (deux oscillateurs par époque) sonne « vide ». Les musiques sont prêtes dans `modules/kit/music/` et listées dans `modules/kit/music.js`. Je n'ai pas touché à `screen/src/audio.js` : c'est ton fichier. Voici le changement à faire, si tu es d'accord.

## Les musiques (Pixabay Music, usage libre et gratuit)

| Époque | Fichier | Titre | Durée |
|---|---|---|---|
| Shanghai 1941 | `shanghai-1941.mp3` | « Shanghai Skyline » (Pixabay, id 420937), choisie par Alan le 09/12 | 1 min 48 |
| Shanghai 1941 (tension) | `shanghai-1941-tension.mp3` | « Guzheng Erhu 4 » (rainstreetcat) | 3 min 48 |
| Florence 1503 | `florence-1503.mp3` | « Medieval Horizons, In the courtyard of the castle » (quatuor) | 2 min 09 |
| Néo-Paris 2087 | `neo-paris-2087.mp3` | « Neo Paris », OST de Remember Me (Olivier Deriviere, Capcom). Sous copyright : usage limité au projet de cours, ne pas publier le jeu avec ce morceau. Choisie par Alan le 09/12 | 4 min 00 |
| Néo-Paris 2087 (tension) | `neo-paris-2087-tension.mp3` | « Suspense cyberpunk » (The_Mountain) | 2 min 20 |

Volume normalisé (-20 LUFS), 112 kb/s, en boucle.

## Le changement dans `screen/src/audio.js`

1. En haut du fichier :

```js
import { EPOCH_MUSIC } from '../../modules/kit/music.js';
```

2. Remplacer le bloc `EPOCH_VOICES` … `startVoice` par :

```js
const AMBIENT_VOLUME = 0.32;
const AMBIENT_FADE = 1.2;

/** @type {{ audio: HTMLAudioElement, gain: GainNode, epoch: string } | null} */
let ambientVoice = null;
let desiredEpoch = null;
let desiredPlaying = true;

function stopVoice(voice) {
  if (!ctx) return;
  const now = ctx.currentTime;
  voice.gain.gain.cancelScheduledValues(now);
  voice.gain.gain.setValueAtTime(voice.gain.gain.value, now);
  voice.gain.gain.linearRampToValueAtTime(0, now + AMBIENT_FADE);
  setTimeout(() => voice.audio.pause(), (AMBIENT_FADE + 0.1) * 1000);
}

function startVoice(epoch) {
  const c = ensureContext();
  const src = EPOCH_MUSIC[epoch];
  if (!c || !masterGain || !src) return null;
  const audio = new Audio(src);
  audio.loop = true;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0, c.currentTime);
  gain.gain.linearRampToValueAtTime(AMBIENT_VOLUME, c.currentTime + AMBIENT_FADE);
  c.createMediaElementSource(audio).connect(gain).connect(masterGain);
  audio.play().catch(() => {});
  return { audio, gain, epoch };
}
```

Le reste (`reconcileAmbient`, `setAmbientEpoch`, la coupure M, la coupure pendant une déconnexion, `stopAmbient`) marche tel quel : il ne manipule que `gain`.

## Les autres propositions pour l'écran commun

- **Mode histoire** (serveur, voir `docs/architecture.md` et `server/src/game/Game.js`) : une seule énigme active à la fois, dans l'ordre Shanghai, Florence, Néo-Paris, puis le coffre. Le chrono repart à chaque énigme (4 min par défaut, `MODULE_DURATION`). La scène Jeu n'a rien à changer : le focus suit l'énigme ouverte.
- **Transition d'époque à l'écran** : les téléphones affichent déjà un plein écran à chaque nouvelle époque (`phone/src/interlude.js`, images `modules/kit/transitions/*.webp`). Sur l'écran commun, la même image avec le nom de l'époque, pendant 3 s, quand `MODULE_EPOCHS` du module en focus change, rendrait le saut temporel visible pour tout le monde.

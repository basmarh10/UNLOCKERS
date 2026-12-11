# Guide du code UNLOCKERS

Ce document explique le code à quelqu'un qui le reprend. Il suit l'ordre du jeu : vue d'ensemble, contrat d'un module, mode histoire, téléphone, kit commun, puis une section par énigme. Les extraits sont copiés depuis les fichiers du dépôt, avec leurs numéros de lignes au 9 décembre 2026. Si le code change, relire le fichier avant de se fier à un extrait.

## 1. Vue d'ensemble

### Qui fait quoi

| Domaine | Fichiers | Responsable |
|---|---|---|
| Énigmes et téléphones | `modules/` (sauf `vault/server.js` et `telegram/server.js`), `phone/` | Alan |
| Serveur, règles, contrat partagé | `server/`, `shared/`, `modules/vault/server.js`, `modules/telegram/server.js` | Basma |
| Scènes Lobby et Fin | `screen/src/scenes/LobbyScene.js`, `screen/src/scenes/EndScene.js` | Basma |
| Écran commun, sons, direction artistique | `screen/` (le reste), `screen/src/audio.js` | Sara |

Le coffre-fort se répartit ainsi : serveur Basma, écran Sara, téléphone Alan.

Règle d'équipe : avant de toucher `screen/`, `server/` ou `shared/`, prévenir Sara ou Basma. Ne jamais lancer Prettier sur un dossier entier comme `modules/` : cela reformate les fichiers des autres.

### Le flux

Les noms d'événements sont des constantes. Le code ne les écrit jamais en dur :

**`shared/events.js`**, lignes 12 à 23 :

```js
/** Écran commun → serveur. */
export const SCREEN_EVENTS = Object.freeze({
  /** `{ code }` : l'écran s'abonne à la partie. Données : `ScreenJoinPayload`. */
  JOIN: 'screen:join',
  /** `{}` : lance la partie (≥ 2 joueurs). */
  START_GAME: 'game:start',
  /** `{}` : rejouer avec la même salle et les mêmes joueurs. */
  RESTART_GAME: 'game:restart',
});

/** Téléphone → serveur. */
export const PHONE_EVENTS = Object.freeze({
```

```
Téléphone (phone/)                  Serveur (server/)                    Écran commun (screen/)
  player:join     -------->       Game.js : règles, chrono, état
  module:focus    -------->       modules/<id>/server.js (solution)
  module:action   -------->       (action sur le module en focus)
                  <--------       player:view   (vue propre à ce téléphone)
                                  game:state    -------->             affichage Phaser
                                  game:tick     -------->             chrono
```

Le serveur fait autorité. Chaque téléphone ne reçoit que sa vue (`viewFor`). L'écran reçoit la vue commune (`screenView`). La solution reste sur le serveur.

## 2. Le contrat d'un module

Un module est un dossier `modules/<id>/` avec quatre fichiers :

| Fichier | Rôle | Qui le lit |
|---|---|---|
| `config.json` | Identifiant, nom, nombre de joueurs, `isFinal`, `epoch` | Serveur et téléphone |
| `server.js` | Génération, vues, actions, solution | Serveur seul |
| `phone.js` | Rendu DOM : `render(container, view, send)` | Téléphone |
| `screen.js` | Rendu Phaser : `render(scene, view)` et `onResult(scene, outcome)` | Écran |

Le chargeur refuse un module qui n'exporte pas les quatre fonctions obligatoires (`setup`, `viewFor`, `screenView`, `handleAction`). Le moteur ne connaît aucun module en particulier : pour en ajouter un, il suffit de le déclarer dans `modules/index.js`.

Exemple : `modules/codex/server.js`, un module compact d'Alan. `setup` crée l'état secret. Il reçoit les places présentes (`slots`) et le générateur de la partie (`rng`), donc une même graine redonne la même partie. L'opérateur est la deuxième place à deux joueurs, la dernière sinon :

**`modules/codex/server.js`**, lignes 86 à 96 :

```js
    // L'opérateur : à 2 joueurs, celui qui a le lexique ; sinon le dernier.
    const operatorIndex = n <= 2 ? 1 : n - 1;
    return {
      parts: ids,
      sequence,
      decoy,
      progress: 0,
      operatorIndex,
      operator: /** @type {Slot} */ (controllerAt(slots, operatorIndex)),
      solved: false,
    };
```

Les autres fonctions :

- `viewFor(state, slot, slots)` : ce que voit une place. Elle doit marcher pour 2, 3 ou 4 joueurs. C'est là que se répartissent les pièces d'information.
- `screenView(state)` : ce que voit l'écran commun. Jamais la solution.
- `handleAction(state, slot, action, slots)` : traite une action. Lever une exception refuse l'action sans erreur comptée. Sinon, la fonction renvoie `{ result, state }` avec `ok`, `error` (erreur comptée) ou `solved`.

Dans le codex, une mauvaise pièce remet la séquence à zéro et renvoie `error`. C'est `Game.applyResult` qui compte l'erreur :

**`modules/codex/server.js`**, lignes 155 à 168 :

```js
    if (
      typeof a.part !== 'number' ||
      !Number.isInteger(a.part) ||
      a.part < 1 ||
      a.part > state.parts.length
    ) {
      throw new Error('Pièce invalide');
    }
    if (state.parts[a.part - 1] !== state.sequence[state.progress]) {
      return { result: 'error', state: { ...state, progress: 0 } };
    }
    const progress = state.progress + 1;
    const solved = progress === state.sequence.length;
    return { result: solved ? 'solved' : 'ok', state: { ...state, progress, solved } };
```

Deux fonctions sont optionnelles. `tick` est appelé chaque seconde, jamais pendant une pause. `redistribute` est appelé quand un joueur quitte la partie pour de bon. Le coffre-fort les utilise : le maintien de 3 secondes est compté par le serveur, jamais par le téléphone.

**`modules/vault/server.js`**, lignes 210 à 219 :

```js
  /** Chaque seconde : compte le maintien simultané ; 3 s → coffre ouvert. */
  tick(state) {
    if (state.solved) return null;
    if (!allSynced(state)) {
      return state.holdSeconds === 0 ? null : { result: 'ok', state: { ...state, holdSeconds: 0 } };
    }
    const holdSeconds = state.holdSeconds + 1;
    const solved = holdSeconds >= HOLD_SECONDS;
    return { result: solved ? 'solved' : 'ok', state: { ...state, holdSeconds, solved } };
  },
```

**`modules/vault/server.js`**, lignes 221 à 231 :

```js
  /** Un joueur est parti : on retire son anneau et on tire un nouveau dérangement. */
  redistribute(state, slots, rng) {
    const present = slots.filter((s) => state.rings[s]);
    return {
      ...state,
      rings: Object.fromEntries(present.map((s) => [s, state.rings[s]])),
      watches: derangement(present, rng),
      holding: {},
      holdSeconds: 0,
      slots: present,
    };
```

`debug` est optionnel. Il ne sert qu'au bac à sable, qui affiche la solution (`modules/codex/server.js`, fin du fichier).

Le téléphone exporte `render(container, view, send)`. Il construit le DOM avec `h` et `mount` du kit, et envoie les actions avec `send`.

## 3. Le mode histoire

Le mode histoire est nouveau (9 décembre). Les énigmes suivent la trame au lieu d'être tirées au hasard. Il est actif quand `MODULE_DURATION` est supérieur à 0 : `Game.isStory` teste cette valeur. Sans cette variable, la valeur vaut 240 : le mode histoire est donc actif par défaut, avec 4 minutes par énigme. Pour revenir au mode d'origine, mettre `MODULE_DURATION=0`. `GAME_EPOCHS` restreint les époques jouées.

**`server/src/config.js`**, lignes 26 à 35 :

```js
    rules: {
      ...DEFAULT_RULES,
      durationSeconds: Number(env.GAME_DURATION ?? DEFAULT_RULES.durationSeconds),
      maxErrors: Number(env.MAX_ERRORS ?? DEFAULT_RULES.maxErrors),
      reconnectGraceMs: Number(env.RECONNECT_GRACE_MS ?? DEFAULT_RULES.reconnectGraceMs),
      /** Mode histoire (énigmes dans l'ordre des époques) : secondes par énigme, 0 = désactivé. */
      moduleSeconds: Number(env.MODULE_DURATION ?? 240),
      /** Époques jouées en mode histoire, séparées par des virgules (toutes si vide). */
      epochs: env.GAME_EPOCHS ? env.GAME_EPOCHS.split(',').map((e) => e.trim()) : null,
    },
```

Le tirage est fait par `pickStory` dans `server/src/game/moduleLoader.js`. Il prend les énigmes époque par époque, dans l'ordre de `STORY_EPOCHS` (Shanghai, Florence, Néo-Paris), puis le module final :

**`server/src/game/moduleLoader.js`**, lignes 115 à 129 :

```js
export function pickStory(entries, { playerCount, rng, epochs }) {
  const wanted = STORY_EPOCHS.filter((e) => !epochs || epochs.includes(e));
  const compatible = entries.filter(
    (m) => playerCount >= m.config.minPlayers && playerCount <= m.config.maxPlayers,
  );
  /** @param {ModuleEntry} m */
  const epochOf = (m) => /** @type {any} */ (m.config).epoch;
  const regular = wanted.flatMap((epoch) =>
    compatible.filter((m) => !m.config.isFinal && epochOf(m) === epoch),
  );
  const finals = shuffle(
    compatible.filter((m) => m.config.isFinal),
    rng,
  );
  return finals.length > 0 ? [...regular, finals[0]] : regular;
```

Au démarrage, `start` tire la trame avec `pickStory`. Ensuite, seule la première énigme non finale est active (lignes 172 à 174 de `Game.js`) :

**`server/src/game/Game.js`**, lignes 152 à 163 :

```js
    const story = this.isStory;
    const picked = story
      ? pickStory(this.registry, {
          playerCount: this.slots.length,
          rng,
          epochs: this.rules.epochs,
        })
      : pickModules(this.registry, {
          playerCount: this.slots.length,
          rng,
          count: this.rules.regularModuleCount,
        });
```

La résolution ouvre l'énigme suivante, relance le chrono et ouvre le coffre après la dernière énigme :

**`server/src/game/Game.js`**, lignes 396 à 408 :

```js
    // Victoire : module final résolu, ou (tant qu'il n'existe pas) tous les modules résolus.
    if (module.isFinal || (!final && regularDone)) {
      this.finish(GAME_RESULT.WON, END_REASON.FINAL_SOLVED);
      return;
    }
    if (this.isStory) {
      // Mode histoire : on ouvre l'énigme suivante de la trame (ou le final) et le chrono repart.
      const next = this.modules.find((m) => m.status === MODULE_STATUS.LOCKED && !m.isFinal);
      if (next) next.status = MODULE_STATUS.ACTIVE;
      else if (final?.status === MODULE_STATUS.LOCKED) final.status = MODULE_STATUS.ACTIVE;
      this.timeLeft = this.rules.moduleSeconds ?? this.timeLeft;
    } else if (regularDone && final?.status === MODULE_STATUS.LOCKED)
      final.status = MODULE_STATUS.ACTIVE;
```

Les règles, en clair :

- **Une énigme à la fois.** Les autres restent verrouillées.
- **Ordre de l'histoire.** Shanghai (pharmacie, autopsie), puis Florence (codex, pigments, engrenages), puis Néo-Paris (drones, mélodie, hologrammes), puis le coffre. Pour 2 à 4 joueurs, les neuf modules sont compatibles.
- **Chrono relancé à chaque énigme.** Le temps repasse à `moduleSeconds` à chaque résolution.
- **Le télégramme n'est plus joué.** Il n'a pas d'époque, donc `pickStory` ne le retient pas.

Les tests sont dans `server/tests/story.test.js`. Celui-ci vérifie l'ordre pour 3 joueurs (avec une énigme qui exige 3 joueurs) et la restriction par époques :

**`server/tests/story.test.js`**, lignes 81 à 91 :

```js
  it('respecte le nombre de joueurs et la liste des époques', () => {
    expect(startGame(3).modules.map((m) => m.id)).toEqual([
      'shanghai-a',
      'shanghai-b',
      'florence-a',
      'paris-a',
      'final',
    ]);
    const short = startGame(2, { ...RULES, epochs: ['florence-1503'] });
    expect(short.modules.map((m) => m.id)).toEqual(['florence-a', 'final']);
  });
```

## 4. Le téléphone

Le téléphone est dans `phone/src/`. `main.js` reçoit les vues du serveur et décide quoi afficher. Quand arrive `player:view`, l'état de l'équipe fait foi, et le changement d'énigme est annoncé :

**`phone/src/main.js`**, lignes 136 à 149 :

```js
socket.on(EVENTS.PLAYER_VIEW, (payload) => {
  state.view = payload;
  if (payload.status === GAME_STATUS.PLAYING) {
    if (state.page !== 'game') {
      state.errors = 0;
      state.over = null;
      moduleBoxes.clear(); // nouvelle partie : on repart de conteneurs vides
      transition.epoch = null;
      transition.focused = null;
      transition.story = false;
    }
    state.page = 'game';
    announce(payload.focusedModuleId ?? null);
  }
```

`announce` choisit la transition. Une nouvelle époque affiche le plein écran. Une énigme de la même époque affiche un court chargement :

**`phone/src/main.js`**, lignes 123 à 134 :

```js
function announce(focused) {
  if (!focused || focused === transition.focused) return;
  const first = transition.focused === null;
  transition.focused = focused;
  const epoch = MODULE_EPOCHS[focused] ?? null;
  if (epoch && epoch !== transition.epoch) {
    transition.epoch = epoch;
    showEpoch(epoch);
  } else if (!first) {
    showNext(MODULE_NAMES[focused] ?? focused);
  }
}
```

`phone/src/interlude.js` construit les écrans de transition. `showEpoch` affiche l'image de l'époque, son titre et la voix du narrateur :

**`phone/src/interlude.js`**, lignes 81 à 90 :

```js
export function showEpoch(epoch) {
  const key = /** @type {keyof typeof NARRATION} */ (`epoque-${epoch}`);
  const [title, year] = TITLES[/** @type {keyof typeof TITLES} */ (epoch)] ?? [epoch, ''];
  const image = IMAGES[/** @type {keyof typeof IMAGES} */ (epoch)];
  const el = h(
    'section',
    {
      class: 'interlude',
      role: 'dialog',
      'aria-label': `Arrivée : ${title} ${year}`,
```

Reconnexion. Quand un téléphone revient, il rejoint la partie avec son `playerId`. Pendant cette reconnexion, seules quatre erreurs effacent la session, car elles disent que la place n'existe plus. Les autres sont ignorées :

**`phone/src/main.js`**, lignes 206 à 216 :

```js
socket.on(EVENTS.ERROR, ({ code }) => {
  const text = ERROR_TEXT[code] ?? 'Erreur inconnue.';
  if (state.joining && !JOIN_FATAL.has(code)) return;
  if (state.joining) {
    state.joining = false;
    // Reconnexion impossible (partie disparue, serveur redémarré) : on repart de zéro.
    state.playerId = undefined;
    saveSession(null);
    state.page = 'join';
    state.joinError = text;
    render();
```

`phone/src/narration.js` lit les textes du narrateur. Le MP3 `phone/public/audio/<clé>.mp3` est lu d'abord. S'il manque, le navigateur lit le texte avec sa voix de synthèse en français :

**`phone/src/narration.js`**, lignes 60 à 72 :

```js
/**
 * Lit un texte du narrateur : le MP3 s'il existe, sinon la synthèse vocale du navigateur.
 * @param {keyof typeof NARRATION} key
 */
export function narrate(key) {
  stopNarration();
  const text = NARRATION[key];
  if (!text) return;
  const audio = new Audio(`${import.meta.env.BASE_URL}audio/${key}.mp3`);
  current = audio;
  audio.addEventListener('error', () => speak(text), { once: true });
  audio.play().catch(() => speak(text));
}
```

Point d'attention : le commentaire de `narration.js` dit que le son ne démarre jamais tout seul. Pourtant `showEpoch` lance la voix à l'arrivée, sans geste du joueur. Le navigateur peut bloquer cette lecture. À vérifier sur un vrai téléphone.

## 5. Le kit commun des énigmes

`modules/kit/` contient le code partagé par les énigmes d'Alan.

`role.js` fournit la carte de rôle. Chaque téléphone commence par elle : qui je suis, ce que je dois faire, à qui parler. La carte est repliable, et elle reste repliée tant que la page reste ouverte :

**`modules/kit/role.js`**, lignes 50 à 60 :

```js
export function roleCard({ role, goal, steps = [], talk, warn }) {
  injectStyle();
  const details = /** @type {HTMLDetailsElement} */ (
    h(
      'details',
      { class: 'role-card', open: !folded.has(role) },
      h(
        'summary',
        {},
        h('span', { class: 'role-label' }, 'Ton rôle'),
        h('span', { class: 'role-name' }, role),
```

`dom.js` construit le DOM sans `innerHTML`. Les textes passent par `createTextNode`, donc aucune injection HTML n'est possible :

**`modules/kit/dom.js`**, lignes 11 à 22 :

```js
export function h(tag, attrs = {}, ...children) {
  const el = globalThis.document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value === null || value === undefined) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'class') el.className = value;
    else el.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false || child === '') continue;
    el.append(
      child instanceof globalThis.Node ? child : globalThis.document.createTextNode(String(child)),
```

`pieces.js` donne la règle de répartition commune : la pièce `i` va à la place `i % n`. Le module choisit l'ordre des pièces, pour que deux pièces qui forment la solution tombent sur deux téléphones différents :

**`modules/kit/pieces.js`**, lignes 11 à 21 :

```js
/**
 * @template {string} T
 * @param {readonly T[]} pieces  types de pièces, dans l'ordre de distribution
 * @param {readonly string[]} slots  places présentes
 * @returns {Record<string, T[]>}  place → pièces
 */
export function distribute(pieces, slots) {
  /** @type {Record<string, T[]>} */
  const bySlot = Object.fromEntries(slots.map((s) => [s, []]));
  pieces.forEach((piece, i) => bySlot[slots[i % slots.length]].push(piece));
  return bySlot;
```

`music.js` contient les musiques par époque (Pixabay Music). `assets.js` charge les images d'un module à la demande. Le module dessine d'abord sa version de secours, puis se redessine quand les images sont prêtes :

**`modules/kit/assets.js`**, lignes 30 à 39 :

```js
export function prepareLayer(scene, name, view, images, rerender, backgroundKey) {
  let layer = scene[name];
  if (layer?.scene) layer.removeAll(true);
  else {
    layer = scene.add.container(0, 0);
    scene[name] = layer;
  }
  scene[`${name}View`] = view;
  const ready = hasTextures(scene, images);
  if (!ready) {
```

## 6. Les énigmes

Chaque énigme suit le même plan : le but, la répartition des pièces, la vérification de la réponse, puis la carte de rôle. Les docstrings en tête des `server.js` donnent les détails de la solution. Ces fichiers ne sont jamais envoyés au client.

### 6.1 La pharmacie (Shanghai 1941, Alan)

**But.** Trouver le bon flacon et la bonne dose pour le patient de la chambre 12. Il faut déchiffrer la lettre, lire le registre en chinois et écarter les flacons empoisonnés, repérés par une boussole gravée.

**Répartition.** `viewFor` appelle `distribute(PIECES, slots)` avec les pièces lettre, lexique, loupe et posologie. Le préparateur, qui administre, tient la loupe.

- 2 joueurs : P1 a la lettre et la loupe, P2 le lexique et la posologie.
- 3 joueurs : P1 la lettre et la posologie, P2 le lexique, P3 la loupe.
- 4 joueurs : une pièce chacun. La courbe de température passe sur le téléphone de la posologie.

Logique centrale :

**`modules/pharmacy/server.js`**, lignes 249 à 258 :

```js
    }
    if (typeof doses !== 'number' || !Number.isInteger(doses) || doses < 1 || doses > 4) {
      throw new Error('Doses invalides');
    }
    if (bottle !== state.solution.bottle || doses !== state.solution.doses) {
      return { result: 'error', state };
    }
    return { result: 'solved', state: { ...state, administered: bottle } };
  },
};
```

Carte de rôle :

**`modules/pharmacy/phone.js`**, lignes 66 à 75 :

```js
        talk: `Demande le nom du médicament à la personne qui lit la lettre. Donne les deux numéros au ${preparer}.`,
      });
    case 'loupe':
      return roleCard({
        role: 'Loupe et administration',
        goal: 'Écarte le flacon contaminé et administre le remède.',
        steps: LOUPE_STEPS,
        talk: 'Demande les deux numéros à la pharmacopée, le signe à la personne qui lit la lettre et la dose à la posologie.',
      });
    case 'dosage':
```

### 6.2 L'autopsie (Shanghai 1941, Alan)

**But.** Retrouver Gu Sanye parmi cinq corps grâce au signalement, puis trouver l'arme à partir de la balle. L'examinateur voit les corps, mais la lanterne du gardien le trahit s'il soulève un drap dans son faisceau.

**Répartition.** L'examinateur est la première place. Les témoins reçoivent les traits du signalement (un par joueur, plafonné à 4) et la planche des armes, en tournant (`piecesBySlot`).

- 2 joueurs : P2 reçoit deux traits et la planche.
- 3 joueurs : P2 reçoit les traits 1 et 3, P3 le trait 2 et la planche.
- 4 joueurs : P2 reçoit les traits 1 et 4, P3 le trait 2 et la planche, P4 le trait 3.

Logique centrale : l'identification du corps, puis la vérification de l'arme.

**`modules/autopsy/server.js`**, lignes 351 à 360 :

```js
      if (body !== state.target) return { result: 'error', state };
      return { result: 'ok', state: { ...state, step: 2, identified: body, caughtAt: null } };
    }

    if (a.type === 'weapon') {
      if (state.step !== 2) throw new Error('Identifiez d’abord le corps');
      if (!WEAPONS.some((w) => w.id === a.weapon)) throw new Error('Arme inconnue');
      if (a.weapon !== state.weapon) return { result: 'error', state };
      return { result: 'solved', state: { ...state, solved: true } };
    }
```

Carte de rôle :

**`modules/autopsy/phone.js`**, lignes 13 à 22 :

```js
  if (view.role === 'examiner') {
    return roleCard({
      role: 'Examinateur',
      goal: 'Identifie Gu Sanye et l’arme du crime avec les indices de ton équipe.',
      steps: [
        'Repère la lanterne et soulève un drap hors du faisceau.',
        'Décris le corps, puis referme le drap avant le passage de la lanterne.',
        'Valide le drap qui correspond à tous les indices.',
        'Lis le calibre et la forme de l’ogive, puis choisis l’arme.',
      ],
```

### 6.3 Le codex miroir (Florence 1503, Alan)

**But.** Lire la page du codex, écrite à l'envers et en italien. Traduire les consignes, retrouver les numéros des pièces de la machine, puis les actionner dans l'ordre.

**Répartition.** `viewFor` attribue quatre rôles : lecteur, traducteur, guide (qui a la légende) et opérateur.

- 2 joueurs : P1 est lecteur et guide, P2 traducteur et opérateur. À deux, le lecteur reçoit aussi la légende.
- 3 joueurs : P1 lit, P2 traduit, P3 est guide et opérateur.
- 4 joueurs : P1 lit, P2 traduit, P3 guide, P4 actionne. La page contient une phrase piège.

Logique centrale : une mauvaise pièce remet la machine à zéro.

**`modules/codex/server.js`**, lignes 159 à 168 :

```js
      a.part > state.parts.length
    ) {
      throw new Error('Pièce invalide');
    }
    if (state.parts[a.part - 1] !== state.sequence[state.progress]) {
      return { result: 'error', state: { ...state, progress: 0 } };
    }
    const progress = state.progress + 1;
    const solved = progress === state.sequence.length;
    return { result: solved ? 'solved' : 'ok', state: { ...state, progress, solved } };
```

Carte de rôle :

**`modules/codex/phone.js`**, lignes 17 à 26 :

```js
  if (view.codex) {
    roles.push('Lecteur');
    steps.push(
      'Lis de droite à gauche ou utilise un miroir.',
      view.codex.length > 1
        ? 'Repère les noms en majuscules et lis la dernière phrase en entier.'
        : 'Repère les noms en majuscules dans leur ordre.',
    );
    talk.push(`Lis les mots italiens dans l’ordre au traducteur (${view.translator}).`);
    if (!view.legend) talk.push('Demande-lui de transmettre la traduction au guide.');
```

### 6.4 Les pigments (Florence 1503, Alan)

**But.** Retrouver la recette de la couleur demandée. Les pots sont à plusieurs mains : il faut les verser dans les bonnes proportions, sans mélanger certains jaunes.

**Répartition.** Les pots vont aux places un à un (`jarsBySlot`). Les pièces de recette (maître, recettes, lexique, règle) passent par `distribute`. À quatre, la règle du jaune a sa propre pièce.

- 2 joueurs : P1 est maître d'atelier et a le lexique avec la règle, P2 a les recettes.
- 3 joueurs : P1 maître, P2 recettes, P3 lexique avec la règle.
- 4 joueurs : P1 maître, P2 recettes, P3 lexique, P4 règle.

Seule la première place (le maître) peut appliquer le mélange.

Logique centrale : le mélange est comparé à la recette.

**`modules/pigments/server.js`**, lignes 260 à 269 :

```js
      case 'empty':
      case 'apply': {
        if (slot !== slots[0]) throw new Error('Seul le maître d’atelier peut agir sur le godet');
        const emptied = { ...state, amounts: {}, feedback: null };
        if (a.type === 'empty') return { result: 'ok', state: emptied };

        const feedback = mixFeedback(state.amounts, RECIPES[state.target]);
        return feedback
          ? { result: 'error', state: { ...emptied, feedback } }
          : { result: 'solved', state: { ...state, solved: true } };
```

Carte de rôle :

**`modules/pigments/phone.js`**, lignes 94 à 103 :

```js
  if (!pieces.some((piece) => piece.type === 'master')) return apprenticeCard(pieces);
  const translates = pieces.some((piece) => piece.type === 'lexicon');
  return roleCard({
    role: translates ? 'Maître d’atelier, traducteur et gardien du jaune' : 'Maître d’atelier',
    goal: 'Fais préparer la couleur de la fresque et applique-la.',
    steps: [
      'Annonce le nom de la couleur au lecteur.',
      translates
        ? 'Traduis la recette avec ton lexique et vérifie la règle si tu entends « giallo ».'
        : 'Écoute la traduction et fais vérifier le choix du jaune si la recette en demande.',
```

### 6.5 Les engrenages (Florence 1503, Alan)

**But.** Deux chemins de roues relient la manivelle à l'aile. Une roue est fêlée et bloque un chemin. Il faut trouver le chemin intact et le sens de la manivelle qui fait monter l'aile.

**Répartition.** `distribute(pieceOrder(state), slots)` donne la roue fêlée, la note de Léonard, puis à partir de 3 joueurs la roue sur l'axe. L'opérateur est la dernière place, sauf à deux joueurs où c'est la deuxième.

- 2 joueurs : P1 a la roue fêlée, P2 la note et actionne.
- 3 joueurs : P1 la roue fêlée, P2 la note, P3 la roue sur l'axe et actionne.
- 4 joueurs : P1, P2 et P3 ont une pièce chacun, P4 actionne.

À partir de 3 joueurs, les indices deviennent des devinettes.

Logique centrale : la manivelle doit donner le bon chemin et le bon sens.

**`modules/gears/server.js`**, lignes 169 à 179 :

```js
  handleAction(state, slot, action, slots) {
    const operator = slots ? operatorOf(state, slots) : state.operator;
    if (slot !== operator) throw new Error('Seul l’opérateur tourne la manivelle');
    const a = /** @type {{ type?: unknown, path?: unknown, dir?: unknown }} */ (action ?? {});
    if (a.type !== 'engage') throw new Error('Action inconnue');
    if (a.path !== 'A' && a.path !== 'B') throw new Error('Chemin invalide');
    if (a.dir !== 'cw' && a.dir !== 'ccw') throw new Error('Sens invalide');
    const ok = a.path === state.solution.path && a.dir === state.solution.dir;
    return ok
      ? { result: 'solved', state: { ...state, solved: true } }
      : { result: 'error', state };
```

Carte de rôle :

**`modules/gears/phone.js`**, lignes 50 à 61 :

```js
    return roleCard({
      role: list.format(roles),
      goal: 'Fais monter l’aile avec les indices de l’équipe.',
      steps,
      talk: clues
        .filter((clue) => !clue.held)
        .map((clue) => clue.ask)
        .join(' '),
      warn: view.hasAxleClue
        ? 'Inverse le sens à chaque contact, de l’aile à la manivelle. Sur un même axe, garde le même sens.'
        : 'Inverse le sens à chaque contact, de l’aile à la manivelle.',
    });
```

### 6.6 Les drones (Néo-Paris 2087, Alan)

**But.** Guider l'agent de la case de départ à la sortie. Les murs laser sont invisibles sur l'écran commun. Il faut éviter les murs, les drones qui patrouillent et les pièges.

**Répartition.** Le pilote est la deuxième place. `piecesBySlot` coupe le plan en deux moitiés (colonnes) pour les autres, et donne les pièges à un guide.

- 2 joueurs : P1 a tout le plan, P2 pilote. Pas de drone ni de piège.
- 3 joueurs : P1 a la moitié gauche, P3 la moitié droite, P2 pilote. Un drone.
- 4 joueurs : P2 et P4 se partagent les flèches (haut et bas d'un côté, gauche et droite de l'autre). P1 a la moitié gauche, P3 la moitié droite et les pièges. Deux drones.

Logique centrale : mur, drone ou piège, puis la sortie.

**`modules/drones/server.js`**, lignes 318 à 327 :

```js
    const hitDrone = state.drones.some((d) => same(droneAt(d, state.size, state.clock), next));
    const hitTrap = state.traps.some((t) => same(t, next));
    if (hitDrone || hitTrap) {
      return {
        result: 'error',
        state: { ...state, agent: state.start, flash: hitDrone ? 'drone' : 'trap' },
      };
    }
    const solved = same(next, state.exit);
    return {
```

Carte de rôle :

**`modules/drones/phone.js`**, lignes 22 à 31 :

```js
    const vertical = view.controls.dirs.includes('up');
    const teammate = vertical ? view.pilot : view.vPilot;
    return roleCard({
      role: shared ? (vertical ? 'Pilote haut et bas' : 'Pilote gauche et droite') : 'Pilote',
      goal: 'Fais avancer l’agent jusqu’à la sortie verte.',
      steps: [
        'Repère la case de l’agent sur l’écran commun.',
        ...(view.hasDrones ? ['Attends que la case visée soit libre de drones.'] : []),
        'Appuie une fois sur la flèche annoncée.',
        ...(shared ? ['Laisse l’autre pilote jouer quand c’est sa direction.'] : []),
```

### 6.7 La mélodie (Néo-Paris 2087, Alan)

**But.** La porte s'ouvre avec la mélodie du Cartographe. Les auditeurs entendent chacun un morceau. Le musicien retrouve les notes à l'oreille, puis envoie la mélodie complète sur ses quatre pads.

**Répartition.** Le musicien est la deuxième place. `segments` coupe la mélodie en morceaux consécutifs, un par auditeur. Depuis le 9 décembre au soir, la mélodie est plus longue et sifflée (voir la section 8.4) : `lengthFor` donne 5, 6 ou 7 notes.

**`modules/melody/server.js`**, ligne 30 :

```js
export const lengthFor = (/** @type {number} */ n) => (n <= 2 ? 5 : n === 3 ? 6 : 7);
```

- 2 joueurs : P1 écoute les 5 notes, P2 joue.
- 3 joueurs : P1 et P3 écoutent 3 notes chacun, P2 joue les 6 notes.
- 4 joueurs : P1 écoute 3 notes, P3 et P4 en écoutent 2 chacun, P2 joue les 7 notes.

Logique centrale : le musicien envoie toute la mélodie d'un coup.

**`modules/melody/server.js`**, lignes 114 à 125 :

```js
  handleAction(state, slot, action, slots) {
    const musician = slots ? musicianOf(state, slots) : state.musician;
    if (slot !== musician) throw new Error('Seul le musicien joue');
    const a = /** @type {{ type?: unknown, notes?: unknown }} */ (action ?? {});
    if (a.type !== 'submit' || !Array.isArray(a.notes)) throw new Error('Action inconnue');
    const notes = a.notes.map(Number);
    if (notes.some((p) => !Number.isInteger(p) || p < 0 || p >= PADS)) {
      throw new Error('Pad invalide');
    }
    const ok = notes.length === state.notes.length && notes.every((p, i) => p === state.notes[i]);
    const next = { ...state, attempts: state.attempts + 1, solved: ok };
    return { result: ok ? 'solved' : 'error', state: next };
```

Carte de rôle :

**`modules/melody/phone.js`**, lignes 40 à 49 :

```js
    mount(
      container,
      roleCard({
        role: `Auditeur, ${part} morceau`,
        goal: 'Aide le musicien à retrouver les notes de ton morceau.',
        steps: [
          'Appuie sur « Réécouter » pour entendre tes notes.',
          `Annonce que tu as le ${part} morceau.`,
          `Fais écouter tes notes ${order}.`,
        ],
```

### 6.8 Les hologrammes (Néo-Paris 2087, Alan)

**But.** Les cinq fondateurs de l'Agence sont projetés. Chaque joueur a des souvenirs des époques précédentes. Un seul fondateur correspond à tous les souvenirs, et le dernier joueur le désigne.

**Répartition.** Les souvenirs sont distribués entre toutes les places avec `distribute`. Le dernier joueur est l'accusateur, et le seul à voir les noms.

- 2 joueurs : 3 souvenirs. P1 en a deux, P2 en a un et accuse.
- 3 joueurs : 4 souvenirs. P1 en a deux, P2 et P3 un chacun, P3 accuse.
- 4 joueurs : 4 souvenirs, un par joueur. P4 accuse.

Logique centrale : seul le bon numéro est accepté.

**`modules/holograms/server.js`**, lignes 189 à 199 :

```js
    if (
      typeof number !== 'number' ||
      !Number.isInteger(number) ||
      number < 1 ||
      number > state.founders.length
    ) {
      throw new Error('Fondateur invalide');
    }
    return number === state.target + 1
      ? { result: 'solved', state: { ...state, solved: true } }
      : { result: 'error', state };
```

Carte de rôle :

**`modules/holograms/phone.js`**, lignes 14 à 23 :

```js
export function render(container, view, send) {
  const multiple = view.memories.length > 1;
  const read = multiple ? 'Lis tes souvenirs à voix haute.' : 'Lis ton souvenir à voix haute.';
  const role = view.names
    ? {
        role: 'Témoin et accusateur',
        goal: 'Trouve le seul fondateur qui correspond à tous les souvenirs.',
        steps: [
          read,
          'Écoute les souvenirs des autres témoins.',
```

### 6.9 Le coffre-fort (module final)

**But.** Chaque joueur tourne son propre anneau, mais c'est un autre joueur qui sait quel symbole il doit y mettre, et seulement par une description en mots, jamais par le dessin. Personne ne voit si son anneau est juste. Quand toute l'équipe maintient le bouton en même temps, le serveur vérifie le coffre.

**Qui fait quoi.** Module de Basma, refait le 9 décembre au soir avec son accord (serveur, écran et téléphone). `docs/modules/vault.md` décrit encore l'ancienne version : c'est à Basma de la mettre à jour.

**Répartition.** Chaque place a son anneau. `derangement` choisit quelle place connaît le symbole de quelle autre : jamais le sien. Le symbole est transmis par `CLUES` :

**`modules/vault/server.js`**, lignes 82 à 91 :

```js
export const CLUES = Object.freeze({
  'compass-empty': 'la boussole sans aiguille',
  'compass-needle': 'la boussole dont l’aiguille montre le nord',
  'flask-diamond': 'le losange gravé sur le flacon',
  'flask-cross': 'la croix gravée sur le flacon',
  wheel: 'la roue à rayons de la machine de Léonard',
  gear: 'l’engrenage denté de l’atelier de Florence',
  lantern: 'la lanterne du gardien, mèche allumée',
  drone: 'le drone de patrouille et ses quatre hélices',
});
```

Les symboles vont par paires qui se ressemblent (deux boussoles, deux flacons, roue et engrenage) : il faut décrire le détail qui les distingue. Les dessins sont dans `modules/vault/glyphs.js`, partagé par le téléphone (SVG) et l'écran (Phaser), pour que les deux montrent exactement le même symbole. Ce fichier ne contient aucune solution.

Logique centrale : le maintien est suivi par le chrono du serveur (`tick`), jamais par le client. Après `HOLD_SECONDS` ticks de maintien simultané (environ 1,5 s), le coffre s'ouvre ou annonce seulement **combien** d'anneaux sont faux :

**`modules/vault/server.js`**, lignes 341 à 355 :

```js
    const holdSeconds = state.holdSeconds + 1;
    if (holdSeconds < HOLD_SECONDS) {
      return { result: 'ok', state: { ...state, holdSeconds, lastBeat: now } };
    }
    const wrong = wrongCount(state);
    if (wrong === 0) {
      return { result: 'solved', state: { ...state, holdSeconds, lastBeat: now, solved: true } };
    }
    return {
      result: 'error',
      state: {
        ...clearHolds(state),
        check: { attempt: (state.check?.attempt ?? 0) + 1, wrong },
      },
    };
```

Point d'attention, la pause : pendant une déconnexion, le moteur n'appelle plus `tick`, et rien ne signale la reprise. `isStale` repère ce trou dans l'horloge (plus de `PAUSE_GAP_MS` depuis le dernier passage) et remet tous les maintiens à zéro. Sans ça, un joueur qui revenait pouvait ouvrir le coffre seul.

Les tests sont dans `modules/vault/vault.test.js`.

## 7. Tester

### Tests automatiques

`npx vitest run` à la racine, ou `npm test`. L'équipe annonce environ 380 tests. Le périmètre est défini dans `vitest.config.js` (dossiers `shared/`, `server/tests/`, `modules/` et `screen/`).

### Bac à sable

Il joue une énigme seule, sans serveur. Lancer `npm run dev`, puis ouvrir `http://localhost:5174/sandbox.html?module=<id>&players=<n>`. Sans paramètres, le module est le premier par ordre alphabétique et il y a 2 joueurs.

**`phone/src/sandbox.js`**, lignes 3 à 12 :

```js
 * BAC À SABLE DE DEBUG (dev uniquement, jamais dans le build : il importe les server.js,
 * donc les solutions). Lancer `npm run dev` puis ouvrir http://localhost:5174/sandbox.html.
 *
 * Il joue un module tout seul, sans serveur ni Socket.IO : il appelle directement
 * setup / viewFor / screenView / handleAction / tick du module, affiche l'écran (screen.js)
 * et un téléphone par joueur (phone.js), et montre la solution.
 *
 * Un module peut exporter `debug` depuis server.js pour aider le bac à sable :
 *   export const debug = {
 *     solution(state, slots) { return 'texte lisible' },
```

### Écran de test

`http://localhost:5174/dev.html` ouvre l'écran de test. Il crée une salle, lance la partie et affiche les modules avec leur `screen.js`. Il remplace l'écran de Sara en attendant. En production, le serveur le sert à la racine (`server/src/static.js`).

### Variables d'environnement

Les réglages viennent du fichier `.env` à la racine, copié depuis `.env.example`. Ne jamais commiter `.env`.

| Variable | Rôle | Valeur par défaut |
|---|---|---|
| `PUBLIC_URL` | Base des liens et du QR code (`/play?code=XXXX`) | `http://localhost:<PORT>` (exemple : `http://localhost:5174`) |
| `MODULE_DURATION` | Mode histoire : secondes par énigme, 0 désactive le mode | 240 (mode histoire actif) |
| `GAME_EPOCHS` | Époques jouées, séparées par des virgules | toutes |
| `GAME_DURATION` | Durée du mode d'origine, en secondes | 300 |
| `MAX_ERRORS` | Erreurs autorisées avant la défaite | 3 |
| `RECONNECT_GRACE_MS` | Délai pour revenir après une déconnexion | 60000 |

Pour une démo courte, `GAME_EPOCHS=shanghai-1941` ne joue que Shanghai, suivi du coffre.

## 8. Ajouts du 9 décembre au soir

### 8.1 Kleïs et le Directeur (voix)

Le narrateur s'appelle désormais **Kleïs**, analyste de l'Agence (voix ElevenLabs « Victoria », accélérée × 1,2). Ton inspiré de l'Agence du temps des films de voyage temporel : trame temporelle, branches, variants, « l'Agence les élimine ». Kleïs est la seule à croire que la trame est sabotée ; « la hiérarchie » dit qu'elle se fait des films.

Le méchant est **le Directeur** : il a vendu le sérum à l'Unité 1644 et la machine volante à César Borgia. Il parle après la révélation des hologrammes, avec une voix d'homme ou de femme selon le fondateur démasqué :

**`screen/src/scenes/GameScene.js`**, lignes 30 à 37 :

```js
const FEMALE_FOUNDERS = new Set(['Ada Ferrand', 'Mei Tanaka', 'Lucia Moreau', 'Sofia Lind']);

/** @param {any} module */
function directorVoice(module) {
  const view = module?.view;
  const name = view?.unmasked ? view.founders?.[view.unmasked - 1]?.name : null;
  return FEMALE_FOUNDERS.has(name) ? 'directeur-f' : 'directeur-h';
}
```

Fichiers :

- Textes : `phone/src/narration.js` (font foi) et `docs/outils/narration-relais.json` (même textes, pour régénérer).
- Voix : `phone/public/audio/*.mp3`, réglages et identifiants des voix dans `phone/public/audio/README.md`.
- Nouvelles clés : `apres-<module>` (après chaque énigme), `directeur-h`, `directeur-f`, `erreur`, `derniere-chance`, `trente-secondes`, `victoire`, `defaite`.

### 8.2 L'écran d'appel

`modules/kit/call.js` affiche un appel vidéo chiffré : Kleïs (ou le Directeur) en grand, les agents en vignettes, le lieu de l'époque et un chrono. Les portraits sont dans `modules/kit/call-art/*.webp` (480 px, environ 12 Ko chacun).

**`modules/kit/call.js`**, lignes 139 à 146 :

```js
export function callScreen({
  epoch = null,
  agents,
  self = null,
  compact = false,
  director = false,
  title,
}) {
```

La fonction renvoie `{ el, speak, close }` : `speak('relais' | 'directeur')` anime la vignette qui parle, `close()` retire l'appel.

Il est utilisé à trois endroits :

1. **Écran commun** (`screen/src/narrator.js`, fichier de Sara modifié avec son accord). L'appel s'ouvre pour l'intro, les arrivées d'époque et la scène du Directeur, et reste le même tant que la scène ne change pas :

**`screen/src/narrator.js`**, lignes 54 à 64 :

```js
function updateCall(key) {
  if (!key || !isCallVoice(key)) {
    call?.close();
    call = null;
    callScene = null;
    return;
  }
  const director = isDirectorVoice(key);
  const epoch =
    key === 'agence' ? null : key.startsWith('epoque-') ? key.slice(7) : callContext.epoch;
```

`GameScene` lui donne les joueurs et l'époque à chaque état avec `setCallContext(players, epoch)`.

2. **Téléphone**, en petit, en haut de l'arrivée d'époque :

**`phone/src/interlude.js`**, lignes 146 à 154 :

```js
  const call = options.call
    ? callScreen({ epoch, agents: options.call.agents, self: options.call.self, compact: true })
    : null;
  if (call) {
    call.el.classList.add('il-call');
    call.speak('relais');
    el.prepend(call.el);
  }
  return show(el, options, 'Continuer', () => call?.close());
```

3. **Page de démo** (section 8.5).

### 8.3 Musique sous la voix

La musique descend presque au silence quand Kleïs parle. Sur l'écran commun, `AMBIENT_DUCKING` passe de 0,35 à 0,12 (`screen/src/audio.js`, ligne 269, fichier de Sara). Dans la démo :

**`phone/src/demo.js`**, lignes 184 à 202 :

```js
const MUSIC_VOLUME = 0.35;
/** Sous la voix de Kleïs, la musique descend presque au silence. */
const MUSIC_UNDER_VOICE = 0.05;
let voiceOn = false;

/** @param {Promise<void> | undefined} playback */
async function underVoice(playback) {
  // Pas de nouvelle voix (une autre parle déjà) : on ne touche pas au volume.
  if (!playback) return;
  voiceOn = true;
  syncMusic();
  try {
    await playback;
  } finally {
    voiceOn = false;
    syncMusic();
  }
}
```

Musiques par époque (`modules/kit/music/`) : Shanghai 1941 = « Skyline » (Pixabay, libre) ; Néo-Paris 2087 = « Neo Paris » de la bande originale de *Remember Me*, **sous copyright, utilisable seulement pour le projet de cours**. Florence et les versions « tension » n'ont pas changé. Détails : `docs/propositions/musique-ecran.md`.

### 8.4 La mélodie sifflée

La mélodie de Néo-Paris est celle que le Directeur sifflait au bureau. Les pads ne jouent plus un son de synthé mais un sifflement humain, synthétisé avec Web Audio (aucun fichier) : une sinusoïde une octave au-dessus du pad, une petite glissade des lèvres vers chaque note, un vibrato qui arrive après l'attaque, un souffle filtré et un écho.

**`modules/kit/audio.js`**, lignes 114 à 128 :

```js
  frequencies.forEach((pad, i) => {
    const f = pad * 2;
    const start = t0 + i * gap;
    // Petite remontée de lèvres vers la note, puis vibrato qui s'installe.
    osc.frequency.setValueAtTime(f * 0.94, start);
    osc.frequency.exponentialRampToValueAtTime(f, start + 0.06);
    harmonic.frequency.setValueAtTime(f * 2 * 0.94, start);
    harmonic.frequency.exponentialRampToValueAtTime(f * 2, start + 0.06);
    band.frequency.setValueAtTime(f, start);
    depth.gain.setValueAtTime(0, start);
    depth.gain.linearRampToValueAtTime(f * 0.012, start + 0.22);
    amp.gain.setTargetAtTime(0.22, start, 0.02);
    // Respiration entre deux notes détachées.
    amp.gain.setTargetAtTime(0.02, start + hold, 0.03);
  });
```

`whistle(frequencies, gap, hold)` siffle une suite, `whistleNote(frequency, hold)` une seule note (pads du musicien et test du son). `playPads` appelle `whistle`. La mélodie fait maintenant 5 à 7 notes (section 6.7).

### 8.5 La page de démo

`http://localhost:5174/demo.html` (`phone/demo.html`, `phone/src/demo.js`, `phone/src/demo.css`) simule une partie complète sans serveur ni téléphones : on choisit le nombre de joueurs, le fil et la vitesse, et la page enchaîne l'intro de Kleïs, les arrivées d'époque avec l'appel, les énigmes, la scène du Directeur et la fin. Elle sert à montrer le jeu et à vérifier les voix et la musique. Les agents de l'appel s'appellent Alan, Sara, Basma et Yanis.

### 8.6 Énigmes retouchées

- **Codex miroir** : les pièces de la machine volante sont dessinées à la plume façon carnet de Léonard, dans `modules/codex/drawings.js`. Mêmes dessins sur l'écran (textures Phaser) et sur les téléphones (SVG inline), sans fichier à télécharger. `partSvg(id, scale)` dessine une pièce, `frameSvg(scale)` le bâti. Tests de l'écran : `modules/codex/screen.test.js`.
- **Autopsie** : la lanterne du gardien est un SVG (`modules/autopsy/assets/lantern.svg`), écran et téléphones refaits.
- **Pharmacie** : écran et téléphones refaits, tests mis à jour.
- **Coffre-fort** : voir la section 6.9.

## 9. Ajouts du 10 décembre

### 9.1 Le boulier (`modules/abacus/`)

Troisième énigme de Shanghai, entre l'autopsie et Florence. Le laissez-passer de Gu Sanye ouvre le pavillon d'isolement ; dans le bureau du Dr Kuroda, un coffre s'ouvre avec un boulier. Le code est le numéro du lot de « Sérum de l'Aube », écrit dans un registre en chiffres de Suzhou (les chiffres des marchands de Shanghai, 〇 à 〩).

Quatre pièces réparties avec `distribute` : le registre (Comptable), la table des chiffres (Interprète), le télégramme qui dit quelle ligne compte (Archiviste) et le boulier (Opérateur). À 2 joueurs : P1 registre et télégramme, P2 table et boulier.

Le serveur tire un code de 4 chiffres (le premier jamais 0) et 4 lignes leurres, puis écrit chaque numéro en Suzhou :

```js
export function suzhou(digits) {
  // Dans une suite de 1, 2 ou 3, les formes debout et couchées alternent.
  let upright = false;
  return digits
    .map((digit) => {
      const small = digit >= 1 && digit <= 3;
      const lying = small && upright;
      upright = small && !lying;
      return lying ? LYING[digit - 1] : SUZHOU[digit];
    })
    .join('');
}
```

Actions de l'opérateur : `{ type: 'set', rod, value }` règle une tige (jamais d'erreur), `{ type: 'pull' }` tire la poignée (code juste : `solved`, sinon `error`). Sur le téléphone, on touche directement les perles : la perle du haut vaut 5, celles du bas 1, une perle compte quand elle touche la barre. L'écran redessine le même boulier en direct.

### 9.2 Les ordres croisés (`modules/override/`)

Nouveau final. Quatre commandes (`dial` molette, `lever` levier, `button` bouton rouge, `sigil` cadran) réparties entre les joueurs. La consigne d'une commande de `slots[i]` s'affiche chez `slots[(i + 1) % n]` : personne n'a ses propres consignes. Trois phases avec de nouvelles cibles. `{ type: 'lock', control }` verrouille : valeur juste, voyant vert ; valeur fausse, une erreur et la phase repart de zéro.

Les pièges du Cartographe sont tirés dans `setup` (1, 2 puis 3 par phase, jamais avant 20 s, au moins 15 s d'écart) et déclenchés par `tick`, qui compte les secondes de la phase :

| Piège | Durée | Effet | Erreur ? |
|---|---|---|---|
| `fake` | 25 s | une consigne devient fausse, marquée ◈ | si on la suit |
| `jam` | 8 s | un téléphone passe en neige | non |
| `invert` | 10 s | molette ou cadran tourne à l'envers | non |
| `fakeKleis` | 8 s | alerte « déverrouillez ! » avec un bouton « Obéir » | si on obéit |

```js
// Pendant une interférence, la commande visée tourne dans l'autre sens.
function direction(state, control, dir) {
  return state.trap?.type === 'invert' && state.trap.control === control ? -dir : dir;
}
```

Quand un nouveau piège apparaît, `screen.js` joue une réplique du Cartographe (`assets/cartographe-1..3.mp3`, voix du Directeur trafiquée) ou la fausse Kleïs (`assets/fausse-kleis.mp3`). L'ancien coffre-fort reste enregistré : tant qu'il est aussi `isFinal`, le serveur tire l'un des deux au hasard.

### 9.3 Carte de rôle moins bavarde (`modules/kit/role.js`)

Pour laisser l'équipe réfléchir : l'objectif reste affiché, les étapes sont repliées derrière « Comment faire ? », et la ligne « à qui parler » n'apparaît qu'après `TALK_DELAY_MS` (45 s) sur ce rôle. Le compteur part de la première apparition du rôle et survit aux rafraîchissements de la vue.

### 9.4 Voix et appel

- Nouvelles voix de Kleïs : `apres-autopsy` (raccourcie), `abacus`, `apres-abacus` (reprend la poudre bleue et le saut vers Florence) et `override`.
- L'appel sur l'écran commun est plus petit et centré, avec un fond moins sombre, pour qu'on voie encore le décor (`screen/src/narrator.js`, `modules/kit/call.js`).
- La démo joue le boulier et le nouveau final (le coup suivant est recalculé à chaque tour, car les pièges changent la donne).

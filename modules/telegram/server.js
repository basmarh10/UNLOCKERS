// @ts-check
/**
 * Module 3 · Le télégramme (partie serveur). Fiche : docs/modules/telegram.md.
 *
 * Un télégramme chiffré (4 groupes de 4 chiffres) : retirer la clé chiffre par chiffre,
 * retrouver chaque caractère dans le code télégraphique, composer le message.
 *
 * ⚠️ Ce fichier contient la solution : il ne doit jamais être envoyé au client.
 */

/**
 * @typedef {import('@unlockers/shared/types.js').Slot} Slot
 * @typedef {import('@unlockers/shared/types.js').Rng} Rng
 * @typedef {'codebook' | 'key' | 'method' | 'controls'} Piece
 * @typedef {{ code: string, char: string, meaning: string }} CodebookEntry
 */

/**
 * État interne du module.
 * @typedef {object} TelegramState
 * @property {string[]} message        Les 4 caractères à composer (solution)
 * @property {string} meaning          Le message en clair (élément pour le module final)
 * @property {CodebookEntry[]} codebook 12 entrées triées par code (4 utiles + 8 leurres)
 * @property {{ char: string, meaning: string }[]} choices Boutons du manipulateur (ordre mélangé)
 * @property {string} key              Clé du jour, 4 chiffres
 * @property {string[]} groups         Le télégramme chiffré, 4 groupes de 4 chiffres
 * @property {Slot[]} slots            Places présentes au lancement
 * @property {string[]} composed       Caractères composés par l'opérateur
 * @property {boolean} solved
 */

/** Sens de chaque caractère utilisé (messages et leurres). */
const MEANINGS = Object.freeze({
  午: 'midi',
  夜: 'nuit',
  南: 'sud',
  京: 'capitale',
  明: 'demain',
  日: 'jour',
  北: 'nord',
  站: 'gare',
  三: 'trois',
  号: 'numéro',
  仓: 'entrepôt',
  库: 'réserve',
  今: 'ce',
  外: 'dehors',
  滩: 'rive',
  东: 'est',
  门: 'porte',
  汽: 'vapeur',
  车: 'voiture',
  西: 'ouest',
  山: 'montagne',
  水: 'eau',
  火: 'feu',
  月: 'lune',
  人: 'homme',
  大: 'grand',
  中: 'milieu',
  船: 'bateau',
  金: 'or',
  药: 'remède',
  医: 'médecin',
  血: 'sang',
});

/** Messages possibles : 4 caractères tous différents + traduction (élément pour le final). */
const MESSAGES = Object.freeze([
  { text: '午夜南京', meaning: 'Minuit, Nankin' },
  { text: '明日北站', meaning: 'Demain, gare du Nord' },
  { text: '三号仓库', meaning: 'Entrepôt numéro 3' },
  { text: '今夜外滩', meaning: 'Cette nuit, le Bund' },
  { text: '东门汽车', meaning: 'Porte Est, voiture' },
]);

const MESSAGE_LENGTH = 4;
const CODEBOOK_SIZE = 12;

/** Répartition des pièces selon le nombre de places présentes (index = rang dans `slots`). */
/** @type {Record<number, Piece[][]>} */
const DISTRIBUTION = {
  2: [
    ['codebook', 'method'],
    ['key', 'controls'],
  ],
  3: [['codebook'], ['key', 'controls'], ['method']],
  4: [['codebook'], ['key'], ['method'], ['controls']],
};

const METHOD_TEXT =
  'Soustraire la clé du jour chiffre par chiffre, sans retenue : si le résultat est négatif, ' +
  'ajouter 10. Chaque groupe obtenu est un numéro du code télégraphique. ' +
  'Lire les groupes de gauche à droite.';

// ─── Outils ─────────────────────────────────────────────────────────────────

/**
 * @param {number} max
 * @param {Rng} rng
 */
const randomInt = (max, rng) => Math.floor(rng() * max);

/**
 * Mélange une copie (Fisher-Yates).
 * @template T
 * @param {readonly T[]} items
 * @param {Rng} rng
 * @returns {T[]}
 */
function shuffle(items, rng) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1, rng);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** @param {Rng} rng */
const randomDigits = (rng) => Array.from({ length: 4 }, () => String(randomInt(10, rng))).join('');

/**
 * Chiffre un code : chaque chiffre + chiffre de la clé, modulo 10.
 * @param {string} code 4 chiffres
 * @param {string} key 4 chiffres
 * @returns {string}
 */
export function encodeCode(code, key) {
  return [...code].map((d, i) => String((Number(d) + Number(key[i])) % 10)).join('');
}

/**
 * Déchiffre un groupe : chaque chiffre − chiffre de la clé, modulo 10 (sans retenue).
 * @param {string} group 4 chiffres
 * @param {string} key 4 chiffres
 * @returns {string}
 */
export function decodeGroup(group, key) {
  return [...group].map((d, i) => String((Number(d) - Number(key[i]) + 10) % 10)).join('');
}

/**
 * Pièces d'information de `slot` parmi les places présentes.
 * @param {Slot} slot
 * @param {readonly Slot[]} slots places présentes (2 à 4)
 * @returns {Piece[]}
 */
export function piecesFor(slot, slots) {
  const table = DISTRIBUTION[slots.length];
  const index = slots.indexOf(slot);
  if (!table || index < 0) return [];
  return [...table[index]];
}

/**
 * Place qui tient le manipulateur.
 * @param {readonly Slot[]} slots
 * @returns {Slot | undefined}
 */
const controlsSlot = (slots) => slots.find((s) => piecesFor(s, slots).includes('controls'));

/**
 * Refus d'une action : le moteur la transforme en `INVALID_ACTION`, sans compter d'erreur.
 * @param {string} reason
 * @returns {never}
 */
function refuse(reason) {
  throw new Error(`telegram : ${reason}`);
}

// ─── Contrat du module ──────────────────────────────────────────────────────

/** @type {import('@unlockers/shared/types.js').ModuleDefinition<TelegramState>} */
export default {
  // Génération du télégramme. Tout passe par `rng` : même graine, même télégramme.
  // - Les codes sont uniques (boucle `while`) : sinon deux caractères pourraient partager un
  //   code et l'énigme aurait deux réponses possibles.
  // - Le code télégraphique est trié par numéro, pas dans l'ordre du message : sinon la
  //   position des lignes donnerait la réponse sans rien déchiffrer.
  // - J'interdis la clé 0000 : les groupes seraient alors les codes en clair et l'étape
  //   « retirer la clé » ne servirait à rien.
  setup({ slots, rng }) {
    const picked = MESSAGES[randomInt(MESSAGES.length, rng)];
    const message = [...picked.text];
    const decoys = shuffle(
      Object.keys(MEANINGS).filter((c) => !message.includes(c)),
      rng,
    ).slice(0, CODEBOOK_SIZE - MESSAGE_LENGTH);

    /** @type {Set<string>} */
    const usedCodes = new Set();
    const nextCode = () => {
      let code = randomDigits(rng);
      while (usedCodes.has(code)) code = randomDigits(rng);
      usedCodes.add(code);
      return code;
    };

    const chars = [...message, ...decoys];
    const codebook = chars
      .map((char) => ({ code: nextCode(), char, meaning: MEANINGS[char] }))
      .sort((a, b) => a.code.localeCompare(b.code));
    const codeOf = new Map(codebook.map((e) => [e.char, e.code]));

    let key = randomDigits(rng);
    while (key === '0000') key = randomDigits(rng);

    return {
      message,
      meaning: picked.meaning,
      codebook,
      choices: shuffle(chars, rng).map((char) => ({ char, meaning: MEANINGS[char] })),
      key,
      groups: message.map((char) => encodeCode(/** @type {string} */ (codeOf.get(char)), key)),
      slots: [...slots],
      composed: [],
      solved: false,
    };
  },

  viewFor(state, slot, slots) {
    const pieces = piecesFor(slot, slots);
    /** @type {Record<string, unknown>} */
    const view = { pieces };
    if (pieces.includes('codebook')) view.codebook = state.codebook.map((e) => ({ ...e }));
    if (pieces.includes('key')) view.key = state.key;
    if (pieces.includes('method')) view.method = METHOD_TEXT;
    if (pieces.includes('controls')) {
      view.controls = {
        choices: state.choices.map((c) => ({ ...c })),
        composed: [...state.composed],
      };
    }
    return view;
  },

  screenView(state) {
    return {
      groups: [...state.groups],
      received: [...state.composed],
      solved: state.solved,
      decoded: state.solved ? state.meaning : null,
    };
  },

  /**
   * @param {TelegramState} state
   * @param {Slot} slot
   * @param {unknown} action
   * @param {Slot[]} [slots] places présentes (après une redistribution) ; celles du lancement sinon
   */
  handleAction(state, slot, action, slots = state.slots) {
    if (state.solved) refuse('module déjà résolu');
    if (slot !== controlsSlot(slots)) refuse(`${slot} n'a pas le manipulateur`);
    const a = /** @type {{ type?: unknown, char?: unknown } | null} */ (action);

    switch (a?.type) {
      case 'press': {
        if (!state.choices.some((c) => c.char === a.char)) refuse('caractère inconnu');
        if (state.composed.length >= MESSAGE_LENGTH) refuse('message déjà complet');
        return {
          result: 'ok',
          state: { ...state, composed: [...state.composed, /** @type {string} */ (a.char)] },
        };
      }
      case 'erase':
        return { result: 'ok', state: { ...state, composed: state.composed.slice(0, -1) } };
      case 'clear':
        return { result: 'ok', state: { ...state, composed: [] } };
      case 'send': {
        if (state.composed.length !== MESSAGE_LENGTH) refuse('message incomplet');
        const correct = state.composed.every((char, i) => char === state.message[i]);
        return correct
          ? { result: 'solved', state: { ...state, solved: true } }
          : { result: 'error', state: { ...state, composed: [] } };
      }
      default:
        return refuse('action inconnue');
    }
  },
};

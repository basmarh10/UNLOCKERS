// @ts-check
/**
 * Énigme « L'autopsie » (Shanghai 1941, Alan). Fiche : docs/enigmes-epoques.md.
 *
 * Étape 1 : 5 corps sous des draps. L'examinateur voit le corps sur son téléphone jusqu'à
 * ce qu'il referme le drap ou que la lanterne du gardien l'éclaire et le fasse retomber.
 * Les autres ont le signalement de Gu Sanye.
 * Étape 2 : sur le bon corps, la balle ; un autre joueur a la planche des armes.
 *
 * Ce fichier n'est JAMAIS envoyé au client : il contient la solution.
 */
import { controllerAt, distribute } from '../kit/pieces.js';
import { pick, shuffle } from '../kit/rng.js';

/**
 * @typedef {import('@unlockers/shared/types.js').Slot} Slot
 * @typedef {{ height: string, tattoo: string, goldTooth: boolean, scar: string, ring: boolean }} Body
 * @typedef {keyof Body} Trait
 */

/**
 * @typedef {object} AutopsyState
 * @property {Body[]} bodies
 * @property {number} target        index du corps de Gu Sanye (0 à 4)
 * @property {Trait[]} traits       traits du signalement (tous vrais pour la cible)
 * @property {string} weapon        id de l'arme du crime
 * @property {number} examinerIndex
 * @property {Slot} examiner
 * @property {number} clock         secondes écoulées (hook tick)
 * @property {number} period        secondes passées par la lanterne sur chaque drap
 * @property {{ body: number } | null} revealed  drap soulevé en ce moment
 * @property {1 | 2} step
 * @property {number | null} identified
 * @property {number | null} caughtAt  dernier drap soulevé sous la lanterne (animation écran)
 * @property {boolean} solved
 * @property {boolean} riddles     témoignages à interpréter (3 joueurs et plus)
 */

export const HEIGHTS = ['petit', 'moyen', 'grand'];
export const TATTOOS = ['aucun', 'carpe', 'dragon', 'caractère 青'];
export const SCARS = ['aucune', 'visage', 'bras', 'torse'];
export const TRAITS = /** @type {const} */ (['height', 'tattoo', 'goldTooth', 'scar', 'ring']);
/** Ordre de balayage de la lanterne : aller-retour sur les 5 draps. */
export const SWEEP = [0, 1, 2, 3, 4, 3, 2, 1];

/** Armes possibles : la balle (étape 2) en désigne une. */
export const WEAPONS = Object.freeze([
  { id: 'mauser', name: 'Mauser C96', caliber: '7,63 mm', tip: 'pointue', faction: 'Juntong' },
  {
    id: 'nambu',
    name: 'Nambu Type 14',
    caliber: '8 mm',
    tip: 'pointue',
    faction: 'Armée japonaise',
  },
  {
    id: 'browning',
    name: 'Browning 1910',
    caliber: '7,65 mm',
    tip: 'ronde',
    faction: 'Police de la Concession',
  },
  { id: 'colt', name: 'Colt 1911', caliber: '11,43 mm', tip: 'ronde', faction: 'Bande Verte' },
]);

/**
 * Témoignages « à interpréter » (3 joueurs et plus) : le témoin doit comprendre ce qu'il
 * raconte avant de pouvoir guider l'examinateur. Clé : trait, puis valeur.
 */
export const RIDDLES = Object.freeze({
  height: {
    petit: 'Il devait monter sur un tabouret pour atteindre les étagères.',
    moyen: 'Ni grand ni petit : il passait inaperçu dans la foule.',
    grand: 'Il se cognait la tête aux portes de l’hôpital.',
  },
  tattoo: {
    aucun: 'Aucune encre sur sa peau : il méprisait les marques de clan.',
    carpe: 'Sur son épaule, le poisson qui remonte le courant.',
    dragon: 'Sur son dos veillait la bête qui crache le feu.',
    'caractère 青': 'On lui avait tatoué le nom de sa bande, en un seul caractère.',
  },
  goldTooth: {
    true: 'Quand il riait, sa bouche jetait un éclat de métal précieux.',
    false: 'Toutes ses dents étaient d’origine, sans le moindre éclat.',
  },
  scar: {
    aucune: 'Pas une seule cicatrice : il ne se battait jamais lui-même.',
    visage: 'Une vieille balafre lui barrait la joue.',
    bras: 'Une lame avait laissé sa trace là où l’on retrousse la manche.',
    torse: 'Il cachait sous sa chemise la marque d’une ancienne balle.',
  },
  ring: {
    true: 'Il ne quittait jamais le bijou de son petit doigt.',
    false: 'Ses doigts étaient nus, comme ceux d’un moine.',
  },
});

/**
 * Phrase du signalement pour un trait du corps cible.
 * @param {Body} body
 * @param {Trait} trait
 * @param {boolean} [riddle]  témoignage à interpréter (3 joueurs et plus)
 */
export function traitText(body, trait, riddle = false) {
  if (riddle) return /** @type {any} */ (RIDDLES)[trait][String(body[trait])];
  switch (trait) {
    case 'height':
      return body.height === 'moyen' ? 'Il était de taille moyenne.' : `Il était ${body.height}.`;
    case 'tattoo':
      return body.tattoo === 'aucun'
        ? 'Il n’avait aucun tatouage.'
        : `Il avait un tatouage : ${body.tattoo} (signe de la Bande Verte).`;
    case 'goldTooth':
      return body.goldTooth ? 'Il avait une dent en or.' : 'Il n’avait pas de dent en or.';
    case 'scar':
      return body.scar === 'aucune'
        ? 'Il n’avait aucune cicatrice.'
        : `Il avait une cicatrice : ${body.scar}.`;
    case 'ring':
      return body.ring ? 'Il portait une chevalière.' : 'Il ne portait aucune bague.';
  }
}

/**
 * Description complète d'un corps (vue de l'examinateur quand il soulève le drap).
 * @param {Body} body
 */
export function describe(body) {
  return [
    `Taille : ${body.height}`,
    `Tatouage : ${body.tattoo}`,
    `Dent en or : ${body.goldTooth ? 'oui' : 'non'}`,
    `Cicatrice : ${body.scar}`,
    `Bague : ${body.ring ? 'oui' : 'non'}`,
  ];
}

/**
 * @param {() => number} rng
 * @returns {Body}
 */
function randomBody(rng) {
  return {
    height: pick(rng, HEIGHTS),
    tattoo: pick(rng, TATTOOS),
    goldTooth: rng() < 0.5,
    scar: pick(rng, SCARS),
    ring: rng() < 0.5,
  };
}

/**
 * Une autre valeur que `current` pour ce trait.
 * @param {() => number} rng
 * @param {Trait} trait
 * @param {any} current
 */
function differentValue(rng, trait, current) {
  const values = {
    height: HEIGHTS,
    tattoo: TATTOOS,
    scar: SCARS,
    goldTooth: [true, false],
    ring: [true, false],
  }[trait];
  return pick(
    rng,
    values.filter((v) => v !== current),
  );
}

/**
 * @param {AutopsyState} state
 * @param {number} [offset] nombre de draps à avancer dans le balayage
 */
export const lanternAt = (state, offset = 0) =>
  SWEEP[(Math.floor(state.clock / state.period) + offset) % SWEEP.length];

/**
 * Corps compatibles avec une liste de traits de la cible.
 * @param {Body[]} bodies
 * @param {Body} target
 * @param {readonly Trait[]} traits
 */
export function matching(bodies, target, traits) {
  return bodies.filter((b) => traits.every((t) => b[t] === target[t]));
}

/**
 * Chaque témoin reçoit au moins un trait. La planche des armes complète le rôle
 * de l'un d'eux. L'examinateur observe les corps et valide les réponses.
 * @param {AutopsyState} state
 * @param {readonly Slot[]} slots
 * @returns {Record<string, string[]>}
 */
function piecesBySlot(state, slots) {
  const examiner = examinerOf(state, slots);
  const witnesses = slots.filter((s) => s !== examiner);
  const pieces = [...state.traits.map((t) => `trait:${t}`), 'reference'];
  const bySlot = distribute(pieces, witnesses.length ? witnesses : slots);
  return { ...bySlot, [examiner]: [] };
}

/**
 * @param {AutopsyState} state
 * @param {readonly Slot[]} slots
 * @returns {Slot}
 */
export function examinerOf(state, slots) {
  return slots.includes(state.examiner)
    ? state.examiner
    : /** @type {Slot} */ (controllerAt(slots, state.examinerIndex));
}

/** @type {import('@unlockers/shared/types.js').ModuleDefinition<AutopsyState>} */
export default {
  setup({ slots, rng }) {
    const n = slots.length;
    const traitCount = Math.min(4, n); // 2 traits à 2 joueurs, 3 à 3, 4 à 4
    const traits = /** @type {Trait[]} */ (shuffle(rng, TRAITS).slice(0, traitCount));
    const target = Math.floor(rng() * 5);
    // Construction : chaque autre corps diffère de la cible sur UN trait du signalement
    // (et chaque trait sert au moins une fois). Le signalement désigne donc un seul corps,
    // et retirer un trait en laisse passer un autre : chaque témoin compte.
    /** @type {Body[]} */
    let bodies = [];
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const goal = randomBody(rng);
      const killers = shuffle(rng, [
        ...traits,
        ...Array.from({ length: 4 - traits.length }, () => pick(rng, traits)),
      ]);
      const others = killers.map((killer) => {
        const body = { ...randomBody(rng) };
        for (const t of traits) /** @type {any} */ (body)[t] = goal[t];
        /** @type {any} */ (body)[killer] = differentValue(rng, killer, goal[killer]);
        return body;
      });
      bodies = [...others.slice(0, target), goal, ...others.slice(target)];
      if (new Set(bodies.map((b) => JSON.stringify(b))).size === 5) break;
    }
    return {
      bodies,
      target,
      traits,
      weapon: pick(rng, WEAPONS).id,
      examinerIndex: 0,
      examiner: slots[0],
      clock: 0,
      period: n >= 4 ? 1 : 2,
      revealed: null,
      step: 1,
      identified: null,
      caughtAt: null,
      solved: false,
      riddles: n >= 3,
    };
  },

  viewFor(state, slot, slots) {
    const examiner = examinerOf(state, slots);
    const pieces = piecesBySlot(state, slots)[slot] ?? [];
    const target = state.bodies[state.target];
    const base = { step: state.step, examiner, solved: state.solved };
    if (slot === examiner) {
      const revealed = state.revealed;
      return {
        ...base,
        role: 'examiner',
        lantern: lanternAt(state) + 1,
        lanternNext: lanternAt(state, 1) + 1,
        caughtAt: state.caughtAt === null ? null : state.caughtAt + 1,
        revealed: revealed
          ? {
              body: revealed.body + 1,
              lines: describe(state.bodies[revealed.body]),
            }
          : null,
        identified: state.identified === null ? null : state.identified + 1,
        bullet:
          state.step === 2
            ? (() => {
                const w = /** @type {any} */ (WEAPONS.find((x) => x.id === state.weapon));
                return { caliber: w.caliber, tip: w.tip };
              })()
            : null,
        weapons: state.step === 2 ? WEAPONS.map((w) => ({ id: w.id, name: w.name })) : [],
      };
    }
    return {
      ...base,
      role: 'witness',
      traits: pieces
        .filter((p) => p.startsWith('trait:'))
        .map((p) => traitText(target, /** @type {Trait} */ (p.slice(6)), state.riddles)),
      reference: pieces.includes('reference')
        ? WEAPONS.map(({ name, caliber, tip, faction }) => ({ name, caliber, tip, faction }))
        : null,
    };
  },

  screenView(state) {
    return {
      bodies: 5,
      lantern: lanternAt(state),
      lanternNext: lanternAt(state, 1),
      lifted: state.revealed ? state.revealed.body : null,
      caughtAt: state.caughtAt,
      step: state.step,
      identified: state.identified,
      solved: state.solved,
    };
  },

  /**
   * Actions de l'examinateur : `{ type: 'lift', body: 1-5 }`, `{ type: 'close' }`,
   * `{ type: 'identify', body: 1-5 }`, `{ type: 'weapon', weapon: id }`.
   * @param {AutopsyState} state
   * @param {Slot} slot
   * @param {unknown} action
   * @param {Slot[]} [slots]
   */
  handleAction(state, slot, action, slots) {
    const examiner = slots ? examinerOf(state, slots) : state.examiner;
    if (slot !== examiner) throw new Error('Seul l’examinateur peut agir');
    const a = /** @type {{ type?: unknown, body?: unknown, weapon?: unknown }} */ (action ?? {});

    if (a.type === 'close') {
      if (state.step !== 1 || !state.revealed) throw new Error('Aucun drap soulevé');
      return { result: 'ok', state: { ...state, revealed: null } };
    }

    if (a.type === 'lift' || a.type === 'identify') {
      if (state.step !== 1) throw new Error('Étape terminée');
      if (state.revealed) throw new Error('Referme d’abord le drap soulevé');
      const body = Number(a.body) - 1;
      if (!Number.isInteger(body) || body < 0 || body > 4) throw new Error('Drap invalide');
      if (a.type === 'lift') {
        if (lanternAt(state) === body) {
          return { result: 'error', state: { ...state, caughtAt: body } };
        }
        return {
          result: 'ok',
          state: {
            ...state,
            caughtAt: null,
            revealed: { body },
          },
        };
      }
      if (body !== state.target) return { result: 'error', state };
      return { result: 'ok', state: { ...state, step: 2, identified: body, caughtAt: null } };
    }

    if (a.type === 'weapon') {
      if (state.step !== 2) throw new Error('Identifiez d’abord le corps');
      if (!WEAPONS.some((w) => w.id === a.weapon)) throw new Error('Arme inconnue');
      if (a.weapon !== state.weapon) return { result: 'error', state };
      return { result: 'solved', state: { ...state, solved: true } };
    }
    throw new Error('Action inconnue');
  },

  /** Chaque seconde : si la lanterne atteint le drap soulevé, le gardien le voit. */
  tick(state) {
    if (state.solved) return null;
    const next = { ...state, clock: state.clock + 1, caughtAt: null };
    if (next.revealed?.body === lanternAt(next)) {
      return { result: 'error', state: { ...next, revealed: null, caughtAt: next.revealed.body } };
    }
    return { result: 'ok', state: next };
  },
};

/**
 * Aide au debug (bac à sable uniquement).
 * @type {{ solution: (state: AutopsyState) => string, solve: (state: AutopsyState, slots: Slot[]) => [Slot, unknown][] }}
 */
export const debug = {
  solution(state) {
    const w = WEAPONS.find((x) => x.id === state.weapon);
    return `Gu Sanye est sous le drap ${state.target + 1} (${state.traits.join(', ')}). Arme : ${w?.name} (${w?.caliber}, ${w?.tip}) → ${w?.faction}.`;
  },
  solve(state, slots) {
    const examiner = examinerOf(state, slots);
    if (state.solved) return [];
    /** @type {[Slot, unknown][]} */
    const actions = [];
    if (state.step === 1) {
      if (state.revealed) actions.push([examiner, { type: 'close' }]);
      actions.push([examiner, { type: 'identify', body: state.target + 1 }]);
    }
    actions.push([examiner, { type: 'weapon', weapon: state.weapon }]);
    return actions;
  },
};

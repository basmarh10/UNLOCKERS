// @ts-check
/**
 * Mode histoire (Alan, 09/12) : énigmes dans l'ordre des époques, une à la fois, chrono par énigme.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES } from '@unlockers/shared';
import { Room } from '../src/rooms/Room.js';
import { Game, STORY_REVEAL_SECONDS } from '../src/game/Game.js';
import { parseEpochs, parseModuleSeconds } from '../src/config.js';
import { makeTestModule } from './fixtures/testModules.js';

/**
 * @param {string} id
 * @param {string | undefined} epoch
 * @param {{ isFinal?: boolean, minPlayers?: number }} [options]
 */
function withEpoch(id, epoch, options) {
  const entry = makeTestModule(id, options);
  return { ...entry, config: /** @type {any} */ ({ ...entry.config, epoch }) };
}

// Volontairement dans le désordre : seul l'ordre des époques puis celui du registre compte.
const REGISTRY = [
  withEpoch('paris-a', 'neo-paris-2087'),
  withEpoch('shanghai-a', 'shanghai-1941'),
  withEpoch('florence-a', 'florence-1503'),
  withEpoch('shanghai-b', 'shanghai-1941', { minPlayers: 3 }),
  withEpoch('sans-epoque', undefined),
  withEpoch('final', undefined, { isFinal: true }),
];

const RULES = { ...DEFAULT_RULES, moduleSeconds: 120 };

/** @param {number} players @param {object} [rules] */
function startGame(players = 2, rules = RULES) {
  const room = new Room('ABCD');
  for (let i = 0; i < players; i += 1) room.join({ nickname: `J${i + 1}` });
  let clock = 0;
  const game = new Game(room, {
    registry: REGISTRY,
    rules: /** @type {any} */ (rules),
    seed: 7,
    now: () => (clock += 1000),
  });
  game.start();
  return game;
}

/** @param {Game} game */
function solveFocused(game) {
  const module = /** @type {any} */ (game.moduleById(game.focusedModuleId));
  const slot = game.slots[0];
  const outcome = game.act(slot, module.id, { type: 'guess', value: module.state.secret });
  // Révélation : l'énigme résolue reste affichée, puis la suivante s'ouvre.
  for (let i = 0; i < STORY_REVEAL_SECONDS && game.isPlaying; i += 1) game.tick();
  return outcome;
}

describe('mode histoire', () => {
  it("l'énigme finale repart avec un compteur d'erreurs vierge", () => {
    const game = startGame(2);
    const first = /** @type {any} */ (game.moduleById(game.focusedModuleId));
    game.act(game.slots[0], first.id, { type: 'guess', value: 'faux' });
    expect(game.errors).toBe(1);
    let guard = 0;
    while (!game.moduleById(game.focusedModuleId)?.isFinal && guard++ < 10) solveFocused(game);
    expect(game.moduleById(game.focusedModuleId)?.isFinal).toBe(true);
    expect(game.errors).toBe(0);
  });

  it("suit l'ordre Shanghai, Florence, Néo-Paris puis le final, sans module sans époque", () => {
    const game = startGame(2);
    expect(game.modules.map((m) => m.id)).toEqual(['shanghai-a', 'florence-a', 'paris-a', 'final']);
  });

  it("n'ouvre qu'une énigme à la fois et relance le chrono à chaque énigme", () => {
    const game = startGame(2);
    expect(game.modules.map((m) => m.status)).toEqual(['active', 'locked', 'locked', 'locked']);
    expect(game.timeLeft).toBe(120);
    for (let i = 0; i < 50; i += 1) game.tick();
    expect(game.timeLeft).toBe(70);
    expect(solveFocused(game).ok).toBe(true);
    expect(game.focusedModuleId).toBe('florence-a');
    expect(game.timeLeft).toBe(120);
    expect(game.modules.map((m) => m.status)).toEqual(['solved', 'active', 'locked', 'locked']);
  });

  it('ouvre le final après la dernière énigme et gagne en le résolvant', () => {
    const game = startGame(2);
    for (let i = 0; i < 3; i += 1) solveFocused(game);
    expect(game.focusedModuleId).toBe('final');
    solveFocused(game);
    expect(game.over).toMatchObject({ result: 'won' });
  });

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

  it("perd quand le chrono d'une énigme arrive à 0", () => {
    const game = startGame(2);
    for (let i = 0; i < 120; i += 1) game.tick();
    expect(game.over).toMatchObject({ result: 'lost' });
  });

  it("garde le mode d'origine quand moduleSeconds vaut 0", () => {
    const game = startGame(2, DEFAULT_RULES);
    expect(game.timeLeft).toBe(DEFAULT_RULES.durationSeconds);
  });

  it("garde l'énigme résolue à l'écran pendant la révélation, chrono figé", () => {
    const game = startGame(2);
    for (let i = 0; i < 10; i += 1) game.tick();
    const module = /** @type {any} */ (game.moduleById('shanghai-a'));
    game.act(game.slots[0], 'shanghai-a', { type: 'guess', value: module.state.secret });
    expect(game.focusedModuleId).toBe('shanghai-a');
    game.tick();
    expect(game.focusedModuleId).toBe('shanghai-a');
    expect(game.timeLeft).toBe(110);
    for (let i = 1; i < STORY_REVEAL_SECONDS; i += 1) game.tick();
    expect(game.focusedModuleId).toBe('florence-a');
    expect(game.timeLeft).toBe(120);
    expect(game.tickResults).toEqual([{ moduleId: 'florence-a', result: 'ok' }]);
  });

  it('compte le temps joué sans les pauses', () => {
    const game = startGame(2);
    for (let i = 0; i < 30; i += 1) game.tick();
    game.pause('P2');
    for (let i = 0; i < 45; i += 1) game.tick();
    game.playerBack('P2');
    for (let i = 0; i < 3; i += 1) solveFocused(game);
    solveFocused(game);
    expect(game.over).toMatchObject({ result: 'won', time: 30 + 3 * STORY_REVEAL_SECONDS });
  });

  it('refuse une époque inconnue ou une durée invalide dans la configuration', () => {
    expect(parseEpochs(' florence-1503 , neo-paris-2087')).toEqual([
      'florence-1503',
      'neo-paris-2087',
    ]);
    expect(parseEpochs('  ')).toBeNull();
    expect(() => parseEpochs('florance-1503')).toThrow(/GAME_EPOCHS/);
    expect(parseModuleSeconds(undefined)).toBe(240);
    expect(parseModuleSeconds('0')).toBe(0);
    expect(() => parseModuleSeconds('Infinity')).toThrow(/MODULE_DURATION/);
    expect(() => parseModuleSeconds('-5')).toThrow(/MODULE_DURATION/);
  });
});

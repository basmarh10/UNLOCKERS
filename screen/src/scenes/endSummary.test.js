// Scène Fin : textes calculés à partir de game:over (tâche Notion #38).
import { describe, expect, it } from 'vitest';
import { endSummary, formatDuration } from './endSummary.js';
import { END_SCENE_KEY, EndScene } from './EndScene.js';

describe('formatDuration', () => {
  it.each([
    [0, '0:00'],
    [9, '0:09'],
    [65, '1:05'],
    [300, '5:00'],
    [-3, '0:00'],
  ])('%i s → %s', (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected);
  });
});

describe('endSummary', () => {
  it('victoire', () => {
    expect(endSummary({ result: 'won', reason: 'final_solved', time: 187, errors: 1 }, 3)).toEqual({
      won: true,
      title: 'MISSION RÉUSSIE',
      reason: 'Le module final est désamorcé.',
      time: 'Temps : 3:07',
      errors: 'Erreurs : 1 / 3',
      timeValue: '3:07',
      errorsValue: '1 / 3',
    });
  });

  it.each([
    ['time_up', 'Le chrono est arrivé à zéro.'],
    ['too_many_errors', 'Trop d’erreurs : l’alarme a sonné.'],
    ['not_enough_players', 'Pas assez d’agents pour continuer.'],
  ])('défaite %s', (reason, label) => {
    const summary = endSummary({ result: 'lost', reason, time: 300, errors: 3 });
    expect(summary).toMatchObject({ won: false, title: 'MISSION ÉCHOUÉE', reason: label });
    expect(summary.errors).toBe('Erreurs : 3');
    expect(summary.errorsValue).toBe('3');
    expect(summary.timeValue).toBe('5:00');
  });
});

describe('EndScene', () => {
  it('est une config de scène Phaser avec sa clé, init et create', () => {
    expect(EndScene.key).toBe(END_SCENE_KEY);
    expect(typeof EndScene.init).toBe('function');
    expect(typeof EndScene.create).toBe('function');
  });
});

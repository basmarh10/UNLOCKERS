import { afterEach, describe, expect, it, vi } from 'vitest';
import { captionAt, followCaptions, splitCaptions } from './captions.js';

describe('splitCaptions', () => {
  it('regroupe deux phrases au plus et garde leur ponctuation', () => {
    expect(splitCaptions('  Prêts ?\n Oui ! On y va… C’est parti. Encore une phrase. ')).toEqual([
      'Prêts ? Oui !',
      'On y va… C’est parti.',
      'Encore une phrase.',
    ]);
  });

  it('respecte la limite en coupant les longues phrases entre les mots', () => {
    expect(splitCaptions('Alors on avance ici. Oui.', 12)).toEqual([
      'Alors on',
      'avance ici.',
      'Oui.',
    ]);
    expect(splitCaptions('Hypervitesse !', 5)).toEqual(['Hyper', 'vites', 'se !']);
    expect(splitCaptions('   ')).toEqual([]);
  });
});

describe('captionAt', () => {
  it('choisit le carton selon le nombre de caractères parcourus', () => {
    const cards = ['A.', 'Une deuxième phrase.'];
    const boundary = 3 / cards.join(' ').length;
    expect(captionAt(cards, -1)).toBe(cards[0]);
    expect(captionAt(cards, boundary - 0.01)).toBe(cards[0]);
    expect(captionAt(cards, boundary)).toBe(cards[1]);
    expect(captionAt(cards, 1)).toBe(cards[1]);
    expect(captionAt([], 0)).toBe('');
  });
});

describe('followCaptions', () => {
  afterEach(() => vi.useRealTimers());

  it('affiche le carton suivant environ 0,6 seconde avant sa limite', () => {
    const audio = Object.assign(new EventTarget(), { currentTime: 9.3, duration: 19 });
    const show = vi.fn();
    const stop = followCaptions('Un. Deux. Oui. Non.', audio, show);
    expect(show).toHaveBeenLastCalledWith('Un. Deux.');
    audio.currentTime = 9.5;
    audio.dispatchEvent(new Event('timeupdate'));
    expect(show).toHaveBeenLastCalledWith('Oui. Non.');
    stop();
  });

  it('écoute la position audio et avance toutes les quatre secondes sans durée', () => {
    vi.useFakeTimers();
    const audio = Object.assign(new EventTarget(), { currentTime: 0, duration: NaN });
    const show = vi.fn();
    const stop = followCaptions('Un. Deux. Trois. Quatre. Cinq.', audio, show);
    expect(show).toHaveBeenLastCalledWith('Un. Deux.');
    vi.advanceTimersByTime(3999);
    expect(show).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(show).toHaveBeenLastCalledWith('Trois. Quatre.');

    audio.duration = 20;
    audio.currentTime = 19;
    audio.dispatchEvent(new Event('timeupdate'));
    expect(show).toHaveBeenLastCalledWith('Cinq.');
    stop();
    audio.currentTime = 0;
    audio.dispatchEvent(new Event('timeupdate'));
    vi.advanceTimersByTime(4000);
    expect(show).toHaveBeenCalledTimes(3);
  });
});

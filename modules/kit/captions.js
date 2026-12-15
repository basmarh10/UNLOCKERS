// @ts-check
/**
 * Sous-titres de Kleïs, un carton à la fois.
 * 1. On découpe le texte en phrases, regroupées par deux au plus (110 caractères maximum).
 * 2. La position dans le texte suit la lecture avec une légère avance.
 * 3. On affiche le carton qui contient cette position.
 */

const CAPTION_LEAD_SECONDS = 0.6;

/** Découpe un texte en cartons de sous-titres. @param {string} text */
export function splitCaptions(text, max = 110) {
  const cards = [];
  let card = '';
  let sentences = 0;
  max = Math.max(1, Math.floor(max) || 110);
  for (let sentence of text
    .trim()
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?…]) /)) {
    if (!sentence) continue;
    if (card && (sentences === 2 || card.length + 1 + sentence.length > max)) {
      cards.push(card);
      card = '';
      sentences = 0;
    }
    // Une phrase trop longue est coupée au dernier espace possible.
    while (sentence.length > max) {
      const end = sentence.lastIndexOf(' ', max);
      const cut = end > 0 ? end : max;
      cards.push(sentence.slice(0, cut));
      sentence = sentence.slice(cut).trimStart();
    }
    card = card ? `${card} ${sentence}` : sentence;
    sentences += 1;
  }
  if (card) cards.push(card);
  return cards;
}

/** Carton à afficher quand la voix en est à `ratio` (0 à 1). @param {string[]} cards @param {number} ratio */
export function captionAt(cards, ratio) {
  const length = cards.join(' ').length;
  let position = Math.max(0, Math.min(1, ratio || 0)) * length;
  for (const card of cards) {
    if (position < card.length + 1) return card;
    position -= card.length + 1;
  }
  return cards.at(-1) ?? '';
}

/**
 * Suit la lecture et appelle `show` à chaque changement de carton (toutes les 4 s sans durée connue).
 * Renvoie une fonction qui arrête le suivi.
 * @param {string} text
 * @param {HTMLAudioElement | null} audio
 * @param {(card: string) => void} show
 */
export function followCaptions(text, audio, show) {
  const cards = splitCaptions(text);
  let fallback = Math.floor((audio?.currentTime ?? 0) / 4);
  let visible = '';
  const hasDuration = () => audio && Number.isFinite(audio.duration) && audio.duration > 0;
  const update = () => {
    const card =
      audio && hasDuration()
        ? captionAt(cards, (audio.currentTime + CAPTION_LEAD_SECONDS) / audio.duration)
        : (cards[Math.min(fallback, cards.length - 1)] ?? '');
    if (card === visible) return;
    visible = card;
    show(card);
  };
  audio?.addEventListener('timeupdate', update);
  audio?.addEventListener('durationchange', update);
  const timer = setInterval(() => {
    if (!hasDuration()) {
      fallback += 1;
      update();
    }
  }, 4000);
  update();
  return () => {
    clearInterval(timer);
    audio?.removeEventListener('timeupdate', update);
    audio?.removeEventListener('durationchange', update);
  };
}

/** Affiche un carton avec un court fondu. @param {HTMLElement} element @param {string} text */
export function showCaption(element, text) {
  if (element.textContent === text) return;
  element.textContent = text;
  if (!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    element.animate?.([{ opacity: 0 }, { opacity: 1 }], 200);
  }
}

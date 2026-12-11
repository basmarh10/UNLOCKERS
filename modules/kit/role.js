// @ts-check
/**
 * Carte de rôle commune aux téléphones des énigmes d'Alan.
 *
 * Retour des tests du 08/12 : des joueurs ne savaient pas quoi faire. Chaque téléphone
 * commence donc par la même carte : qui je suis, ce que je dois faire, à qui parler.
 *
 *   roleCard({
 *     role: 'Maître d’atelier',
 *     goal: 'Tu es le seul à voir la vraie couleur. Fais verser les bons pots, puis applique.',
 *     steps: ['Demande la recette au carnet', 'Annonce les pots à verser'],
 *     talk: 'Le carnet a la recette, le lexique la traduit.',
 *   })
 *
 * Retour du 10/12 : il faut que les joueurs réfléchissent avant d'avoir la réponse. Les étapes
 * sont donc repliées (bouton « Comment faire ? »), et la ligne bleue « à qui parler » n'apparaît
 * qu'après TALK_DELAY_MS sur ce rôle.
 *
 * Le style est injecté une seule fois (pas d'import CSS : le module reste importable en Node).
 */
import { h } from './dom.js';

const STYLE_ID = 'kit-role-style';
const CSS = `
.role-card{margin:0 0 12px;padding:10px 12px;border:1px solid var(--brass,#c9a24a);border-radius:10px;
  background:linear-gradient(180deg,color-mix(in srgb,var(--brass) 16%,transparent),color-mix(in srgb,var(--brass) 5%,transparent));color:var(--fg,#e4ddcc)}
.role-card summary{list-style:none;cursor:pointer;display:flex;align-items:baseline;gap:8px}
.role-card summary::-webkit-details-marker{display:none}
.role-card .role-label{font-size:.72rem;letter-spacing:.12em;text-transform:uppercase;color:var(--muted,#8f9c94)}
.role-card .role-name{font-family:var(--f-display,Georgia,serif);font-size:1.15rem;color:var(--brass,#c9a24a)}
.role-card .role-toggle{margin-left:auto;font-size:.8rem;color:var(--muted,#8f9c94)}
.role-card .role-goal{margin:6px 0 0;font-weight:600;line-height:1.35}
.role-card ol{margin:6px 0 0;padding-left:1.25em;line-height:1.4}
.role-card .role-talk{margin:6px 0 0;font-size:.92rem;color:var(--jade,#6fae97)}
.role-card .role-talk[data-locked]{color:var(--muted,#8f9c94);font-style:italic}
.role-card .role-more{display:inline-block;margin:8px 0 0;min-height:36px;line-height:26px;padding:4px 12px;border-radius:8px;border:1px solid var(--brass,#c9a24a);
  background:transparent;color:var(--brass,#c9a24a);font:inherit;font-size:.85rem;cursor:pointer}
.role-card .role-warn{margin:6px 0 0;font-size:.92rem;color:#f0b25a}
`;

function injectStyle() {
  const document = globalThis.document;
  if (!document || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.append(style);
}

/** Cartes repliées par le joueur, par rôle (gardé tant que la page est ouverte). */
const folded = new Set();
/** Rôles dont le joueur a ouvert les étapes. */
const stepsOpen = new Set();
/** Première apparition de chaque rôle, pour débloquer l'indice « à qui parler ». */
const shownAt = new Map();

/** Temps de réflexion avant l'indice « à qui parler » (45 s). */
export const TALK_DELAY_MS = 45_000;

/**
 * @param {{ role: string, goal: string, steps?: string[], talk?: string, warn?: string }} card
 * @returns {HTMLElement}
 */
export function roleCard({ role, goal, steps = [], talk, warn }) {
  injectStyle();
  if (!shownAt.has(role)) shownAt.set(role, Date.now());
  const waitMs = TALK_DELAY_MS - (Date.now() - shownAt.get(role));

  // Étapes repliées : le joueur les ouvre s'il en a besoin.
  const list =
    steps.length > 0
      ? h(
          'ol',
          { hidden: !stepsOpen.has(role) },
          steps.map((step) => h('li', {}, step)),
        )
      : null;
  const toggleSteps = () => {
    if (stepsOpen.has(role)) stepsOpen.delete(role);
    else stepsOpen.add(role);
    list.hidden = !stepsOpen.has(role);
    more.textContent = list.hidden ? 'Comment faire ?' : 'Masquer les étapes';
  };
  // Un span et pas un bouton : les boutons du téléphone restent ceux de l'énigme.
  const more =
    list &&
    h(
      'span',
      {
        class: 'role-more',
        role: 'button',
        tabindex: '0',
        onclick: toggleSteps,
        onkeydown: (/** @type {KeyboardEvent} */ e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleSteps();
          }
        },
      },
      stepsOpen.has(role) ? 'Masquer les étapes' : 'Comment faire ?',
    );

  // « À qui parler » : caché tant que l'équipe n'a pas cherché un peu.
  const talkLine =
    talk &&
    h(
      'p',
      { class: 'role-talk', 'data-locked': waitMs > 0 },
      waitMs > 0
        ? '🗣 Indice « à qui parler » dans un instant. Cherchez d’abord ensemble.'
        : `🗣 ${talk}`,
    );
  if (talkLine && waitMs > 0) {
    setTimeout(() => {
      talkLine.removeAttribute('data-locked');
      talkLine.textContent = `🗣 ${talk}`;
    }, waitMs);
  }

  const details = /** @type {HTMLDetailsElement} */ (
    h(
      'details',
      { class: 'role-card', open: !folded.has(role) },
      h(
        'summary',
        {},
        h('span', { class: 'role-label' }, 'Ton rôle'),
        h('span', { class: 'role-name' }, role),
        h('span', { class: 'role-toggle', 'aria-hidden': 'true' }, 'consignes'),
      ),
      h('p', { class: 'role-goal' }, goal),
      more,
      list,
      talkLine,
      warn && h('p', { class: 'role-warn' }, `⚠ ${warn}`),
    )
  );
  details.addEventListener('toggle', () => {
    if (details.open) folded.delete(role);
    else folded.add(role);
  });
  return details;
}

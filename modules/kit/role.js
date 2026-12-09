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
 * Le style est injecté une seule fois (pas d'import CSS : le module reste importable en Node).
 */
import { h } from './dom.js';

const STYLE_ID = 'kit-role-style';
const CSS = `
.role-card{margin:0 0 12px;padding:10px 12px;border:1px solid var(--brass,#c9a24a);border-radius:10px;
  background:linear-gradient(180deg,rgba(201,162,74,.16),rgba(201,162,74,.05));color:var(--fg,#e4ddcc)}
.role-card summary{list-style:none;cursor:pointer;display:flex;align-items:baseline;gap:8px}
.role-card summary::-webkit-details-marker{display:none}
.role-card .role-label{font-size:.72rem;letter-spacing:.12em;text-transform:uppercase;color:var(--muted,#8f9c94)}
.role-card .role-name{font-family:var(--f-display,Georgia,serif);font-size:1.15rem;color:var(--brass,#c9a24a)}
.role-card .role-toggle{margin-left:auto;font-size:.8rem;color:var(--muted,#8f9c94)}
.role-card .role-goal{margin:6px 0 0;font-weight:600;line-height:1.35}
.role-card ol{margin:6px 0 0;padding-left:1.25em;line-height:1.4}
.role-card .role-talk{margin:6px 0 0;font-size:.92rem;color:var(--jade,#6fae97)}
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

/**
 * @param {{ role: string, goal: string, steps?: string[], talk?: string, warn?: string }} card
 * @returns {HTMLElement}
 */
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
        h('span', { class: 'role-toggle', 'aria-hidden': 'true' }, 'consignes'),
      ),
      h('p', { class: 'role-goal' }, goal),
      steps.length > 0 &&
        h(
          'ol',
          {},
          steps.map((step) => h('li', {}, step)),
        ),
      talk && h('p', { class: 'role-talk' }, `🗣 ${talk}`),
      warn && h('p', { class: 'role-warn' }, `⚠ ${warn}`),
    )
  );
  details.addEventListener('toggle', () => {
    if (details.open) folded.delete(role);
    else folded.add(role);
  });
  return details;
}

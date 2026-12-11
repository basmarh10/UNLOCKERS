// @ts-check
/**
 * Écran d'appel avec Kleïs (Alan, 09/12).
 *
 * Retour des tests : on ne comprenait pas qu'on est « au téléphone » avec Kleïs. Au début de
 * la mission et à chaque époque, l'écran commun et les téléphones montrent donc un appel vidéo
 * chiffré : Kleïs au milieu (casque micro), les agents autour (portraits dans l'ombre, pseudo en bas),
 * sur un fond flouté de l'époque. Le Directeur peut aussi « forcer la ligne » (panneau inconnu).
 *
 *   const call = callScreen({ epoch: 'shanghai-1941', agents: [{ slot: 'P1', name: 'Alan' }] });
 *   document.body.append(call.el);
 *   call.speak('relais');   // anime le panneau qui parle ('relais', 'directeur' ou null)
 *   call.close();
 *
 * Les portraits se trouvent dans modules/kit/call-art. Les pseudos passent par textContent.
 */

const STYLE_ID = 'kit-call-style';

const BACKGROUNDS = Object.freeze({
  'shanghai-1941': new URL('./transitions/shanghai-1941.webp', import.meta.url).href,
  'florence-1503': new URL('./transitions/florence-1503.webp', import.meta.url).href,
  'neo-paris-2087': new URL('./transitions/neo-paris-2087.webp', import.meta.url).href,
});

const PLACES = Object.freeze({
  'shanghai-1941': 'Shanghai · avril 1941',
  'florence-1503': 'Florence · 1503',
  'neo-paris-2087': 'Néo-Paris · 2087',
});

const CSS = `
.call{position:relative;display:flex;flex-direction:column;gap:12px;padding:14px;border-radius:14px;
  --call-accent:var(--brass,#c9a24a);--call-jade:var(--jade,#6fae97);
  background:color-mix(in srgb,var(--ink,#0f1716) 72%,transparent);color:#efe6d0;font-family:var(--f-body,system-ui,sans-serif);overflow:hidden;
  border:1px solid color-mix(in srgb,var(--call-accent) 45%,transparent);box-shadow:0 20px 60px rgba(0,0,0,.6)}
.call-bg{position:absolute;inset:-20px;background:var(--ink,#0f1716) center/cover no-repeat;filter:blur(2px) brightness(.6) saturate(.9)}
.call > *:not(.call-bg){position:relative}
.call-bar{display:flex;align-items:center;gap:10px;font-size:.78rem;letter-spacing:.14em;text-transform:uppercase;color:var(--call-accent)}
.call-bar .call-rec{width:9px;height:9px;border-radius:50%;background:#e0504a;box-shadow:0 0 8px #e0504a;animation:call-blink 1.2s infinite}
.call-bar .call-place{margin-left:auto;color:#d9cfb6}
.call-bar .call-clock{font-variant-numeric:tabular-nums;color:#d9cfb6}
.call-grid{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;grid-template-rows:minmax(0,1fr);gap:10px;min-height:0;flex:1 1 auto}
.call-tile{position:relative;display:flex;flex-direction:column;justify-content:flex-end;border-radius:10px;overflow:hidden;
  background:linear-gradient(180deg,var(--panel,#17221f),var(--ink,#0f1716));border:1px solid rgba(239,230,208,.12);min-height:0}
.call-portrait{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 25%}
.call-tile .call-name{position:relative;display:flex;align-items:center;gap:6px;margin:6px;padding:4px 8px;border-radius:6px;
  background:rgba(0,0,0,.62);font-size:.82rem;align-self:flex-start;max-width:calc(100% - 12px)}
.call-tile .call-name b{color:var(--call-accent);font-weight:700}
.call-tile .call-name span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.call-tile.is-self{border-color:color-mix(in srgb,var(--call-jade) 80%,transparent)}
.call-tile.is-self .call-name::after{content:'Toi';margin-left:4px;padding:0 5px;border-radius:4px;background:var(--call-jade);color:#08100d;font-size:.7rem;font-weight:700}
.call-tile.is-relay{border-color:color-mix(in srgb,var(--call-accent) 70%,transparent);flex:1.25}
.call-tile.is-speaking{box-shadow:0 0 0 2px var(--call-accent),0 0 26px color-mix(in srgb,var(--call-accent) 55%,transparent)}
.call-tile.is-director{border-color:rgba(224,80,74,.6)}
.call-tile.is-director .call-portrait{animation:call-glitch 2.4s steps(1) infinite}
.call-tile.is-director.is-speaking{box-shadow:0 0 0 2px #e0504a,0 0 30px rgba(224,80,74,.6)}
.call-wave{position:absolute;top:10px;right:10px;display:flex;gap:3px;align-items:flex-end;height:18px;opacity:0;transition:opacity .2s}
.call-tile.is-speaking .call-wave{opacity:1}
.call-wave i{width:3px;height:30%;background:currentColor;border-radius:2px;animation:call-wave .9s ease-in-out infinite}
.call-wave i:nth-child(2){animation-delay:.15s}.call-wave i:nth-child(3){animation-delay:.3s}.call-wave i:nth-child(4){animation-delay:.45s}
.call-tile.is-relay .call-wave{color:var(--call-accent)}.call-tile.is-director .call-wave{color:#e0504a}
.call-foot{flex:none;font-size:.75rem;color:#9faea6;letter-spacing:.06em}
.call.is-compact{padding:10px;gap:8px}
.call.is-compact .call-grid{grid-auto-flow:row;grid-template-columns:1fr 1fr;grid-template-rows:none}
.call.is-compact .call-tile.is-relay,.call.is-compact .call-tile.is-director{grid-column:1 / -1;min-height:150px}
.call.is-compact .call-tile{min-height:84px}
.call.is-compact .call-bar{font-size:.66rem;letter-spacing:.08em;flex-wrap:wrap;gap:4px 8px}
.call.is-compact .call-bar .call-place{margin-left:0;width:100%}
.call.is-compact .call-foot{display:none}
@keyframes call-blink{50%{opacity:.25}}
@keyframes call-wave{0%,100%{height:25%}50%{height:100%}}
@keyframes call-glitch{0%{transform:none}92%{transform:translateX(3px);filter:hue-rotate(40deg)}94%{transform:translateX(-4px)}96%{transform:none}}
@media (prefers-reduced-motion:reduce){.call *{animation:none!important}}
`;

function injectStyle() {
  const document = globalThis.document;
  if (!document || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.append(style);
}

/** Portraits générés par Codex (ImageGen), 480 px de large, dans modules/kit/call-art. */
const PORTRAITS = Object.freeze({
  relais: new URL('./call-art/relais.webp', import.meta.url).href,
  earpiece: new URL('./call-art/agent-1.webp', import.meta.url).href,
  hat: new URL('./call-art/agent-2.webp', import.meta.url).href,
  bun: new URL('./call-art/agent-3.webp', import.meta.url).href,
  collar: new URL('./call-art/agent-4.webp', import.meta.url).href,
  directeur: new URL('./call-art/directeur.webp', import.meta.url).href,
});

const AGENT_LOOKS = ['earpiece', 'hat', 'bun', 'collar'];

/** @param {keyof typeof PORTRAITS} look */
function portrait(look) {
  const img = globalThis.document.createElement('img');
  img.className = 'call-portrait';
  img.src = PORTRAITS[look];
  img.alt = '';
  img.decoding = 'async';
  return img;
}

/**
 * @param {{ cls: string, look: keyof typeof PORTRAITS, tag: string, name: string }} tile
 */
function tileEl({ cls, look, tag, name }) {
  const document = globalThis.document;
  const tile = document.createElement('div');
  tile.className = `call-tile ${cls}`;
  tile.innerHTML = '<div class="call-wave" aria-hidden="true"><i></i><i></i><i></i><i></i></div>';
  tile.prepend(portrait(look));
  const label = document.createElement('div');
  label.className = 'call-name';
  const b = document.createElement('b');
  b.textContent = tag;
  const span = document.createElement('span');
  span.textContent = name;
  label.append(b, span);
  tile.append(label);
  return tile;
}

/**
 * Crée l'écran d'appel.
 * @param {{
 *   epoch?: string | null,
 *   accent?: string,
 *   agents: Array<{ slot: string, name?: string }>,
 *   self?: string | null,
 *   compact?: boolean,
 *   director?: boolean,
 *   title?: string,
 * }} options
 */
export function callScreen({
  epoch = null,
  accent,
  agents,
  self = null,
  compact = false,
  director = false,
  title,
}) {
  injectStyle();
  const document = globalThis.document;
  const el = document.createElement('section');
  el.className = `call${compact ? ' is-compact' : ''}`;
  if (accent) el.style.setProperty('--call-accent', accent);
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Appel en cours avec Kleïs');

  const bg = document.createElement('div');
  bg.className = 'call-bg';
  const image = epoch ? BACKGROUNDS[/** @type {keyof typeof BACKGROUNDS} */ (epoch)] : null;
  if (image) bg.style.backgroundImage = `url("${image}")`;

  const bar = document.createElement('div');
  bar.className = 'call-bar';
  const rec = document.createElement('i');
  rec.className = 'call-rec';
  const label = document.createElement('span');
  label.textContent = title ?? 'Appel chiffré · hors protocole';
  const clock = document.createElement('span');
  clock.className = 'call-clock';
  clock.textContent = '00:00';
  const place = document.createElement('span');
  place.className = 'call-place';
  place.textContent = epoch
    ? (PLACES[/** @type {keyof typeof PLACES} */ (epoch)] ?? epoch)
    : 'Agence des Lignes · 2091';
  bar.append(rec, label, clock, place);

  const grid = document.createElement('div');
  grid.className = 'call-grid';
  const tiles = agents.map((agent, i) =>
    tileEl({
      cls: agent.slot === self ? 'is-self' : '',
      look: /** @type {keyof typeof PORTRAITS} */ (AGENT_LOOKS[i % AGENT_LOOKS.length]),
      tag: agent.slot,
      name: agent.name || `Agent ${agent.slot}`,
    }),
  );
  const relay = tileEl({
    cls: 'is-relay',
    look: 'relais',
    tag: 'Kleïs',
    name: 'Bureau des analyses',
  });
  const boss = director
    ? tileEl({ cls: 'is-director', look: 'directeur', tag: '???', name: 'Signal inconnu' })
    : null;
  // Kleïs au milieu (et le Directeur à côté s'il force la ligne), les agents autour.
  const middle = Math.ceil(tiles.length / 2);
  const center = boss ? [relay, boss] : [relay];
  if (compact) grid.append(...center, ...tiles);
  else grid.append(...tiles.slice(0, middle), ...center, ...tiles.slice(middle));

  const foot = document.createElement('div');
  foot.className = 'call-foot';
  foot.textContent = 'Liaison temporelle stable · chiffrement actif';

  el.append(bg, bar, grid, foot);

  const started = Date.now();
  const timer = globalThis.setInterval(() => {
    const s = Math.floor((Date.now() - started) / 1000);
    clock.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }, 1000);

  return {
    el,
    /** @param {'relais' | 'directeur' | null} who */
    speak(who) {
      relay.classList.toggle('is-speaking', who === 'relais');
      boss?.classList.toggle('is-speaking', who === 'directeur');
    },
    close() {
      globalThis.clearInterval(timer);
      el.remove();
    },
  };
}

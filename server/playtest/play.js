// @ts-check
/**
 * Téléphone du client de test (maquettes : Rejoindre, Ton personnage, module, Changer de module, Fin).
 * Le serveur fait autorité : la page affiche sa vue et envoie des actions.
 */
import {
  AGENTS,
  END_TEXT,
  EVENTS,
  MODULE_NAMES,
  clock,
  connect,
  esc,
  toast,
} from '/playtest/common.js';

const app = /** @type {HTMLElement} */ (document.getElementById('app'));
const socket = connect();
const params = new URLSearchParams(location.search);
const storeKey = (code) => `unlockers:${code}`;

/** @type {{ code: string, nickname: string, slot: string | null, playerId: string | null, lobby: any, pv: any, timeLeft: number, errors: number, over: any, sheet: boolean, paused: any, room: any }} */
const s = {
  code: (params.get('code') ?? '').toUpperCase().slice(0, 4),
  nickname: '',
  slot: null,
  playerId: null,
  lobby: null,
  pv: null,
  timeLeft: 300,
  errors: 0,
  over: null,
  sheet: false,
  paused: null,
  room: null,
};

// Reconnexion automatique : playerId gardé par onglet (survit à la veille et au rechargement)
function loadSaved() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storeKey(s.code)) ?? 'null');
    if (saved?.playerId) Object.assign(s, { playerId: saved.playerId, nickname: saved.nickname });
  } catch {
    /* stockage indisponible : on rejoindra comme nouveau joueur */
  }
}
function save() {
  try {
    sessionStorage.setItem(
      storeKey(s.code),
      JSON.stringify({ playerId: s.playerId, nickname: s.nickname }),
    );
  } catch {
    /* ignoré */
  }
}
function forget() {
  try {
    sessionStorage.removeItem(storeKey(s.code));
  } catch {
    /* ignoré */
  }
  s.playerId = null;
  s.slot = null;
}

const avatar = (slot, size) =>
  `<span class="avatar" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px;background:${AGENTS[slot].color}">${AGENTS[slot].name[0]}</span>`;
const vibrate = (pattern) => {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* pas de vibration */
  }
};

// ─── Vues ─────────────────────────────────────────────────────────────────

function viewJoin() {
  const info = s.room;
  const status = !info
    ? ''
    : info.error
      ? `<span style="font-size:15px;color:var(--alarm)">✕ ${esc(info.error)}</span>`
      : `<span style="font-size:15px;color:var(--p4)">✓ Salle trouvée · ${info.playerCount} agent${info.playerCount > 1 ? 's' : ''} sur ${info.maxPlayers}</span>`;
  return `<form class="screen" id="join">
    <div style="display:flex;flex-direction:column;gap:10px">
      <span class="h logo" style="font-size:40px;line-height:1">UN<span>LOCK</span>ERS</span>
      <p class="soft" style="margin:0;font-size:17px;line-height:1.45">Rejoins l’équipe affichée sur le grand écran.</p></div>
    <div style="display:flex;flex-direction:column;gap:10px">
      <label class="h" for="c0">Code de la salle</label>
      <div class="code-inputs">${[0, 1, 2, 3].map((i) => `<input id="c${i}" class="h" aria-label="Caractère ${i + 1}" maxlength="1" autocomplete="off" autocapitalize="characters" value="${esc(s.code[i] ?? '')}">`).join('')}</div>
      <div id="room-status">${status}</div></div>
    <div style="display:flex;flex-direction:column;gap:10px">
      <label class="h" for="nick">Ton pseudo</label>
      <input id="nick" class="field" placeholder="16 caractères max" maxlength="16" autocomplete="nickname" value="${esc(s.nickname)}"></div>
    <button class="btn h cut" style="margin-top:auto;height:60px" type="submit">Rejoindre ▸</button>
    <p class="muted" style="margin:0;font-size:14px;text-align:center">Arrivé par le QR code ? Le code est déjà rempli.</p>
  </form>`;
}

function viewLobby() {
  const a = AGENTS[s.slot];
  const players = s.lobby?.players ?? [];
  return `<div class="screen" style="gap:22px">
    <span class="h muted" style="font-size:15px;text-align:center">Salle ${esc(s.code)} · ton rôle</span>
    <div class="role-card cut" style="border-top-color:${a.color}">
      <span class="badge h" style="background:${a.color}">${s.slot}</span>${avatar(s.slot, 150)}
      <span class="h" style="font-size:38px;line-height:1;color:${a.color}">${a.name}</span>
      <span class="h soft" style="font-size:17px">${a.role}</span>
      <p class="soft" style="margin:4px 0 0;font-size:16px;line-height:1.45">${a.pitch}</p></div>
    <div style="display:flex;flex-direction:column;gap:10px"><span class="h muted" style="font-size:15px">Ton équipe</span>
      ${['P1', 'P2', 'P3', 'P4']
        .filter((x) => x !== s.slot)
        .map((slot) => {
          const p = players.find((q) => q.slot === slot);
          return `<div style="display:flex;align-items:center;gap:10px;font-size:16px;${p ? '' : 'color:var(--muted)'}"><span style="width:4px;height:20px;background:${p ? AGENTS[slot].color : 'var(--line)'}"></span>${slot} · ${AGENTS[slot].name} · ${p ? esc(p.nickname) : 'en attente…'}</div>`;
        })
        .join('')}</div>
    <div class="note" style="margin-top:auto"><span class="h" style="font-size:16px;color:var(--p2)">En attente du lancement</span>
      <span class="soft" style="font-size:14px;line-height:1.4">Garde ton téléphone allumé : l’opération démarre sur le grand écran.</span></div>
  </div>`;
}

function viewTelegram(v) {
  const parts = [];
  if (v.codebook)
    parts.push(`<div class="piece cut-s"><span class="h piece-title accent">Code télégraphique</span>
    <div class="codebook">${v.codebook.map((e) => `<div><span class="num h">${esc(e.code)}</span><span class="ch glyph">${esc(e.char)}</span><span class="muted" style="font-size:12px">${esc(e.meaning)}</span></div>`).join('')}</div>
    <span class="muted" style="font-size:14px">Quel numéro ? Demande le calcul aux autres.</span></div>`);
  if (v.key)
    parts.push(`<div class="piece cut-s"><span class="h piece-title" style="color:var(--p2)">Clé du jour</span>
    <div class="key-digits">${[...v.key].map((d) => `<span class="h">${esc(d)}</span>`).join('')}</div></div>`);
  if (v.method)
    parts.push(`<div class="piece cut-s"><span class="h piece-title" style="color:var(--p3)">Méthode de déchiffrement</span>
    <p style="margin:0;font-size:16px;line-height:1.5">${esc(v.method)}</p>
    <span class="muted" style="font-size:14px">Les groupes chiffrés sont sur le grand écran.</span></div>`);
  if (v.controls) {
    const c = v.controls;
    parts.push(`<div class="piece cut-s" style="background:var(--deep)"><span class="h piece-title" style="color:var(--p4)">Manipulateur</span>
      <div class="composed">${[0, 1, 2, 3].map((i) => (c.composed[i] ? `<span class="glyph">${esc(c.composed[i])}</span>` : '<span class="empty h">–</span>')).join('')}</div>
      <div class="choices">${c.choices.map((x) => `<button class="choice" data-act="press" data-char="${esc(x.char)}" ${c.composed.length >= 4 ? 'disabled' : ''}><span class="ch glyph">${esc(x.char)}</span><span class="meaning">${esc(x.meaning)}</span></button>`).join('')}</div>
      <div class="row2"><button class="h" data-act="erase" style="background:transparent;color:var(--text);border:1px solid var(--line)">Effacer</button>
        <button class="h" data-act="clear" style="background:transparent;color:var(--text);border:1px solid var(--line)">Vider</button>
        <button class="h" data-act="send" style="background:var(--p4);color:var(--night);border:0" ${c.composed.length === 4 ? '' : 'disabled'}>Envoyer ▸</button></div></div>`);
  }
  return parts.join('') || '<p class="muted">Rien pour toi sur ce module : écoute les autres.</p>';
}

function viewVault(v) {
  if (!v.dial) return '<p class="muted">Ton anneau a été retiré.</p>';
  const a = AGENTS[s.slot];
  const t = v.target ? AGENTS[v.target.slot] : null;
  const ready = v.dial.aligned;
  return `<div class="dial-row">
      <button class="arr" data-act="turn" data-dir="-1" aria-label="Tourner à gauche" ${v.dial.holding ? 'disabled' : ''}>↺</button>
      <div class="dial" style="border-color:${a.color};color:${a.color}" aria-label="Symbole courant ${esc(v.dial.symbol)}">${esc(v.dial.symbol)}</div>
      <button class="arr" data-act="turn" data-dir="1" aria-label="Tourner à droite" ${v.dial.holding ? 'disabled' : ''}>↻</button></div>
    <span style="text-align:center;font-size:15px;color:${ready ? 'var(--p4)' : 'var(--muted)'}">${ready ? '✓ Ta molette est alignée' : 'Pas encore aligné : un coéquipier connaît ta cible'}</span>
    ${
      t
        ? `<div class="target cut-s" style="border-left-color:${t.color}"><span class="sym" style="color:${t.color}">${esc(v.target.symbol)}</span>
      <span style="font-size:15px;line-height:1.4">Cible de <b style="color:${t.color}">${t.name}</b>. Dis-le-lui !</span></div>`
        : ''
    }
    <div style="margin-top:auto;display:flex;flex-direction:column;gap:8px;align-items:center">
      <div class="bar-track" style="width:100%"><div class="bar-fill" style="width:${Math.round((v.holdSeconds / v.holdRequired) * 100)}%"></div></div>
      <span class="muted" style="font-size:13px">${v.team.holding} / ${v.team.total} maintiennent</span>
      <button class="hold h ${v.dial.holding ? 'active' : ''}" id="hold" ${ready ? '' : 'disabled'} style="background:${a.color};color:var(--night);box-shadow:0 0 0 4px ${a.hex}4d">${v.dial.holding ? 'Maintiens…' : 'Maintenir appuyé'}</button>
      <span class="muted" style="font-size:12px">${ready ? `Tous ensemble pendant ${v.holdRequired} secondes. Relâcher trop tôt = une alarme.` : 'Aligne d’abord ta molette'}</span></div>`;
}

function viewGame() {
  const pv = s.pv;
  const a = AGENTS[s.slot];
  const idx = pv.modules.findIndex((m) => m.id === pv.focusedModuleId);
  const name = MODULE_NAMES[pv.focusedModuleId] ?? pv.focusedModuleId ?? '—';
  const body = !pv.view
    ? '<p class="muted">En attente…</p>'
    : pv.focusedModuleId === 'telegram'
      ? viewTelegram(pv.view)
      : pv.focusedModuleId === 'vault'
        ? viewVault(pv.view)
        : `<pre style="white-space:pre-wrap">${esc(JSON.stringify(pv.view, null, 2))}</pre>`;
  return `<header class="phead">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span class="h" style="font-size:34px;line-height:1">${clock(s.timeLeft)}</span>
        <div class="mini-alarm" aria-label="Alarme, ${s.errors} erreur(s) sur 3">${[0, 1, 2].map((i) => `<span class="${i < s.errors ? 'on' : ''}"></span>`).join('')}</div></div>
      <button class="switch h" id="open-sheet">${String(idx + 1).padStart(2, '0')} · ${esc(name)} <span style="font-size:15px">Changer ▾</span></button>
    </header>
    <div class="band" style="background:${a.color}"><span class="h" style="font-size:17px">${s.slot} · ${a.name}</span><span style="font-size:14px;font-weight:600">${esc(s.nickname)}</span></div>
    <main class="pmain">${body}</main>
    ${s.sheet ? viewSheet() : ''}
    ${
      s.paused
        ? `<div class="overlay"><div class="note" style="max-width:340px"><span class="h" style="font-size:18px;color:var(--p2)">Opération en pause</span>
      <span class="soft" style="font-size:15px;line-height:1.4">${s.paused.slot} · ${AGENTS[s.paused.slot].name} a perdu le signal. On l’attend ${clock(Math.max(0, (s.paused.resumeDeadline - Date.now()) / 1000))}.</span></div></div>`
        : ''
    }`;
}

function viewSheet() {
  const pv = s.pv;
  const regular = pv.modules.filter((m) => m.id !== 'vault');
  const done = regular.filter((m) => m.status === 'solved').length;
  return `<div class="sheet-bg" id="sheet-bg"><div class="sheet" role="dialog" aria-label="Changer de module">
    <div style="display:flex;justify-content:space-between;align-items:center"><span class="h" style="font-size:24px">Changer de module</span>
      <button class="close" id="close-sheet" aria-label="Fermer">×</button></div>
    <p class="soft" style="margin:0 0 6px;font-size:15px;line-height:1.4">Toute l’équipe bascule avec toi. Prévenez-vous avant.</p>
    ${pv.modules
      .map((m, i) => {
        const cur = m.id === pv.focusedModuleId;
        const cls = m.status === 'solved' ? 'done' : cur ? 'cur' : '';
        const right =
          m.status === 'solved'
            ? '<span style="font-size:14px;color:var(--p4)">✓ Neutralisé</span>'
            : cur
              ? '<span style="font-size:14px;font-weight:600">En cours</span>'
              : m.status === 'locked'
                ? `<span style="font-size:14px">Verrouillé · ${done}/${regular.length}</span>`
                : '<span style="font-size:14px;color:var(--p2)">Y aller ▸</span>';
        return `<button class="mrow cut-s ${cls}" data-focus="${esc(m.id)}" ${m.status !== 'active' || cur ? 'disabled' : ''}>
        <span class="h" style="font-size:20px">${String(i + 1).padStart(2, '0')}</span><span class="h" style="font-size:19px;flex:1">${esc(MODULE_NAMES[m.id] ?? m.id)}</span>${right}</button>`;
      })
      .join('')}
  </div></div>`;
}

function viewEnd() {
  const o = s.over;
  const a = AGENTS[s.slot];
  const won = o.result === 'won';
  return `<div class="screen" style="align-items:center;text-align:center;gap:20px;${won ? '' : 'background:#170814'}">
    <span class="h" style="font-size:16px;color:${won ? 'var(--p4)' : 'var(--alarm)'}">${won ? 'Opération réussie' : 'Opération ratée'}</span>
    <h1 class="h" style="margin:0;font-size:56px;line-height:0.92;color:${won ? 'var(--p2)' : 'var(--alarm)'}">${won ? 'Coffre<br>ouvert !' : 'Alarme<br>déclenchée'}</h1>
    <div class="cut" style="background:var(--panel);border-top:4px solid ${a.color};padding:16px 24px">${avatar(s.slot, 140)}</div>
    <p style="margin:0;font-size:18px;line-height:1.45">${won ? `Bien joué, <span style="color:${a.color};font-weight:600">${a.name}</span>.` : esc(END_TEXT[o.reason] ?? '')}</p>
    <div style="width:100%;display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <div class="cut-s" style="padding:12px 14px;background:var(--panel);text-align:left;display:flex;flex-direction:column"><span class="h muted" style="font-size:13px">Temps équipe</span><span class="h" style="font-size:30px">${clock(o.time)}</span></div>
      <div class="cut-s" style="padding:12px 14px;background:var(--panel);text-align:left;display:flex;flex-direction:column"><span class="h muted" style="font-size:13px">Erreurs</span><span class="h" style="font-size:30px">${o.errors} / 3</span></div></div>
    <div class="note" style="margin-top:auto;width:100%;text-align:left"><span class="h" style="font-size:16px;color:var(--p2)">Rejouer ?</span>
      <span class="soft" style="font-size:14px;line-height:1.4">Le bouton est sur le grand écran. Tu gardes ta place et ton agent.</span></div>
  </div>`;
}

// ─── Rendu ────────────────────────────────────────────────────────────────

function render() {
  // Ne pas reconstruire le formulaire pendant la saisie (le focus serait perdu)
  if (!s.slot && document.getElementById('join') && document.activeElement?.closest('#join')) {
    const st = document.getElementById('room-status');
    if (st) st.innerHTML = viewJoin().match(/<div id="room-status">([\s\S]*?)<\/div>/)?.[1] ?? '';
    return;
  }
  let html;
  if (!s.slot) html = viewJoin();
  else if (s.over && s.pv?.status !== 'playing') html = viewEnd();
  else if (s.pv?.status === 'playing') html = viewGame();
  else html = viewLobby();
  app.innerHTML = html;
}

async function checkRoom() {
  if (s.code.length !== 4) {
    s.room = null;
    return render();
  }
  const res = await fetch(`/api/games/${encodeURIComponent(s.code)}`).catch(() => null);
  if (!res) s.room = { error: 'Serveur injoignable' };
  else if (res.status === 404) s.room = { error: 'Aucune partie avec ce code' };
  else s.room = await res.json();
  render();
}

function join() {
  socket.emit(EVENTS.PLAYER_JOIN, {
    code: s.code,
    nickname: s.nickname || 'Agent',
    ...(s.playerId ? { playerId: s.playerId } : {}),
  });
}

const act = (action) =>
  socket.emit(EVENTS.MODULE_ACTION, { moduleId: s.pv.focusedModuleId, action });

// ─── Événements de la page ────────────────────────────────────────────────

app.addEventListener('input', (e) => {
  const el = /** @type {HTMLInputElement} */ (e.target);
  if (/^c\d$/.test(el.id)) {
    el.value = el.value.toUpperCase().slice(-1);
    const i = Number(el.id[1]);
    if (el.value && i < 3) document.getElementById(`c${i + 1}`)?.focus();
    s.code = [0, 1, 2, 3]
      .map((k) => /** @type {HTMLInputElement} */ (document.getElementById(`c${k}`)).value)
      .join('');
    checkRoom();
  }
  if (el.id === 'nick') s.nickname = el.value;
});

app.addEventListener('submit', (e) => {
  e.preventDefault();
  s.nickname = s.nickname.trim();
  if (s.code.length !== 4) return toast('Le code fait 4 caractères.');
  if (!s.nickname) return toast('Choisis un pseudo.');
  loadSavedIfSameNick();
  /** @type {HTMLElement | null} */ (document.activeElement)?.blur();
  join();
});

/** Reprend la place enregistrée seulement si c'est le même pseudo (plusieurs onglets, téléphone prêté). */
function loadSavedIfSameNick() {
  const nick = s.nickname;
  s.playerId = null;
  loadSaved();
  if (s.nickname !== nick) s.playerId = null;
  s.nickname = nick;
}

app.addEventListener('click', (e) => {
  const btn = /** @type {HTMLElement} */ (e.target).closest('button');
  if (!btn || /** @type {HTMLButtonElement} */ (btn).disabled) {
    if (/** @type {HTMLElement} */ (e.target).id === 'sheet-bg') {
      s.sheet = false;
      render();
    }
    return;
  }
  if (btn.id === 'open-sheet') {
    s.sheet = true;
    return render();
  }
  if (btn.id === 'close-sheet') {
    s.sheet = false;
    return render();
  }
  if (btn.dataset.focus) {
    socket.emit(EVENTS.MODULE_FOCUS, { moduleId: btn.dataset.focus });
    s.sheet = false;
    return render();
  }
  const kind = btn.dataset.act;
  if (kind === 'press') act({ type: 'press', char: btn.dataset.char });
  if (kind === 'erase' || kind === 'clear' || kind === 'send') act({ type: kind });
  if (kind === 'turn') act({ type: 'turn', dir: Number(btn.dataset.dir) });
});

// Maintien du coffre : appui = down, relâchement (ou doigt qui glisse dehors) = up
let holding = false;
const release = () => {
  if (!holding) return;
  holding = false;
  // Partie finie (coffre ouvert) ou module changé : plus rien à relâcher côté serveur
  if (s.pv?.status !== 'playing' || s.pv.focusedModuleId !== 'vault') return;
  act({ type: 'hold', down: false });
};
app.addEventListener('pointerdown', (e) => {
  const el = /** @type {HTMLElement} */ (e.target).closest('#hold');
  if (!el || /** @type {HTMLButtonElement} */ (el).disabled) return;
  e.preventDefault();
  holding = true;
  vibrate(30);
  act({ type: 'hold', down: true });
});
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
window.addEventListener('blur', release);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) release();
});
app.addEventListener('contextmenu', (e) => {
  if (/** @type {HTMLElement} */ (e.target).closest('#hold')) e.preventDefault();
});

// ─── Réseau ───────────────────────────────────────────────────────────────

socket.on('connect', () => {
  // Retour après une coupure / une veille : on reprend sa place avec le playerId
  if (s.slot && s.playerId) join();
});
socket.on(EVENTS.PLAYER_JOINED, ({ playerId, slot }) => {
  s.playerId = playerId;
  s.slot = slot;
  save();
  render();
});
socket.on(EVENTS.LOBBY_UPDATE, (lobby) => {
  s.lobby = lobby;
  if (s.slot && s.pv?.status !== 'playing') render();
});
socket.on(EVENTS.PLAYER_VIEW, (pv) => {
  if (pv.status === 'playing' && s.pv?.status !== 'playing') {
    s.over = null;
  }
  s.pv = pv;
  // État complet à chaque vue (utile au retour après une coupure)
  if (typeof pv.timeLeft === 'number') s.timeLeft = pv.timeLeft;
  if (typeof pv.errors === 'number') s.errors = pv.errors;
  if (!pv.paused) s.paused = null;
  render();
});
socket.on(EVENTS.GAME_TICK, ({ timeLeft }) => {
  s.timeLeft = timeLeft;
  const t = app.querySelector('.phead .h');
  if (t) t.textContent = clock(timeLeft);
});
socket.on(EVENTS.MODULE_RESULT, ({ result, slot }) => {
  if (result === 'error') {
    vibrate([120, 60, 120]);
    toast(
      slot === s.slot
        ? 'Erreur ! L’alarme monte.'
        : `Erreur de ${AGENTS[slot]?.name ?? 'l’équipe'} : l’alarme monte.`,
    );
    render();
  }
  if (result === 'solved') {
    vibrate(200);
    toast('Système neutralisé ✓', 'ok');
  }
});
socket.on(EVENTS.GAME_PAUSED, (p) => {
  s.paused = p;
  render();
});
socket.on(EVENTS.GAME_RESUMED, ({ redistributed }) => {
  s.paused = null;
  toast(
    redistributed ? 'Infos redistribuées : regarde ta nouvelle vue.' : 'L’opération reprend.',
    'info',
  );
  render();
});
socket.on(EVENTS.GAME_OVER, (over) => {
  holding = false;
  s.over = over;
  s.errors = over.errors;
  vibrate(over.result === 'won' ? [80, 40, 80, 40, 200] : 600);
  render();
});
socket.on(EVENTS.ERROR, ({ code, message }) => {
  // Ancienne place perdue (60 s dépassées, salle relancée) : on repart du formulaire
  if (code === 'GAME_STARTED' && s.playerId && !s.pv) forget();
  toast(message);
  render();
});

setInterval(() => {
  if (s.paused) render();
}, 1000);

// Arrivée : reconnexion directe si ce téléphone a déjà une place dans cette salle
loadSaved();
if (s.code && s.playerId) join();
checkRoom();

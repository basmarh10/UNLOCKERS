// @ts-check
/**
 * Écran commun du client de test (maquettes : Accueil, Lobby, Partie, Pause, Victoire, Défaite).
 * Reçoit l'état du serveur et l'affiche ; seules actions : créer, lancer, rejouer.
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

/** @type {{ code: string | null, joinUrl: string, lobby: any, game: any, over: any, paused: any[] }} */
const s = { code: null, joinUrl: '', lobby: null, game: null, over: null, paused: [] };
const SLOTS = ['P1', 'P2', 'P3', 'P4'];

const avatar = (slot, size, dim = false) =>
  `<span class="avatar" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px;background:${dim ? 'var(--line)' : AGENTS[slot].color}">${AGENTS[slot].name[0]}</span>`;

// ─── Vues ─────────────────────────────────────────────────────────────────

function viewHome() {
  return `<div class="page">
    <div class="home-left">
      <span class="kicker h">Opération #07 · Banque Nébula</span>
      <h1 class="title h logo">UN<span>LOCK</span>ERS</h1>
      <p class="lead">Un braquage coopératif. Chaque agent a une pièce du plan sur son téléphone. Personne ne s’échappe seul.</p>
      <div class="chips"><span class="chip h">2 à 4 agents</span><span class="chip h">5 minutes</span><span class="chip h">3 erreurs max</span></div>
      <div><button id="create" class="btn h cut">Nouvelle opération</button></div>
      <div class="muted" style="margin-top:auto;display:flex;gap:28px;font-size:16px">
        <span><span class="dot" style="background:var(--alarm)"></span> Sécurité de la banque : armée</span>
        <span><span class="dot" style="background:${socket.connected ? 'var(--p4)' : 'var(--alarm)'}"></span> Serveur : ${socket.connected ? 'en ligne' : 'hors ligne'}</span>
      </div>
    </div>
    <div class="agents">${SLOTS.map(
      (slot) => `
      <div class="agent-card cut" style="border-top-color:${AGENTS[slot].color}">
        ${avatar(slot, 120)}
        <span class="h" style="font-size:24px;color:${AGENTS[slot].color}">${AGENTS[slot].name}</span>
        <span class="muted" style="font-size:14px">${slot} · ${AGENTS[slot].role}</span>
      </div>`,
    ).join('')}
    </div>
  </div>`;
}

function viewLobby() {
  const players = s.lobby?.players ?? [];
  const bySlot = Object.fromEntries(players.map((p) => [p.slot, p]));
  const count = players.filter((p) => p.connected).length;
  return `<div class="page lobby">
    <div class="topline"><span class="h logo" style="font-size:30px">UN<span>LOCK</span>ERS</span>
      <span class="h muted" style="font-size:18px">Opération #07 · Briefing de l’équipe</span></div>
    <div style="display:flex;gap:36px;flex:1;min-height:0">
      <div class="join-box cut">
        <span class="h accent" style="font-size:22px">Rejoins l’équipe</span>
        <div class="qr"><img alt="QR code pour rejoindre la partie" src="/api/games/${esc(s.code)}/qr"></div>
        <span class="soft" style="font-size:16px;word-break:break-all;text-align:center">${esc(s.joinUrl.replace(/^https?:\/\//, '').replace(/\?.*$/, ''))}</span>
        <span class="h muted" style="font-size:15px">ou tape le code</span>
        <div class="code-tiles">${[...(s.code ?? '')].map((c) => `<span class="h">${esc(c)}</span>`).join('')}</div>
      </div>
      <div style="flex:1;display:flex;flex-direction:column;gap:16px;min-width:0">
        <div style="display:flex;justify-content:space-between;align-items:baseline">
          <span class="h" style="font-size:24px">L’équipe</span><span class="h accent" style="font-size:20px">${count} / 4 agents</span></div>
        <div class="team">${SLOTS.map((slot) => {
          const p = bySlot[slot];
          const a = AGENTS[slot];
          if (!p)
            return `<div class="slot-card free cut">${avatar(slot, 88, true)}
            <div style="display:flex;flex-direction:column;gap:4px"><span class="h muted" style="font-size:15px">${slot} · ${a.name}</span>
            <span class="muted" style="font-size:26px">Place libre</span><span class="muted" style="font-size:15px">Scanne le QR code</span></div></div>`;
          return `<div class="slot-card cut" style="border-left-color:${a.color}">${avatar(slot, 88, !p.connected)}
            <div style="display:flex;flex-direction:column;gap:4px"><span class="h" style="font-size:15px;color:${a.color}">${slot} · ${a.name}, ${a.role.replace(/^(La |Le |L’|L')/, '')}</span>
            <span style="font-size:30px;font-weight:600">${esc(p.nickname)}</span>
            <span style="font-size:15px;color:${p.connected ? 'var(--p4)' : 'var(--alarm)'}">● ${p.connected ? 'Connecté' : 'Déconnecté'}</span></div></div>`;
        }).join('')}</div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:20px">
          <span class="muted" style="font-size:17px">Lancement possible dès 2 agents. Personne ne rejoint après le départ.</span>
          <button id="start" class="btn h cut" ${s.lobby?.canStart ? '' : 'disabled'}>Lancer l’opération ▸</button>
        </div>
      </div>
    </div>
  </div>`;
}

function viewTelegram(view, solved) {
  const received = view.received ?? [];
  return `<div style="display:flex;flex-direction:column;gap:26px;align-items:center">
      <span class="h" style="font-size:16px;color:var(--p2)">Télégramme intercepté</span>
      <div class="tg-groups">${view.groups.map((g) => `<span class="tg-group h">${esc(g)}</span>`).join('')}</div>
      <span class="h muted" style="font-size:16px">Reçu par l’opérateur</span>
      <div class="tg-received">${[0, 1, 2, 3]
        .map((i) =>
          received[i]
            ? `<span class="glyph">${esc(received[i])}</span>`
            : '<span class="empty h">–</span>',
        )
        .join('')}</div>
      ${solved ? `<div style="padding:12px 18px;background:var(--ok-bg);border-left:4px solid var(--p4);font-size:22px">✓ Message déchiffré : « ${esc(view.decoded)} »</div>` : ''}
    </div>
    <div class="stage-explain" style="width:280px;display:flex;flex-direction:column;gap:14px">
      <span class="h" style="font-size:16px;color:var(--p2)">Ce que voit l’écran</span>
      <p style="margin:0;font-size:20px;line-height:1.4">Quatre groupes chiffrés. La clé, la méthode et le code télégraphique sont sur les téléphones. L’opérateur compose le message.</p>
    </div>`;
}

// Mêmes libellés que modules/pharmacy/phone.js (le dossier modules/ n'est jamais servi)
const PHARMACY_GLYPHS = {
  cross: '✚',
  crescent: '☾',
  star: '★',
  circle: '●',
  triangle: '▲',
  diamond: '◆',
};
const PHARMACY_CAPS = {
  red: '#b3362b',
  green: '#4f8a5b',
  blue: '#3f6aa8',
  amber: '#d08a2c',
  white: '#e8e2d4',
};

function viewPharmacy(view, solved) {
  const bottles = (view.bottles ?? [])
    .map(
      (b) => `<div style="display:flex;flex-direction:column;align-items:center;gap:8px">
        <div style="width:54px;height:22px;border-radius:6px 6px 0 0;background:${PHARMACY_CAPS[b.color] ?? '#888'}"></div>
        <div style="width:84px;height:120px;border-radius:10px;background:#1a2247;border:2px solid #2a3566;display:flex;align-items:center;justify-content:center;font-size:44px">${esc(PHARMACY_GLYPHS[b.symbol] ?? '?')}</div>
        <span class="h" style="font-size:22px">${b.index}</span></div>`,
    )
    .join('');
  return `<div style="display:flex;flex-direction:column;gap:18px">
      <div style="display:flex;gap:18px;flex-wrap:wrap">${bottles}</div>
      ${solved ? '<div style="padding:12px 18px;background:var(--ok-bg);border-left:4px solid var(--p4);font-size:22px">✓ Bon flacon administré</div>' : ''}
    </div>
    <div class="stage-explain" style="width:280px;display:flex;flex-direction:column;gap:14px">
      <span class="h" style="font-size:16px;color:var(--p2)">Ce que voit l’écran</span>
      <p style="margin:0;font-size:20px;line-height:1.4">Six flacons numérotés. L’ordonnance, le registre et les couleurs contaminées sont sur les téléphones. Le préparateur administre.</p>
    </div>`;
}

function viewVault(view) {
  const radii = { P4: 140, P3: 110, P2: 80, P1: 50 };
  const rings = view.rings ?? [];
  const n = view.symbols.length;
  const marks = rings
    .map((r) => {
      // Le symbole courant est sous le repère (en haut) quand l'anneau est aligné ; sinon il tourne
      const R = radii[r.slot];
      const angle = (r.aligned ? 0 : ((r.position + 1) / n) * 360) - 90;
      const x = 200 + R * Math.cos((angle * Math.PI) / 180);
      const y = 200 + R * Math.sin((angle * Math.PI) / 180);
      return `<circle cx="${200}" cy="${200}" r="${R}" fill="none" stroke="${AGENTS[r.slot].hex}" stroke-width="16" opacity="${r.aligned ? 1 : 0.55}"></circle>
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="12" fill="${AGENTS[r.slot].hex}"></circle>`;
    })
    .join('');
  const pct = Math.round((view.holdSeconds / view.holdRequired) * 100);
  return `<svg role="img" aria-label="Porte du coffre, un anneau par agent" width="400" height="400" viewBox="0 0 400 400">
      <rect x="10" y="10" width="380" height="380" rx="30" fill="#1a2247"></rect>
      <circle cx="200" cy="200" r="176" fill="#2a3566"></circle><circle cx="200" cy="200" r="160" fill="#0e1430"></circle>
      ${marks}
      <circle cx="200" cy="200" r="28" fill="#2a3566"></circle>
      <rect x="194" y="14" width="12" height="40" rx="3" fill="#f4f7ff"></rect>
    </svg>
    <div class="vault-status">
      <span class="h muted" style="font-size:15px">Alignement sur le repère</span>
      ${rings
        .map(
          (
            r,
          ) => `<div class="st"><span class="dot" style="width:12px;height:12px;background:${AGENTS[r.slot].color}"></span>
        <span style="flex:1">${AGENTS[r.slot].name}</span>
        <span style="color:${r.aligned ? 'var(--p4)' : 'var(--muted)'}">${r.aligned ? '✓ aligné' : 'tourne…'}${r.holding ? ' · ✋' : ''}</span></div>`,
        )
        .join('')}
      <div style="margin-top:8px;padding:12px;background:var(--deep);border-radius:6px;display:flex;flex-direction:column;gap:6px">
        <span class="h" style="font-size:14px;color:var(--p2)">Maintien simultané</span>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        <span class="muted" style="font-size:13px">${view.holding} agent${view.holding > 1 ? 's' : ''} sur ${view.total} maintien${view.holding > 1 ? 'nent' : 't'}${view.holdSeconds ? ` · ${view.holdSeconds} / ${view.holdRequired} s` : ''}</span>
      </div>
    </div>`;
}

function viewGame() {
  const g = s.game;
  const focused = g.modules.find((m) => m.id === g.focusedModuleId);
  const regular = g.modules.filter((m) => m.id !== 'vault');
  const done = regular.filter((m) => m.status === 'solved').length;
  const pct = Math.round((g.timeLeft / 300) * 100);
  const stage = !focused
    ? ''
    : focused.id === 'pharmacy'
      ? viewPharmacy(focused.view, focused.status === 'solved')
      : focused.id === 'telegram'
        ? viewTelegram(focused.view, focused.status === 'solved')
        : focused.id === 'vault'
          ? viewVault(focused.view)
          : `<pre style="white-space:pre-wrap">${esc(JSON.stringify(focused.view, null, 2))}</pre>`;
  return `<div class="game">
    <header class="game-head">
      <div style="display:flex;flex-direction:column;gap:2px;width:320px"><span class="h logo" style="font-size:24px">UN<span>LOCK</span>ERS</span>
        <span class="muted" style="font-size:14px">Salle ${esc(s.code)} · Banque Nébula</span></div>
      <div style="display:flex;flex-direction:column;align-items:center;gap:6px"><span class="timer h">${clock(g.timeLeft)}</span>
        <div class="bar-track" style="width:220px;height:4px"><div class="bar-fill" style="width:${pct}%"></div></div></div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px;width:320px">
        <span class="h muted" style="font-size:15px">Alarme · ${g.errors} erreur${g.errors > 1 ? 's' : ''} sur ${g.maxErrors}</span>
        <div class="alarm">${Array.from({ length: g.maxErrors }, (_, i) => `<span class="h ${i < g.errors ? 'on' : ''}">${i + 1}</span>`).join('')}</div></div>
    </header>
    <div class="game-body">
      <nav class="systems" aria-label="Systèmes de sécurité">
        <span class="h muted" style="font-size:15px">Systèmes · ${done} / ${regular.length} neutralisés</span>
        ${g.modules
          .map((m, i) => {
            const cls =
              m.status === 'solved'
                ? 'solved'
                : m.id === g.focusedModuleId
                  ? 'focus'
                  : m.status === 'locked'
                    ? 'locked'
                    : '';
            const label =
              m.status === 'solved'
                ? 'Neutralisé'
                : m.id === g.focusedModuleId
                  ? 'En focus'
                  : m.status === 'locked'
                    ? `Verrouillé · ${done}/${regular.length}`
                    : 'Actif';
            return `<div class="sys cut-s ${cls}" ${m.status === 'locked' ? 'style="margin-top:auto"' : ''}>
            <span class="h" style="font-size:22px">${String(i + 1).padStart(2, '0')}</span>
            <div style="display:flex;flex-direction:column;flex:1"><span class="h" style="font-size:19px">${esc(MODULE_NAMES[m.id] ?? m.id)}</span><span style="font-size:14px">${label}</span></div>
            ${m.status === 'solved' ? '<span style="color:var(--p4)">✓</span>' : ''}</div>`;
          })
          .join('')}
      </nav>
      <main class="stage">
        <div style="display:flex;justify-content:space-between;align-items:baseline">
          <h2 class="h accent" style="margin:0;font-size:30px">${focused ? `${String(g.modules.indexOf(focused) + 1).padStart(2, '0')} · ${esc(MODULE_NAMES[focused.id] ?? focused.id)}` : '—'}</h2>
          <span class="muted" style="font-size:16px">${focused?.id === 'vault' ? 'Chacun tourne sa molette ; la cible est chez un autre' : 'Les infos sont éclatées entre les téléphones'}</span></div>
        <div class="stage-box cut">${stage}</div>
      </main>
    </div>
    <footer class="game-foot">${g.players
      .map(
        (p) => `<div class="who ${p.connected ? '' : 'off'}">
      <div style="border-bottom:3px solid ${AGENTS[p.slot].color}">${avatar(p.slot, 56)}</div>
      <div style="display:flex;flex-direction:column;gap:2px"><span class="h" style="font-size:17px;color:${AGENTS[p.slot].color}">${p.slot} · ${AGENTS[p.slot].name}</span>
      <span style="font-size:15px">${esc(p.nickname)}${p.connected ? '' : ' · signal perdu'}</span></div></div>`,
      )
      .join('')}</footer>
  </div>`;
}

function viewPause() {
  const w = s.paused[0];
  if (!w) return '';
  const player = s.game?.players.find((p) => p.slot === w.slot);
  const left = Math.max(0, Math.ceil((w.resumeDeadline - Date.now()) / 1000));
  return `<div class="overlay"><div class="pause-card cut">
    <div style="display:flex;align-items:center;gap:12px"><span class="dot" style="width:12px;height:12px;background:var(--p2)"></span><span class="h" style="font-size:20px;color:var(--p2)">Opération en pause</span></div>
    <div style="display:flex;align-items:center;gap:28px">${avatar(w.slot, 120, true)}
      <div style="display:flex;flex-direction:column;gap:8px"><span class="h" style="font-size:18px;color:${AGENTS[w.slot].color}">${w.slot} · ${AGENTS[w.slot].name} · ${esc(player?.nickname)}</span>
      <span class="h" style="font-size:44px;line-height:1">Signal perdu</span>
      <span class="soft" style="font-size:18px;line-height:1.45">Son téléphone se reconnecte tout seul s’il revient avant la fin du compte à rebours.</span></div></div>
    <div style="display:flex;align-items:center;gap:18px"><span class="h" id="pause-left" style="font-size:44px">${clock(left)}</span>
      <div class="bar-track" style="flex:1"><div class="bar-fill" style="width:${Math.min(100, (left / 60) * 100)}%"></div></div></div>
    <p class="muted" style="margin:0;font-size:16px;line-height:1.45">Sans retour, l’opération reprend sans lui et ses informations sont redistribuées aux autres agents.${s.paused.length > 1 ? ` (${s.paused.length} agents attendus)` : ''}</p>
  </div></div>`;
}

function viewEnd() {
  const o = s.over;
  const g = s.game;
  const total = g?.modules.length ?? 0;
  const solved = g?.modules.filter((m) => m.status === 'solved').length ?? 0;
  const stats = `<div class="stats" style="width:min(560px,100%)">
    <div class="stat cut-s"><span class="h muted" style="font-size:14px">Temps</span><span class="h" style="font-size:38px">${clock(o.time)}</span></div>
    <div class="stat cut-s"><span class="h muted" style="font-size:14px">Erreurs</span><span class="h" style="font-size:38px;color:var(--alarm)">${o.errors} / ${g?.maxErrors ?? 3}</span></div>
    <div class="stat cut-s"><span class="h muted" style="font-size:14px">Systèmes</span><span class="h" style="font-size:38px;color:var(--p4)">${solved} / ${total}</span></div></div>`;
  const team = `<div style="display:flex;gap:10px">${(g?.players ?? []).map((p) => avatar(p.slot, 90)).join('')}</div>`;
  if (o.result === 'won') {
    return `<div class="page end"><div style="flex:1;display:flex;flex-direction:column;gap:24px">
      <span class="kicker h" style="color:var(--p4)">Opération réussie</span>
      <h1 class="h" style="margin:0;font-size:92px;line-height:0.92;color:var(--p2)">Coffre<br>ouvert !</h1>
      ${stats}${team}
      <div><button id="restart" class="btn h cut">↻ Rejouer</button></div></div></div>`;
  }
  return `<div class="page lost-page">
    <div class="alarm">${[1, 2, 3].map((i) => `<span class="h ${i <= o.errors ? 'on' : ''}">${i}</span>`).join('')}</div>
    <h1 class="h" style="margin:0;font-size:80px;line-height:0.92;color:var(--alarm)">Alarme<br>déclenchée</h1>
    <p style="margin:0;font-size:24px;color:#f0c6d2">${esc(END_TEXT[o.reason] ?? o.reason)}</p>
    ${stats}${team}
    <button id="restart" class="btn h cut" style="background:var(--p2);color:#170814">↻ Retenter le coup</button></div>`;
}

// ─── Rendu ────────────────────────────────────────────────────────────────

function render() {
  let html;
  if (!s.code) html = viewHome();
  else if (s.over && s.game && s.game.status !== 'playing') html = viewEnd();
  else if (s.game && s.game.status === 'playing') html = viewGame() + viewPause();
  else html = viewLobby();
  app.innerHTML = html;
  app.className = s.game?.status === 'playing' ? '' : 'grid-bg';
}

app.addEventListener('click', async (e) => {
  const id = /** @type {HTMLElement} */ (e.target).closest('button')?.id;
  if (id === 'create') {
    const res = await fetch('/api/games', { method: 'POST' });
    const body = await res.json();
    s.code = body.code;
    s.joinUrl = body.joinUrl;
    history.replaceState(null, '', `?code=${body.code}`);
    socket.emit(EVENTS.SCREEN_JOIN, { code: body.code });
    render();
  }
  if (id === 'start') socket.emit(EVENTS.GAME_START, {});
  if (id === 'restart') socket.emit(EVENTS.GAME_RESTART, {});
});

socket.on('connect', () => {
  // Reconnexion de l'écran : on se réabonne, le serveur renvoie l'état complet
  if (s.code) socket.emit(EVENTS.SCREEN_JOIN, { code: s.code });
  render();
});
socket.on('disconnect', render);
socket.on(EVENTS.LOBBY_UPDATE, (lobby) => {
  s.lobby = lobby;
  if (!s.game || s.game.status !== 'playing') render();
});
socket.on(EVENTS.GAME_STATE, (state) => {
  if (state.status === 'playing' && s.game?.status !== 'playing') s.over = null; // Rejouer
  s.game = state;
  s.paused = state.paused ?? [];
  render();
});
socket.on(EVENTS.GAME_TICK, ({ timeLeft }) => {
  if (!s.game) return;
  s.game.timeLeft = timeLeft;
  render();
});
socket.on(EVENTS.GAME_PAUSED, () => render());
socket.on(EVENTS.GAME_RESUMED, ({ redistributed }) => {
  toast(
    redistributed
      ? 'Infos redistribuées : l’opération continue sans l’agent absent.'
      : 'Agent revenu : l’opération reprend.',
    'info',
  );
});
socket.on(EVENTS.MODULE_RESULT, ({ result, moduleId }) => {
  if (result === 'error') toast(`Alarme ! Erreur sur ${MODULE_NAMES[moduleId] ?? moduleId}.`);
  if (result === 'solved') toast(`${MODULE_NAMES[moduleId] ?? moduleId} neutralisé ✓`, 'ok');
});
socket.on(EVENTS.GAME_OVER, (over) => {
  s.over = over;
  render();
});
socket.on(EVENTS.ERROR, ({ message, code }) => {
  toast(message);
  if (code === 'GAME_NOT_FOUND') {
    s.code = null;
    history.replaceState(null, '', location.pathname);
    render();
  }
});

// Compte à rebours de la pause, rafraîchi chaque seconde
setInterval(() => {
  if (s.paused.length) render();
}, 1000);

// Rechargement de la page avec ?code=XXXX : on reprend la même salle
const fromUrl = new URLSearchParams(location.search).get('code');
if (fromUrl) {
  s.code = fromUrl.toUpperCase();
  s.joinUrl = `${location.origin}/play?code=${s.code}`;
  fetch(`/api/games/${s.code}`)
    .then((r) => (r.ok ? null : Promise.reject()))
    .catch(() => {
      s.code = null;
      render();
    });
}
render();

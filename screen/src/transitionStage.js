// @ts-check
/**
 * Scène de transition de l'écran commun : pendant chaque appel de Kleïs (briefing, saut
 * temporel, énigme résolue, Directeur, fin de mission), une grande image du lieu remplace
 * l'énigme, avec un titre. L'appel vidéo et les sous-titres passent par-dessus.
 * Le chrono est gelé côté serveur pendant ce temps (game:narration).
 */

/** Images plein écran (mêmes illustrations que les transitions des téléphones). */
const IMAGES = Object.freeze({
  agence: new URL('../../modules/kit/transitions/agence-2091.webp', import.meta.url).href,
  'shanghai-1941': new URL('../../modules/kit/transitions/shanghai-1941.webp', import.meta.url)
    .href,
  'florence-1503': new URL('../../modules/kit/transitions/florence-1503.webp', import.meta.url)
    .href,
  'neo-paris-2087': new URL('../../modules/kit/transitions/neo-paris-2087.webp', import.meta.url)
    .href,
});

const PLACES = Object.freeze({
  'shanghai-1941': 'Shanghai · avril 1941',
  'florence-1503': 'Florence · 1503',
  'neo-paris-2087': 'Néo-Paris · 2087',
});

const CSS = `
.relay-stage{position:fixed;inset:0;z-index:39;overflow:hidden;background:#07100d;
  opacity:0;transition:opacity .6s ease;pointer-events:none}
.relay-stage.is-visible{opacity:1}
.relay-stage-img{position:absolute;inset:-3%;background:#07100d center/cover no-repeat;
  animation:relay-drift 40s ease-in-out infinite alternate}
.relay-stage::after{content:'';position:absolute;inset:0;
  background:linear-gradient(180deg,rgba(5,9,8,.78) 0%,rgba(5,9,8,.15) 30%,rgba(5,9,8,.25) 70%,rgba(5,9,8,.85) 100%)}
.relay-stage-title{position:absolute;z-index:1;left:4vw;top:4vh;color:#efe6d0;
  font-family:'IBM Plex Sans','Segoe UI',sans-serif;text-shadow:0 2px 12px #000}
.relay-stage-title small{display:block;font-size:clamp(12px,1.2vw,18px);letter-spacing:.3em;
  text-transform:uppercase;color:var(--relay-accent,#c9a24a)}
.relay-stage-title strong{display:block;margin-top:.3em;font-family:Limelight,'IBM Plex Sans',serif;
  font-weight:400;font-size:clamp(28px,3.4vw,56px);letter-spacing:.04em}
.relay-stage.is-director .relay-stage-title small{color:#e0504a}
.relay-stage.is-director .relay-stage-img{filter:saturate(.6) hue-rotate(-12deg) brightness(.8)}
@keyframes relay-drift{from{transform:scale(1)}to{transform:scale(1.06)}}
@media (prefers-reduced-motion:reduce){.relay-stage-img{animation:none}}
body:has(.relay-stage.is-visible) .relay-subtitle{position:relative;z-index:41}
`;

/** @type {{ root: HTMLElement, img: HTMLElement, kicker: HTMLElement, title: HTMLElement } | null} */
let stage = null;

function build() {
  const document = globalThis.document;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  const root = document.createElement('div');
  root.className = 'relay-stage';
  root.setAttribute('aria-hidden', 'true');
  const img = document.createElement('div');
  img.className = 'relay-stage-img';
  const heading = document.createElement('div');
  heading.className = 'relay-stage-title';
  const kicker = document.createElement('small');
  const title = document.createElement('strong');
  heading.append(kicker, title);
  root.append(img, heading);
  document.body.append(root);
  return { root, img, kicker, title };
}

/**
 * Titre et image de la scène pour une voix de Kleïs.
 * @param {string} key voix jouée (agence, epoque-…, apres-…, directeur-…, victoire, defaite)
 * @param {string | null} epoch époque de la voix (null = Agence)
 * @param {string} [puzzleName] nom de l'énigme résolue (voix apres-…)
 */
export function stageFor(key, epoch, puzzleName) {
  const place = epoch ? (PLACES[/** @type {keyof typeof PLACES} */ (epoch)] ?? epoch) : null;
  const image = IMAGES[/** @type {keyof typeof IMAGES} */ (epoch ?? 'agence')] ?? IMAGES.agence;
  if (key === 'agence') {
    return {
      image: IMAGES.agence,
      kicker: 'Agence des Lignes · 2091',
      title: 'Briefing de mission',
      director: false,
    };
  }
  if (key === 'victoire' || key === 'defaite') {
    return {
      image: IMAGES.agence,
      kicker: 'Agence des Lignes · 2091',
      title: key === 'victoire' ? 'Mission accomplie' : 'Mission échouée',
      director: false,
    };
  }
  if (key === 'apres-holograms' || key.startsWith('directeur-')) {
    return { image, kicker: 'Intrusion sur la ligne', title: place ?? '', director: true };
  }
  if (key.startsWith('epoque-')) {
    return { image, kicker: 'Saut temporel', title: place ?? '', director: false };
  }
  return {
    image,
    kicker: place ? `Énigme résolue · ${place}` : 'Énigme résolue',
    title: puzzleName ?? '',
    director: false,
  };
}

/**
 * Affiche (ou met à jour) la scène.
 * @param {ReturnType<typeof stageFor>} content
 * @param {string} accent couleur de l'époque
 */
export function showStage(content, accent) {
  stage ??= build();
  stage.img.style.backgroundImage = `url("${content.image}")`;
  stage.kicker.textContent = content.kicker;
  stage.title.textContent = content.title;
  stage.root.style.setProperty('--relay-accent', accent);
  stage.root.classList.toggle('is-director', content.director);
  stage.root.classList.add('is-visible');
}

export function hideStage() {
  stage?.root.classList.remove('is-visible');
}

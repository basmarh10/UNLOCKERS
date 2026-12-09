// @ts-check
/**
 * Narrateur du téléphone (Alan). Textes courts, lus au choix du joueur (bouton 🔊).
 *
 * Fichiers voix : phone/public/audio/<clé>.mp3 (voix IA, voir docs/narration.md).
 * Tant qu'un fichier manque, le navigateur lit le texte avec sa voix de synthèse française.
 * Le son ne démarre jamais tout seul : les navigateurs l'interdisent sans geste du joueur.
 */

/** Textes du narrateur. La clé est aussi le nom du fichier MP3. */
export const NARRATION = Object.freeze({
  agence:
    "2091. L'Agence des Lignes veille sur l'histoire. Ses agents, les Unlockers, viennent du monde entier : Shanghai, Lyon, Osaka, San Francisco, Cusco. Quand quelqu'un modifie le passé, une anomalie apparaît. Votre mission : remonter le temps, la trouver, la neutraliser. Chacun de vous ne voit qu'une partie de la vérité. Parlez-vous. Personne ne s'échappe seul.",
  'epoque-shanghai-1941':
    "Shanghai, avril 1941. Autour de la Concession française, la ville est occupée. À l'hôpital Xinhe, un sérum guérit en une nuit des malades condamnés. Nos capteurs y détectent une technologie de la fin du vingt-et-unième siècle. Trouvez la source.",
  'epoque-florence-1503':
    "Florence, 1503. Dans l'atelier de Léonard de Vinci, la machine volante tourne déjà… grâce à un engrenage dans un alliage qui n'existera qu'en 2087. Quelqu'un est passé avant vous. Remettez l'histoire dans l'ordre.",
  'epoque-neo-paris-2087':
    "Néo-Paris, 2087. Sous la tour Eiffel végétalisée se cache le laboratoire d'où partent toutes les anomalies. C'est ici que le Cartographe prépare son prochain coup. Entrez, et découvrez qui il est vraiment.",
  pharmacy:
    "Le patient de la chambre 12 a reçu le sérum et fait une réaction. Trouvez le bon flacon dans l'armoire. Attention : le registre est en chinois, et certains bouchons sont contaminés.",
  autopsy:
    "Gu Sanye, parrain de la Bande Verte, a été abattu cette nuit. Son corps est sous l'un des draps. Ne vous faites pas voir par la lanterne du gardien.",
  telegram:
    'Un télégramme chiffré était cousu dans la doublure du parrain. Décodez-le pour savoir où partira le sérum.',
  codex:
    "Léonard écrivait à l'envers, et en italien. Lisez sa page de codex, et actionnez les pièces de sa machine dans le bon ordre.",
  pigments:
    "La fresque est inachevée. Retrouvez la couleur exacte qui manque, en mélangeant les bons pigments. Et méfiez-vous de l'orpiment.",
  gears:
    "La machine doit faire monter son aile. Choisissez le bon chemin d'engrenages, et le bon sens pour la manivelle.",
  drones:
    "Le laboratoire est protégé par des murs laser invisibles. Guidez l'agent jusqu'à la sortie, sans croiser les drones.",
  melody:
    "La porte s'ouvre avec une mélodie. Certains d'entre vous l'ont entendue, un seul peut la jouer. Écoutez-vous.",
  holograms:
    "Les fondateurs de l'Agence sont projetés devant vous. Vos souvenirs des époques précédentes désignent l'un d'eux. Qui est le Cartographe ?",
  vault:
    "Dernier verrou. Chacun tourne son anneau, mais c'est un autre qui connaît votre symbole. Puis maintenez tous ensemble.",
});

/** Lore complet, pour ceux qui veulent s'y plonger (texte, sans voix). */
export const LORE_DETAILS = Object.freeze([
  "L'Agence des Lignes est une organisation internationale fondée en 2091. Elle surveille les lignes temporelles : quand le passé est modifié, une anomalie apparaît, un objet ou une technologie qui n'a rien à faire à cette époque. Si personne ne la neutralise, la ligne se fige et tout ce qui vient après disparaît.",
  'Ses agents, les Unlockers, arrivent chacun sous une couverture différente. C’est pour cela que chacun voit et sait des choses différentes : vos téléphones sont vos terminaux de couverture.',
  "Les anomalies ne sont pas des accidents. Quelqu'un les plante, d'époque en époque, et signe d'une boussole sans aiguille. L'Agence l'appelle le Cartographe. À chaque époque réussie, vous récupérez un fragment de mémoire qui révèle un peu de son identité.",
  'Trois époques : Shanghai en 1941, Florence en 1503, et Néo-Paris en 2087, où tout se termine.',
]);

/** Lecture en cours (pour pouvoir l'arrêter). @type {HTMLAudioElement | null} */
let current = null;

/** Arrête la voix en cours. */
export function stopNarration() {
  current?.pause();
  current = null;
  globalThis.speechSynthesis?.cancel();
}

/**
 * Lit un texte du narrateur : le MP3 s'il existe, sinon la synthèse vocale du navigateur.
 * @param {keyof typeof NARRATION} key
 */
export function narrate(key) {
  stopNarration();
  const text = NARRATION[key];
  if (!text) return;
  const audio = new Audio(`${import.meta.env.BASE_URL}audio/${key}.mp3`);
  current = audio;
  audio.addEventListener('error', () => speak(text), { once: true });
  audio.play().catch(() => speak(text));
}

/** @param {string} text */
function speak(text) {
  const synth = globalThis.speechSynthesis;
  if (!synth) return;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'fr-FR';
  utterance.rate = 1;
  const voice = synth.getVoices().find((v) => v.lang?.startsWith('fr'));
  if (voice) utterance.voice = voice;
  synth.speak(utterance);
}

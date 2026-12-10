// @ts-check
/**
 * Kleïs (anciennement Relais), analyste de l'Agence des Lignes. Voix ElevenLabs Victoria (x1,2), modèle eleven_v3.
 * Les MP3 sont dans phone/public/audio et les textes dans docs/outils/narration-relais.json.
 * Si la lecture du MP3 échoue, le téléphone essaie la synthèse vocale du navigateur.
 */

/** Textes de Kleïs. La clé donne le nom du MP3, sauf telegram, conservé sans voix. */
export const NARRATION = Object.freeze({
  agence:
    "Agents ? Vous me recevez ? Parfait. Ici Kleïs, du bureau des analyses. C'est un appel hors protocole, donc je fais vite. Vous le savez : il n'existe qu'une seule trame temporelle. Quand quelqu'un change le passé, une branche apparaît. Si on la laisse pousser, elle en crée d'autres, et elle déchire toute la trame. Depuis des semaines, j'en vois partout. Un fusil d'assaut à Waterloo. Un téléphone dans une tombe maya. Et le lendemain, tout a disparu de mes rapports. La hiérarchie dit que je me fais des films. Alors je vous contacte, vous. Les seuls en qui j'ai confiance. Je ne pourrai tenir la ligne temporelle intacte que quelques minutes par mission. Chaque erreur fait grossir la branche. À la troisième, je ne peux plus vous ramener : vous devenez des variants. Et les variants, l'Agence les élimine. Chacun de vous ne voit qu'une partie de la vérité. Alors parlez-vous. Tout le temps. Bon, vous êtes prêts ? C'est parti. Initialisation de la séquence de saut temporel. Trois... deux... un... hypervitesse !",
  'epoque-shanghai-1941':
    "Saut temporel réussi. Vous m'entendez ? Bien. Shanghai, avril 1941. Il pleut sur la Concession française, et l'armée japonaise occupe le reste de la ville. À l'hôpital Xinhe, un remède guérit en une nuit des malades qu'on disait perdus. Les journaux l'appellent le Sérum de l'Aube. L'analyse spectrale est formelle : sa formule contient des nanomachines de 2080. Et à Nankin, l'Unité 1644, le laboratoire secret de l'armée japonaise, cherche justement une arme biologique miracle. Si ce sérum tombe entre leurs mains, la guerre change de visage. C'est notre événement Nexus. Trouvez d'où il vient.",
  pharmacy:
    "Attendez. Vous entendez ? Chambre 12. Le patient a reçu le sérum, et son corps le rejette. S'il meurt, le Dr Kuroda fera autopsier le corps, et l'Unité 1644 aura son échantillon. Code des Lignes, article neuf : on soigne avec les moyens de l'époque, rien d'autre. Donc un médicament de 1941. Décrivez-vous ce que vous avez sous les yeux : l'armoire, les étiquettes, la courbe de fièvre. Ensemble, vous avez tout. Et par pitié, ne touchez pas aux flacons contaminés.",
  'apres-pharmacy':
    "Il respire. Beau travail. Attendez... tournez un des flacons contaminés vers la lumière. J'active vos lentilles rétiniennes, zoom maximum. Vous voyez l'étiquette ? Elle est gravée au laser. En 1941. Et là, dans le coin... une boussole sans aiguille. Je connais ce symbole. Il était dans tous les rapports effacés. Son auteur, je l'appelle le Cartographe. Le registre dit que ces flacons ont été livrés par la Bande Verte, le gang de Gu Sanye. Sauf que Gu Sanye a été retrouvé mort ce matin. Quelqu'un fait le ménage. Son corps est à la morgue. Allez-y.",
  autopsy:
    "On est à la morgue. Plusieurs corps sont arrivés cette nuit, et Gu Sanye est sous l'un de ces draps. Vous voyez la lumière qui bouge, là-bas ? C'est le gardien, avec sa lanterne. S'il voit un drap soulevé, on est grillés. Soulevez, regardez, reposez. Et dites-vous tout ce que vous voyez.",
  'apres-autopsy':
    "C'est lui. Fouillez la doublure de sa veste. Un laissez-passer pour le pavillon d'isolement, signé Dr Kuroda. Et sous ses ongles, une poudre bleue. Gardez-en un peu, on l'analysera plus tard. Le bureau de Kuroda est au bout du pavillon. S'il a gardé une trace du sérum, c'est là. Allez-y.",
  abacus:
    "Le bureau de Kuroda. Un coffre, et sur la porte, un boulier. Le code, c'est le numéro du lot de sérum envoyé à Nankin. Il est dans le registre, mais écrit en chiffres de marchands. L'un de vous sait quelle ligne compte, un autre sait lire ces chiffres. Parlez-vous, réglez le boulier, et tirez la poignée.",
  'apres-abacus':
    "Ouvert ! Le lot de sérum est là, entier. Il ne partira jamais pour Nankin. Maintenant, la poudre bleue. Je lance l'analyse. Alors là. Du bleu outremer, broyé à l'huile de noix. Une recette des ateliers de Florence, vers 1500. Ce pigment n'a rien à faire à Shanghai. Le fournisseur de Gu Sanye est passé par Florence avant de venir ici. Et à cette époque, un seul atelier faisait ce mélange : celui de Léonard de Vinci. Accrochez-vous. Saut temporel dans trois, deux, un.",
  telegram:
    'Un télégramme chiffré était cousu dans la doublure du parrain. Décodez-le pour savoir où partira le sérum.',
  'epoque-florence-1503':
    "OK, liaison rétablie. Tout le monde est entier ? Bien. Florence, 1503. L'atelier de Léonard de Vinci sent la cire, le bois et la térébenthine. Léonard rentre d'une année au service de César Borgia, comme ingénieur militaire. Et j'ai un problème. Un manuscrit vient d'apparaître dans nos archives. Léonard y écrit que le grand oiseau prendra son envol du mont Ceceri, et remplira le monde de stupeur. Dans la vraie histoire, ce vol n'a jamais eu lieu. Cette fois, la machine est prête, et l'essai est prévu ce soir. Si Borgia obtient une machine volante, la branche avale l'Italie entière. Arrêtez ça.",
  codex:
    "Petit détail : Léonard écrit à l'envers, de droite à gauche. Et en italien, bien sûr. Ses notes donnent l'ordre pour démonter la machine sans la casser. Procédure standard : l'un de vous lit, un autre traduit, et le dernier actionne. Une seule pièce dans le mauvais ordre, et elle s'emballe.",
  'apres-codex':
    "Machine désarmée. Attendez, la dernière ligne du codex. Lisez-la-moi. Léonard écrit qu'un étranger l'a payé avec une couleur « qui ne pâlit jamais ». Et il l'a déjà posée sur sa nouvelle fresque, la Bataille d'Anghiari. Dans la vraie histoire, cette fresque s'abîme et finit recouverte. Avec un pigment de 2087, elle resterait intacte pour toujours. Il faut repeindre par-dessus, avec les vraies couleurs de l'époque.",
  pigments:
    "Vous avez la fresque sous les yeux, et les pigments de l'atelier sur la table. Retrouvez la teinte exacte, dans les bonnes proportions. Et ne léchez pas vos pinceaux. Le jaune, l'orpiment, c'est de l'arsenic.",
  'apres-pigments':
    "Parfait. Même Léonard n'y verrait que du feu. Il reste le cœur de la machine : l'engrenage qui fait battre l'aile. Approchez-le, que je le scanne Alliage de 2087. Remplacez-le par des engrenages en bois de l'époque. L'aile doit bouger, comme dans ses carnets. Mais jamais décoller.",
  gears:
    "Choisissez le bon chemin d'engrenages, et le bon sens pour la manivelle. L'aile doit monter. Doucement. Si l'aile force, le bois casse.",
  'apres-gears':
    "L'aile se lève... et retombe. Comme dans l'histoire. Bien joué. Gardez l'engrenage de 2087 dans votre main. J'active vos lentilles rétiniennes pour avoir le visuel précis Voilà. Il y a un numéro de lot gravé sur la tranche. Je le cherche Néo-Paris, 2087. Un laboratoire sous la tour Eiffel. Et ce numéro est aussi dans... l'inventaire de l'Agence. Nos propres stocks. Celui qui fait ça travaille avec nous. Je n'aime pas ça du tout.",
  'epoque-neo-paris-2087':
    "Liaison rétablie... à peu près. Accrochez-vous, cette époque est instable. Néo-Paris, 2087. Les façades haussmanniennes sont couvertes de jardins suspendus, des tramways aériens glissent entre les toits, et la tour Eiffel disparaît sous le lierre. Sous le Champ-de-Mars, il y a un laboratoire qui n'existe sur aucun plan. Toutes les branches partent de là. Entrez. Et trouvez qui est le Cartographe.",
  drones:
    "Stop. Ne bougez plus. Vous voyez ces petites lumières qui tournent au plafond ? Ce sont des drones de patrouille. Et entre eux, des murs laser. Le couloir est trop étroit : un seul d'entre vous peut y aller. Lui avance dans le noir, sans rien voir. Les autres, vous avez le plan : guidez-le. Je suis toujours en ligne, je ne vous lâche pas. Un seul contact... et tout le bâtiment se réveille. Allez. Pas à pas.",
  'apres-drones':
    "Passés. Respirez. J'ai cru que mon cœur allait lâcher. Devant vous, une porte blindée. Pas de serrure. Juste un clavier de musique. Attendez... cette mélodie. Je la connais. Je l'ai entendue quelque part Non, ça ne me revient pas. Ouvrez.",
  melody:
    "La porte s'ouvre avec une mélodie. Certains d'entre vous l'entendent, un seul peut la jouer. Chantez-la, fredonnez-la, sifflez-la s'il le faut. Mais pas une fausse note.",
  'apres-melody':
    "La salle des archives. Les fondateurs de l'Agence sont là, en hologramme, comme des statues de lumière. L'un d'eux est le Cartographe. Ce que vous avez vu à Shanghai et à Florence va vous dire lequel.",
  holograms:
    "Mettez en commun tout ce que vous avez vu, à chaque époque. Chaque souvenir écarte quelqu'un. Il n'en restera qu'un.",
  'apres-holograms':
    "Non Ce visage C'est le Directeur. Notre chef. La hiérarchie qui disait que je me faisais des films... c'était lui. C'est lui qui effaçait les événements Nexus de mes rapports. Et cette mélodie... il la sifflait tous les matins en passant devant mon bureau. Attendez. Quelqu'un force la ligne. Il nous entend.",
  'directeur-h':
    "Bonsoir, agents. Bonsoir, Kleïs. Tu aurais mieux fait d'écouter ta hiérarchie. Vous croyez protéger la trame temporelle. Elle n'a rien de sacré. Elle a simplement été écrite par d'autres, avant moi. Le sérum, je le vendais à l'Unité 1644. La machine volante, à César Borgia. Chaque tyran que j'aide me doit sa victoire. Et dans quelques siècles, toutes ces dettes arrivent au même endroit : chez moi. Qui tient le passé tient l'avenir. Machiavel l'avait compris : mieux vaut être craint qu'aimé. Mais assez parlé. Le noyau est lancé. Dans quelques minutes, chaque époque recevra mon cadeau, la trame sera la mienne, et votre Agence n'aura jamais existé. Adieu, agents.",
  'directeur-f':
    "Bonsoir, agents. Bonsoir, Kleïs. Tu aurais mieux fait d'écouter ta hiérarchie. Vous croyez protéger la trame temporelle. Elle n'a rien de sacré. Elle a simplement été écrite par d'autres, avant moi. Le sérum, je le vendais à l'Unité 1644. La machine volante, à César Borgia. Chaque tyran que j'aide me doit sa victoire. Et dans quelques siècles, toutes ces dettes arrivent au même endroit : chez moi. Qui tient le passé tient l'avenir. Machiavel l'avait compris : mieux vaut être craint qu'aimé. Mais assez parlé. Le noyau est lancé. Dans quelques minutes, chaque époque recevra mon cadeau, la trame sera la mienne, et votre Agence n'aura jamais existé. Adieu, agents.",
  vault:
    "Il ne bluffe pas, le compteur d'anomalies s'affole ! Tout part du coffre au fond de la salle ! Dernier verrou : chacun tourne son anneau, mais c'est un autre qui connaît votre symbole, et il ne peut que vous le décrire avec des mots. Parlez ! Quand vous êtes prêts, maintenez tous ensemble. Tous. En même temps !",
  override:
    "Il ne bluffe pas, le compteur d'anomalies s'affole ! Le noyau est dans son coffre, au fond de la salle. Quatre commandes, et vos consignes sont croisées : chacun a sur son écran les ordres d'un autre. Lisez-les à voix haute ! Et attention. Il est encore dans le système, il va essayer de vous piéger. Tout ce qui vient de lui porte sa marque : un losange. Ce losange, vous ne lui obéissez pas. Jamais.",
  victoire:
    "Le coffre s'ouvre Le noyau s'arrête. Le compteur redescend... cent... dix... zéro. Zéro ! Aucun de ses cadeaux n'arrivera. Toutes les branches se referment. Shanghai, Florence, Néo-Paris : la trame est intacte. Merci. Vraiment. Le Directeur a disparu dans la ligne temporelle. Mais maintenant, on connaît son visage. Et la prochaine fois... c'est nous qui le traquons.",
  defaite:
    'La ligne casse ! Je ne peux plus la tenir ! Je vous rapatrie, tout de suite ! La branche a pris le dessus. Le Cartographe a gagné cette manche. Mais il ne sait pas encore à qui il a affaire. On recommence.',
  erreur: 'Ouh là, ça a secoué ! La branche vient de grossir. Doucement.',
  'derniere-chance':
    'Non non non, la branche grossit trop ! Plus une seule erreur, sinon vous devenez des variants !',
  'trente-secondes':
    'Trente secondes ! Je ne vais plus tenir la ligne temporelle très longtemps. Finissez !',
});

/** Contexte de la mission, accessible dès le briefing. */
export const LORE_DETAILS = Object.freeze([
  "L'Agence des Lignes est une organisation internationale fondée en 2091. Elle surveille les lignes temporelles : quand le passé est modifié, une anomalie apparaît, un objet ou une technologie qui n'a rien à faire à cette époque. Si personne ne la neutralise, la ligne se fige et tout ce qui vient après disparaît.",
  "Kleïs, analyste de l'Agence, vous appelle en cachette. Des anomalies ont disparu de ses rapports et la hiérarchie refuse de la croire.",
  'Ses agents, les Unlockers, arrivent chacun sous une couverture différente. C’est pour cela que chacun voit et sait des choses différentes : vos téléphones sont vos terminaux de couverture.',
  "Les anomalies ne sont pas des accidents. Quelqu'un les plante, d'époque en époque, et signe d'une boussole sans aiguille. L'Agence l'appelle le Cartographe. À chaque époque réussie, vous récupérez un fragment de mémoire qui révèle un peu de son identité.",
  'Trois époques : Shanghai en 1941, Florence en 1503, et Néo-Paris en 2087, où tout se termine.',
]);

export const MAX_NARRATION_MS = 60_000;

/** @type {{ audio: HTMLAudioElement, finish: () => void } | null} */
let current = null;

/** Arrête la voix en cours. */
export function stopNarration() {
  current?.audio.pause();
  current?.finish();
  globalThis.speechSynthesis?.cancel();
}

/**
 * Lance une alerte si la voix est libre.
 * @param {'erreur' | 'derniere-chance' | 'trente-secondes'} key
 * @returns {Promise<void> | undefined}
 */
export function narrateIfIdle(key) {
  if (!current) return narrate(key);
}

/**
 * Lit un texte du narrateur : le MP3 s'il existe, sinon la synthèse vocale du navigateur.
 * @param {keyof typeof NARRATION} key
 * @returns {Promise<void>} Résolue à la fin de la lecture ou à son arrêt.
 */
export function narrate(key) {
  const text = NARRATION[key];
  if (!text || key === 'telegram') return Promise.resolve();
  stopNarration();
  const audio = new Audio(`${import.meta.env.BASE_URL}audio/${key}.mp3`);
  return new Promise((resolve) => {
    let fallback = false;
    const playback = {
      audio,
      finish() {
        clearTimeout(timeout);
        if (current === playback) current = null;
        resolve();
      },
    };
    const timeout = setTimeout(stopNarration, MAX_NARRATION_MS);
    current = playback;
    const onError = () => {
      if (current !== playback || fallback) return;
      fallback = true;
      audio.pause();
      speak(text, playback.finish);
    };
    audio.addEventListener(
      'ended',
      () => {
        if (!fallback) playback.finish();
      },
      { once: true },
    );
    audio.addEventListener('error', onError, { once: true });
    audio.play().catch(onError);
  });
}

/** @param {string} text @param {() => void} finish */
function speak(text, finish) {
  const synth = globalThis.speechSynthesis;
  if (!synth || !globalThis.SpeechSynthesisUtterance) {
    finish();
    return;
  }
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'fr-FR';
  utterance.rate = 1;
  utterance.onend = finish;
  utterance.onerror = finish;
  const voice = synth.getVoices().find((v) => v.lang?.startsWith('fr'));
  if (voice) utterance.voice = voice;
  synth.speak(utterance);
}

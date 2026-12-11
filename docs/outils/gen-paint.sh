#!/usr/bin/env bash
# Génère une image avec Codex CLI, style « concept art peint » (Néo-Paris). Usage : gen-paint.sh <nom.png> <prompt.txt> [réf ...]
set -u
OUT_DIR="${OUT_DIR:-./images-generees}"
mkdir -p "$OUT_DIR"
name="$1"; prompt_file="$2"; shift 2
args=()
for ref in "$@"; do args+=("--image=$ref"); done
cd "$OUT_DIR" || exit 1
style="Style : peinture numérique de concept art pour un jeu vidéo d'action narratif de science-fiction, rendu réaliste et pictural, coups de pinceau visibles, atmosphère très travaillée (brume, pluie fine, halos de lumière, reflets sur sol mouillé), profondeur et perspective cinématographique, PAS de contours à l'encre, PAS de style bande dessinée."
[ ${#args[@]} -gt 0 ] && style="$style Garde le même rendu pictural et la même lumière que l'image de référence jointe."
prompt="Génère UNE image avec ton outil de génération d'images et enregistre-la dans ce dossier sous le nom ${name}. ${style} $(cat "$prompt_file") Aucun texte lisible, aucun logo, aucune marque. Ne fais rien d'autre."
timeout 580 codex exec --skip-git-repo-check --sandbox workspace-write "${args[@]}" -- "$prompt" < /dev/null > "log-${name}.txt" 2>&1
ls -la "$name" 2>&1

# 03 · Le télégramme (`telegram`)

> Responsable du code : Basma (module 3) · Sprint S3 · Difficulté ★★☆.
> Remplace la proposition « Disjoncteurs » ([breakers.md](breakers.md)) : on suit le thème Shanghai 1941 proposé par Alan (`docs/enigmes-shanghai.md`, acte 3).

## En une phrase

Un télégramme chiffré (4 groupes de 4 chiffres) s'affiche à l'écran : il faut retirer la clé du jour, retrouver chaque caractère dans le code télégraphique, puis composer le message sur le téléphone de l'opérateur.

## Inspiration réelle

Le **code télégraphique chinois** (depuis 1872) remplace chaque caractère par un nombre de 4 chiffres. Les services secrets ajoutaient une **clé** par-dessus : chaque chiffre est décalé du chiffre de la clé, sans retenue.

## Écran

- La **bande du télégramme** : 4 groupes de 4 chiffres (ex. `7351 2094 6618 0472`).
- La zone de réception : les caractères déjà composés par l'opérateur (ex. `午 夜 _ _`).
- À la résolution : le message décodé en clair (ex. « Minuit, Nankin »), qui sert d'élément pour le module final.

## Pièces d'information

| Pièce | Contenu |
|---|---|
| `codebook` | Extrait du code télégraphique : 12 lignes « nombre → caractère (sens) », dont 4 utiles et 8 leurres. |
| `key` | La clé du jour : 4 chiffres. |
| `method` | La règle : « soustraire la clé chiffre par chiffre, sans retenue (si le résultat est négatif, ajouter 10) ; lire les groupes de gauche à droite ». |
| `controls` | Le manipulateur : les 12 caractères (avec leur sens) en boutons, effacer, envoyer. Seule cette place agit. |

Le `codebook` et la `key` ne vont **jamais** au même joueur : ensemble, ils donnent presque la solution.

## Répartition

Les places sont prises dans l'ordre des places **présentes** (`slots`), ce qui rend la redistribution automatique (S4).

| Joueurs | 1re place | 2e place | 3e place | 4e place |
|---|---|---|---|---|
| 4 | `codebook` | `key` | `method` | `controls` |
| 3 | `codebook` | `key` + `controls` | `method` | — |
| 2 | `codebook` + `method` | `key` + `controls` | — | — |

À 4 joueurs : P1 codebook, P2 clé, P3 méthode, P4 manipulateur.

## Génération

1. Tirer un message de 4 caractères dans une liste (ex. 午夜南京 = « Minuit, Nankin »).
2. Tirer 8 caractères leurres différents.
3. Attribuer à ces 12 caractères des codes de 4 chiffres, tous différents.
4. Tirer une clé de 4 chiffres (jamais `0000`).
5. Chiffrer chaque caractère du message : `(chiffre du code + chiffre de la clé) mod 10`, chiffre par chiffre.

Exemple : code de 午 = `5241`, clé = `2110` → groupe envoyé `7351`. Déchiffrement : `7351 − 2110` chiffre par chiffre = `5241` → 午.

## Actions

| Action | Qui | Résultat |
|---|---|---|
| `{ type: 'press', char: '午' }` | place `controls` | `ok` : ajoute le caractère (4 au maximum) |
| `{ type: 'erase' }` | place `controls` | `ok` : retire le dernier caractère |
| `{ type: 'clear' }` | place `controls` | `ok` : vide la saisie |
| `{ type: 'send' }` | place `controls` | 4 caractères : `solved` si c'est le message, sinon `error` (la saisie est vidée) |

Une action d'une autre place, un caractère hors du codebook, un 5e caractère ou un envoi incomplet sont **refusés** (`INVALID_ACTION`) sans compter d'erreur : seul l'envoi d'un message complet peut coûter une erreur.

## Vues envoyées

- **Écran** (`screenView`) : `{ groups, received, solved, decoded }` (`decoded` vaut `null` tant que le module n'est pas résolu).
- **Téléphone** (`viewFor`) : `{ pieces: [...], codebook?, key?, method?, controls? }`. `controls` contient `{ choices: [{ char, meaning }], composed }`.

## Élément pour le module final

Le message décodé (ex. « Minuit, Nankin »), exposé dans `screenView().decoded` une fois résolu.

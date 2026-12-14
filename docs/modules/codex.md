# Le codex miroir

Florence 1503 · `codex`

## Histoire

Dans l’atelier de Léonard, une page écrite en miroir donne l’ordre des pièces à actionner pour désarmer la machine volante.

## Rôles

| Joueurs | P1                 | P2                      | P3                   | P4        |
| ------- | ------------------ | ----------------------- | -------------------- | --------- |
| 2       | Lecteur et légende | Traducteur et opérateur |                      |           |
| 3       | Lecteur            | Traducteur              | Légende et opérateur |           |
| 4       | Lecteur            | Traducteur              | Légende              | Opérateur |

## Déroulé

1. Lire le texte italien dans le miroir et le traduire avec le lexique.
2. Associer les noms français aux six pièces numérotées à l’aide de la légende.
3. L’opérateur actionne les pièces une par une avec `press`. La séquence comporte trois pièces à deux joueurs et quatre à partir de trois joueurs.
4. À quatre joueurs, la page contient aussi une ligne « Non toccare » qui indique une pièce à éviter.

## Erreurs

Presser une pièce différente de celle attendue compte une erreur et remet la séquence à zéro.

## Fichiers

- [Configuration](../../modules/codex/config.json), [règles serveur](../../modules/codex/server.js) et [tests](../../modules/codex/server.test.js).
- [Téléphone](../../modules/codex/phone.js) et [écran commun](../../modules/codex/screen.js).
- `drawings.js` dessine la machine et ses pièces. `screen.test.js` couvre le rendu et ses réactions.

[Retour à l’index des énigmes](README.md)

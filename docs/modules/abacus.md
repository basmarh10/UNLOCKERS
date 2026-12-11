# Le boulier

Shanghai 1941 · `abacus`

## Histoire

Le laissez-passer de Gu Sanye mène au bureau du Dr Kuroda. Pour récupérer le lot de Sérum de l’Aube avant son départ pour Nankin, il faut retrouver son numéro et le saisir sur le boulier.

## Rôles

| Joueurs | P1                      | P2                      | P3         | P4        |
| ------- | ----------------------- | ----------------------- | ---------- | --------- |
| 2       | Comptable et archiviste | Interprète et opérateur |            |           |
| 3       | Comptable et opérateur  | Interprète              | Archiviste |           |
| 4       | Comptable               | Interprète              | Archiviste | Opérateur |

## Déroulé

1. L’archiviste indique la ligne à chercher. Le comptable la retrouve dans le registre parmi quatre autres entrées.
2. L’interprète déchiffre le numéro de lot en chiffres de Suzhou. Dans une suite de 1, 2 ou 3, les formes debout et couchées alternent.
3. L’opérateur règle les quatre tiges de gauche à droite. Une perle compte quand elle touche la barre centrale. La perle du haut vaut 5, chaque perle du bas vaut 1.
4. Chaque réglage envoie `set` et se reporte sur l’écran commun. Tirer la poignée envoie `pull` pour valider.

## Erreurs

Tirer la poignée avec un numéro incorrect compte une erreur et laisse les tiges en place. Il est possible de régler les perles librement entre deux essais.

## Fichiers

- [Configuration](../../modules/abacus/config.json), [règles serveur](../../modules/abacus/server.js) et [tests](../../modules/abacus/server.test.js).
- [Téléphone](../../modules/abacus/phone.js) et [écran commun](../../modules/abacus/screen.js).

[Retour à l’index des énigmes](README.md)

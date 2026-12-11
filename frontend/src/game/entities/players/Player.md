# Les joueurs : `Player.ts` et `RemotePlayer.ts`

Ce dossier contient les deux façons d'afficher un joueur à l'écran :

- **`Player`** : **toi**, le joueur local. Il lit ton clavier, a un vrai corps physique (il se cogne aux murs) et
  envoie sa position au serveur.
- **`RemotePlayer`** : **un coéquipier**, souvent appelé « fantôme » dans le code. Il n'a pas de clavier et pas de
  corps physique : il se contente d'afficher ce que le serveur raconte de ce joueur.

Chez chaque joueur, il y a donc **un** `Player` et **un `RemotePlayer` par coéquipier**.

```
 Ton navigateur                     Serveur                 Navigateur du coéquipier

 Player (toi)        ── player_move ──▶  relaie  ── player_moved ──▶  RemotePlayer (toi)
 RemotePlayer (lui)  ◀── player_moved ── relaie  ◀── player_move ──   Player (lui)
```

---

## 1. Les fichiers du dossier

| Fichier | Rôle |
|---|---|
| `Player.ts` | Joueur local : clavier, déplacement, attaque, monture, coups reçus. |
| `RemotePlayer.ts` | Coéquipier : position reçue du réseau, interpolée et affichée. |
| `movement.ts` | Maths du déplacement (touches → vitesse, vitesse du recul). Fonctions pures, sans sprite. |
| `playerAssets.ts` | Chargement des spritesheets des skins et création des anims idle/walk/attack. |
| `mount.ts` | Hitbox et apparence d'un joueur sur le Lapras, partagées par les deux classes. |
| `remote/SnapshotBuffer.ts` | Stocke les positions reçues et calcule la position à afficher (interpolation). |
| `remote/NameLabel.ts` | Pseudo affiché au-dessus de la tête du coéquipier. |
| `remote/OffscreenIndicator.ts` | Pastille au bord de l'écran quand le coéquipier est hors champ. |

Les données de chaque personnage (taille, hitbox, cadence des anims) ne sont pas ici mais dans
`characters/data.ts`. Les fonctions communes (`renderDirFor`, `bodyAnchorOrigin`, `characterOrDefault`) sont dans
`characters/characters.ts`.

---

## 2. `Player` : le joueur local

### 2.1 Création

1. Dans son `preload`, la scène appelle **`Player.preload(scene)`**. Il charge le skin du joueur **et ceux de tous
   les coéquipiers** (sans ça, un fantôme serait invisible).
2. `BaseScene.createPlayerAndHud()` fait `new Player(scene, x, y, facing)`. Le constructeur :
   - lit le skin choisi au lobby dans `game.registry` (`"sprite"`, posé par `game-main.tsx`) ;
   - crée un sprite **avec physique Arcade** (`physics.add.sprite`) ;
   - pose la hitbox et l'origine (voir 2.6) ;
   - rend le joueur non poussable (`pushable = false`) pour qu'un ennemi ne le pousse pas dans un mur.
3. La scène branche `onAttackStart` pour prévenir le serveur à chaque coup.

### 2.2 Ce que les autres fichiers lisent

| Champ | Utilisé par | Sens |
|---|---|---|
| `hp` | scènes, HUD | Points de vie (la valeur qui compte est celle du serveur). |
| `facingDir` | GameSync | Direction en 4 directions, pour l'anim et le réseau. |
| `facingDirX/Y` | attaque | Direction en 8 directions (-1, 0, +1), pour la zone d'attaque. |
| `isAttacking`, `knockedBack`, `mounted` | Player lui-même, scènes | États qui bloquent le clavier. |
| `currentAnimKey` | GameSync | Clé de l'anim en cours, envoyée aux coéquipiers. |

### 2.3 Une image de jeu : `handleInput`

`BaseScene.update()` appelle `player.handleInput(cursors, wasd, space)` à chaque image :

```
en selle ?          → seulement se déplacer (pas d'attaque sur le Lapras)
Espace appuyée ?    → startAttack()
attaque ou recul ?  → ne rien faire
sinon               → move()
```

`move()` lit les flèches/ZQSD, demande la vitesse à `inputToVelocity()` (`movement.ts`), met à jour la direction
regardée (`updateFacing`) et joue l'anim walk ou idle.

Deux détails de `inputToVelocity` :
- en diagonale, chaque axe va à `vitesse / √2`, pour ne pas aller plus vite qu'en ligne droite ;
- la vitesse est arrondie à un multiple de 30 px/s, sinon la caméra avance par à-coups et la scène vibre.

### 2.4 L'attaque

Le client **ne calcule pas les dégâts**. `startAttack()` :
1. appelle `onAttackStart(dirX, dirY)` : la scène envoie juste la direction au serveur, qui calcule la zone, les
   cibles touchées et les dégâts ;
2. arrête le joueur et joue l'anim `attack` ;
3. à la fin de l'anim (`onAnimComplete`), `isAttacking` repasse à `false` et le joueur revient au repos.

### 2.5 Recevoir un coup

C'est **le serveur** qui détecte le contact avec un ennemi et fixe les PV. Quand il envoie `player_hurt`, la scène
appelle `receiveHit(hp, fromX, fromY)`, qui fait seulement la partie visible :
- met à jour `hp` ;
- recule le joueur à l'opposé de l'ennemi (`knockbackVelocity`), sans le pousser dans un mur ;
- bloque le clavier pendant 200 ms (`knockedBack`) ;
- fait clignoter le sprite (l'invincibilité elle-même est gérée par le serveur).

### 2.6 Direction affichée et hitbox

Deux notions à ne pas confondre :

- **`facingDir`** : la vraie direction du joueur. Elle sert à la logique (attaque, réseau).
- **`renderDir()`** : la direction **dessinée**. Beaucoup de skins (Mordecai, Luffy…) n'ont que des dessins gauche
  et droite. Quand ils regardent en haut ou en bas, on affiche donc la dernière direction horizontale
  (`lastHorizontalDir`).

À chaque changement de direction, `applyDirBody(dir)` :
- donne au corps physique la taille et le décalage de cette direction (`bodySize`, `bodyOffset`) ;
- **déplace l'origine du sprite sur la hitbox** (`bodyAnchorOrigin`). La hitbox reste donc à la même place quand le
  joueur se retourne, et il ne peut pas « entrer » dans un mur en pivotant.

### 2.7 La monture (Lapras, Dungeon7)

`setMounted(true, { textureKey, speed })` change la texture, l'anim, la vitesse **et** la hitbox, car le Lapras est
bien plus large que le joueur à pied (`mount.ts`). `setMounted(false)` remet le skin, son échelle et sa hitbox.
C'est la scène qui active ou désactive les collisions avec l'eau.

### 2.8 Séquences scriptées

`playWalkAnimation(dir)` joue l'anim de marche sans passer par le clavier (sorties de Dungeon5 et Dungeon12). Ne
jamais appeler `sprite.anims.play(...)` depuis une scène : la clé d'anim dépend du skin.

---

## 3. `RemotePlayer` : un coéquipier

### 3.1 Création

`GameSync.spawnGhost()` crée un `RemotePlayer` par coéquipier, avec son skin et sa dernière position connue.

- Le sprite est un **simple sprite sans physique** (`scene.add.sprite`). Il ne se cogne à rien : il va là où le
  serveur dit.
- Il est dessiné **sous** le joueur local (depth 1.5 contre 2).
- Si sa vraie position n'est pas encore connue (`positionKnown = false`), il reste **caché**. Sinon il apparaîtrait
  un instant sur le joueur local.

### 3.2 Recevoir le réseau

| Événement reçu | Méthode | Effet |
|---|---|---|
| `player_moved` | `setTarget(x, y, dir, anim, sentAt)` | Ajoute la position au buffer, met à jour la direction et l'anim. |
| `player_attacked` | `playAttack(dir)` | Joue l'anim d'attaque (purement visuel). |
| `player_down` / `player_respawn` | `setDown(true/false)` | Cache ou réaffiche le fantôme. |

Dans `setTarget` :
- **la première position** reçue est posée directement, sans glisser depuis le joueur local, puis le fantôme est
  révélé ;
- l'anim reçue est jouée **telle quelle** (`"walk-finn-left"`…). Elle a été créée par `ensurePlayerAnimations`
  pour ce skin ;
- si l'anim commence par `lapras-`, le coéquipier est en selle (`setMounted`) ;
- un « repos » qui arrive en retard ne coupe pas une attaque en cours.

### 3.3 Interpolation : pourquoi le fantôme ne saute pas

Le serveur envoie environ **20 positions par seconde**, mais l'écran affiche 60 images par seconde. Si on posait le
fantôme directement sur chaque position reçue, il avancerait par saccades.

`SnapshotBuffer` règle ça :
1. il garde les dernières positions reçues, avec leur heure ;
2. il affiche le fantôme **100 ms dans le passé**, en glissant entre deux positions déjà connues (interpolation
   linéaire) ;
3. si deux positions sont à plus de 64 px l'une de l'autre (porte, respawn), il saute directement sans glisser.

L'heure utilisée est celle de l'**envoi** (`sentAt`) et non celle de l'arrivée, parce que le réseau livre parfois
deux paquets d'un coup.

### 3.4 Une image de jeu : `update(anchor)`

`GameSync` appelle `ghost.update(player.sprite)` à chaque image, **après** que Phaser a déplacé le joueur local
(événement `POST_UPDATE`). `update` :
1. demande la position à afficher au `SnapshotBuffer` ;
2. la place à un nombre **entier** de pixels du joueur local (`snapToAnchor`). La caméra suit le joueur local, donc
   le fantôme bouge par pixels entiers à l'écran et ne tremble pas ;
3. recale le pseudo (`NameLabel`) et, si le fantôme est hors champ, la pastille de bord (`OffscreenIndicator`).

### 3.5 Le corps du coéquipier pour les caisses

Le fantôme n'a pas de corps physique, mais les caisses doivent quand même le bloquer. `getBodyRect()` recalcule le
rectangle de sa hitbox avec la même formule que Phaser, à partir de la **dernière** position reçue (la plus proche
de la réalité). `GameSync` passe ces rectangles à `Box.ts`.

### 3.6 Même rendu que chez lui

`RemotePlayer` reprend les règles d'affichage de `Player` (`renderDir`, `animKey`, ancrage sur la hitbox) pour que
le coéquipier soit dessiné exactement comme il se voit chez lui. Il y a une différence : `displayedDir()` lit la
direction **sur le nom de la texture affichée**, car c'est l'anim envoyée par le joueur distant qui fait foi.

---

## 4. Résumé : `Player` contre `RemotePlayer`

| | `Player` | `RemotePlayer` |
|---|---|---|
| Qui ? | Toi | Un coéquipier |
| Combien ? | 1 par scène | 1 par coéquipier |
| Sprite | Avec physique Arcade | Sans physique |
| Position | Clavier + collisions | Reçue du serveur, interpolée |
| Attaque | Envoie la direction au serveur | Joue seulement l'anim reçue |
| Coups reçus | `receiveHit` (recul, clignotement) | Rien : c'est son propre client qui le gère |
| Extras | — | Pseudo, pastille hors champ |

**Le point commun le plus important : aucun des deux ne décide des dégâts.** Ennemis, coups et PV sont simulés par le
serveur (`backend/src/sim`). Le client affiche le résultat.

---

## 5. Pièges courants

- **Nouveau skin invisible** : la scène n'appelle pas `Player.preload(this)` dans son `preload`.
- **Le joueur rentre dans un mur en se retournant** : il faut corriger `bodyOffset` dans `characters/data.ts`, jamais
  ajouter un `setOffset` à la main. L'ancrage sur la hitbox (`applyDirBody`) fait le reste.
- **Anim jouée à la main dans une scène** : passer par `playWalkAnimation`, car la clé dépend du skin.
- **Fantôme qui apparaît sur le joueur local** : vérifier que `positionKnown` est bien à `false` tant qu'aucune vraie
  position n'est reçue.

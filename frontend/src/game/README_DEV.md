# Zeldou (`frontend/src/game/`) : architecture technique

Contrepartie technique de `README.md` (celui-ci est pour comprendre le
*comment*, orienté implémentation ; l'autre explique le *quoi*, sans
prérequis de dev). Stack : **Phaser 4** (`phaser@^4.1.0`, renderer `AUTO`,
`pixelArt: true` + `roundPixels: true`), **TypeScript**, résolution interne
400×300 upscalée en CSS (`Phaser.Scale.FIT`, `image-rendering: pixelated`
dans `game.css`). Le serveur (`backend/`) ne fait qu'authentifier et relayer
les événements socket.io, toute la simulation de jeu tourne client-side.

---

## 1. Bootstrap

`src/game-main.tsx` (hors de `game/`) est le point d'entrée de `game.html` :

1. Guard token (`localStorage`), redirige vers `/` si absent.
2. Lit `selected-character` / `selected-sprite` (`localStorage`, écrits par
   l'écran de sélection React) et le `party-code` éventuel (reprise de
   partie en cours après un refresh).
3. `new Phaser.Game(gameConfig)` (`config.ts`) puis
   `game.registry.set('sprite', spriteKey)` / `.set('character', ...)` /
   `.set('multiplayer', {...})`, c'est CE registry, pas des props, que
   `entities/players/Player.ts` lit pour savoir quel skin charger (`scene.game.registry.get("sprite")`).
4. Monte `<MinimapCanvas>` (React, hors Phaser) dans `#minimap-root`,
   communication avec le canvas Phaser via le singleton `ui/MinimapData.ts`
   (pas de bridge React↔Phaser plus élaboré que ça).

`config.ts` exporte `gameConfig: Phaser.Types.Core.GameConfig`, `scene:
[...]` est un tableau ordonné de classes de scène ; Phaser choisit
`scene[0]` (`MainScene`) comme scène de démarrage. Ajouter une scène =
l'importer + l'ajouter à ce tableau, rien d'autre au niveau du bootstrap.

---

## 2. Layout du dossier

```
game/
├── config.ts            Phaser.Types.Core.GameConfig, liste des scènes
├── constants.ts          CHAR_SCALE (facteur d'échelle partagé)
├── debug.ts               DEBUG: boolean → physics.arcade.debug + hitbox overlays
├── PlayerState.ts         état cross-scène (hp/coins/keys), PAS dans le registry Phaser
├── characters.ts          CharacterConfig par skin, voir §5
├── assets/players/        pipeline de sprites des personnages jouables, voir §5
├── entities/               players/, enemies/, bosses/, npcs/ (classes de jeu, composition, pas de hiérarchie commune)
├── interactive/            Door/Chest/Lever/FloorSwitch/Box/Vase/Lapras/DropItem
├── scenes/                 dungeons/ (BaseScene abstraite + 12 donjons), village/ (MainScene, HouseScene)
├── maps/                   exports Tiled (JSON) + mapUtils.ts (conversion coords)
├── network/                GameSync (bridge socket↔scène) + SocketManager (singleton)
└── ui/                      HUD/DialogueBox/GameOverScreen/BossHealthBar/MinimapData
```

### `entities/`

> **Le serveur simule le jeu** (voir `backend/SIM.md`) : ennemis, boss, PNJ, PV, butin, portes, dégâts. Ce
> dossier n'est que la **vue** : il affiche ce que le serveur décide et lui envoie des *intentions*.

Pas de classe de base commune (pas de `Enemy extends ...`), chaque ennemi est une classe autonome qui ne fait
qu'**afficher** : sprite, animations, clignotement quand il est touché, mort. Aucune IA, aucune collision de combat.
Le contrat partagé (`SyncableEnemy`, §6.2) :

```ts
class SomeEnemy {
  readonly sprite: Phaser.Physics.Arcade.Sprite;
  id = "";                    // l'id que le serveur connaît (assigné par la scène)
  idx?: number;               // index de session dans les instantanés 'world'
  setHpFromServer(hp: number): void;
  setPositionFromServer(x, y, anim, flipX): void;   // placé par les instantanés 'world'
  flashOnHit(): void;                          // clignotement (le recul est dans les positions du serveur)
  forceDie(dropType?, x?, y?, fromX?, fromY?): void;
}
```

Effets que le serveur annonce par `object_state` et que l'entité joue : `Steelix.setArmored` (`<id>-armor`),
`Gengar.setRemoteVanishFx` (`<id>-vanish`), `Angel.setRemoteVanishFx` (`<id>-vanish`), `Electrode.remoteAlert`
(`enemy_alert`). Les flammes du Dragon et les tornades de l'Ange arrivent par `boss_fire` (`applyRemoteSpecialAttack`).

Les PNJ (`NPC`, `Princess`) ne se déplacent plus seuls : `applyServerState(x, y, walking, facing)`.

Décor interactif (`Door`/`Chest`/`Lever`/`FloorSwitch`/`Box`/`Vase`) :
chaque classe gère uniquement sa propre mécanique physique/visuelle
(zone Phaser + sprite) ; c'est la **scène** qui décide de l'effet (quelle
porte s'ouvre pour quel switch), évite un couplage direct entre entités.

### `scenes/`

`BaseScene extends Phaser.Scene` (classe abstraite) porte tout le
code partagé entre les 12 donjons :

- champs `protected` : `player`, `enemies: DungeonEnemy[]`, `boxes`,
  `drops`, `hud`, `multiplayerSync?: GameSync`, input (`cursors`, `wasd`,
  `spaceKey`) ;
- `buildWalls()` / `addBoxes()` / `addBoxColliders()`, construction depuis
  un `TiledLayer[]` (voir `maps/mapUtils.ts`) ;
- `spawnSpecificDrop()`, cycle de vie
  du butin ;
- `createServerEnemy()` / `applyStoryState()`, crée l'affichage des ennemis et du butin que le serveur annonce
  (`story_state`, `enemy_spawn`) ;
- `updateMultiplayer()` : crée le `GameSync` de la scène et lui branche les conséquences visibles ;
- `startSceneTransition(key, data, fromNetwork?, fadeMs?)` : demande l'accord du serveur (`requestSceneChange` : il
  vérifie qu'on est sur une porte ouverte), puis fondu + `scene.start()` ; les autres clients reçoivent
  `scene_changed` (`fromNetwork`) ;
- `abstract onUpdate(): void` : **seul point d'extension obligatoire** :
  chaque `DungeonXScene` y met sa logique propre (états d'objets annoncés par le serveur, vérif de zone de sortie...) ; `update()` (non-abstract, appelé par
  Phaser) fait le travail commun puis délègue à `onUpdate()`.
- points d'extension optionnels (`protected`, no-op par défaut) :
  `syncBoss()` pour le boss de la salle, qui n'est pas dans le tableau
  `enemies` standard (voir `Dungeon4Scene.syncBoss`).

Chaque `DungeonXScene extends BaseScene` : `preload()` charge son
tileset + les spritesheets de SES ennemis, `create()` construit murs/portes/
ennemis depuis son `.json`, `onUpdate()` gère sa mécanique spécifique.

`MainScene` (village) n'hérite PAS de
`BaseScene` (pas de combat/donjon ; `HouseScene`, elle, en hérite pour la cinématique de fin) mais reprennent le même schéma
`preload/create/update` + `GameSync`.

### `maps/`

JSON exportés de **Tiled**, consommés tels quels (pas de build step) :
`mapUtils.ts` expose `getObjects()`, `getProp()`, `getTileData()`,
`objCenter()`/`objScreenSize()`/`toScreen()` pour convertir les coordonnées
Tiled (grille 16×16) en coordonnées écran (`MAP_W=800`, `MAP_H=600`,
`COLS=30`, `ROWS=20`, facteurs `SCALE_X`/`SCALE_Y`). Modifier un niveau =
éditer le JSON dans Tiled et re-exporter, jamais modifier `mapUtils.ts`.

---

## 3. Boucle de jeu (donjon)

```
preload()  → charge tileset + tous les spritesheets nécessaires (Player.preload(this) inclus)
create()   → parse le JSON, instancie walls/player/enemies/doors/HUD,
             this.setupCamera(); this.setupInput()
update()   → (BaseScene, non override) input joueur, sync réseau, HUD, minimap
             → délègue à onUpdate() (spécifique à la scène)
```

Transition de scène : `startSceneTransition()` → fade-out
(`cameras.main.fadeOut`) → `scene.start(key, data)`. Le nouveau
`init(data)` lit `data.fromXxx` pour dériver le point de spawn correct
(voir le pattern `deriveSpawn()` répété dans chaque `DungeonXScene`).

---

## 4. Combat

Le combat est **entièrement côté serveur**. Quand le joueur frappe, `Player.onAttackStart(dirX, dirY)` envoie
l'intention `attack` (la direction regardée, 8 directions) ; le serveur calcule la zone (25 px à 29 px / 400 ms), les cibles touchées, les dégâts (1 par coup), le recul, l'invulnérabilité
d'un boss, les dégâts de contact et les explosions. Le client reçoit `enemy_update` (clignotement), `enemy_dead` (mort et
butin), `player_hurt` (PV, recul, clignotement du joueur) et la mort du joueur. `Player.receiveHit` applique la
conséquence visible d'un coup reçu.

---

## 5. Système de personnages jouables

### 5.1 `CharacterConfig` (`characters.ts`)

```ts
type CharacterConfig = {
  scale: number;
  bodySize: { w: number; h: number };                    // unscaled, Phaser applique `scale` via body.setSize
  bodyOffset: Record<Direction, { x: number; y: number }>; // idem, unscaled
  frameSize: Partial<Record<Face, { w: number; h: number }>>; // Partial : directions manquantes omises
  frameRate: { idle: number; walk: number; attack: number };
};
```

`Direction = "down"|"up"|"left"|"right"` (mouvement) ↔ `Face =
"front"|"back"|"left"|"right"` (fichier) via `DIR_TO_FACE`. Convention de
calibrage systématique : mesurer la hauteur de contenu réel (bbox non
transparente) du idle de référence, `scale = CHAR_SCALE * (22 / contentHeight)`
22px = hauteur de référence, donc tous les skins partagent
la même hauteur apparente `CHAR_SCALE * 22 = 39.6px` par construction
(sauf override délibéré, voir les commentaires de Luffy dans
`characters.ts`).

### 5.2 Découverte des assets (`assets/players/characterSprites.ts`)

```ts
import.meta.glob<string>("./*_baked/*.png", { eager: true, query: "?url", import: "default" })
```
+ `FILENAME_RE = /\/([a-z0-9-]+)_baked\/\1_([a-z]+)_([a-z]+)\.png$/` →
`CHARACTER_SPRITE_URLS["<key>-<action>-<face>"]`. Zéro modif requise ici
pour ajouter un personnage, c'est un scan, pas une liste statique.
`Player.static preload(scene)` itère `Object.keys(config.frameSize)` (donc
seulement les faces déclarées) et appelle `scene.load.spritesheet(...)`.

### 5.3 `Player.ts` : un seul chemin pour tous les skins

`this.character = characterOrDefault(registry "sprite")` puis
`this.config = CHARACTERS[this.character]`, jamais null : un skin inconnu
devient `DEFAULT_CHARACTER`. Aucune logique ne dépend d'un nom de
personnage, ajouter une entrée à `characters.ts` suffit.

`animKey(action, dir) = \`${action}-${this.character}-${dir}\``, clé
d'animation Phaser globale (`scene.anims`), enregistrée une fois par
`Player.ensureAnimations()` (lit `frameTotal` de la texture chargée,
donc pas de nombre de frames codé en dur).

**`renderDir()`**, mécanisme pour les skins sans direction complète
(Mordecai/Danny/Luffy/Jenny/Chun-Li : seulement `left`/`right`) :

```ts
private renderDir(): Direction {
  if (!this.config) return this.facingDir;
  if (this.config.frameSize[DIR_TO_FACE[this.facingDir]]) return this.facingDir;
  return this.lastHorizontalDir;   // dernier "left"/"right" affiché
}
```

`facingDir` reste la direction LOGIQUE réelle (lue par `facingDirX/Y` pour
l'attack zone 8-directions, et diffusée telle quelle au réseau),
`renderDir()` n'intervient QUE pour le choix de texture/anim/bodyOffset.
Tous les appels `sprite.anims.play(...)`/`body.setOffset(...)` pour un skin
passent par `renderDir()`, jamais directement par `facingDir`.

### 5.4 `bake_spritesheets.py`

Pipeline (voir docstring du fichier pour le détail) :

1. `strip_checkerboard_background(im)`, si `<2%` de pixels réellement
   transparents (échantillonné), flood-fill BFS depuis les bords à travers
   les pixels "couleur damier" (`_is_checker_color`, tolérance ±10 autour
   de deux teintes de gris) → alpha forcé à 0. Le contour noir du style
   cartoon bloque naturellement la propagation à l'intérieur du personnage.
2. `detect_grid_frames(im)`, détection 2D : bandes de lignes
   (`_find_bands` sur les rangées, `MIN_FRAME_H=15`), PUIS bandes de
   colonnes dans chaque bande de ligne (même fonction, `MIN_FRAME_W=15`).
   Cas classique (une seule bande de ligne) → `row_bands = [(0, h-1)]`
   forcé (hauteur PLEINE du fichier, pas la bbox de contenu, préserve le
   comportement historique dont `characters.ts` de Finn/Jake dépend déjà,
   voir §7). Une vraie grille (plusieurs rangs) découpe chaque rang à sa
   bbox de contenu réelle.
3. Par frame : `body_center_local()` calcule un point d'ancrage horizontal
   centre géométrique par défaut, ou centre de la bbox des "pixels de
   corps" (`is_body_pixel`, exclut le rouge pur, à adapter si l'effet
   d'un futur perso n'est pas rouge) pour `action == "attack"` uniquement
   (évite qu'un swing d'arme asymétrique décale le corps).
4. Canevas partagé par direction : `(max_w, max_h)` = max sur
   idle/walk/attack. Option `--normalize` (flag CLI, PAS par défaut) :
   redimensionne (LANCZOS) walk/attack sur la hauteur médiane de idle si
   les 3 feuilles ne dessinent pas le perso à la même échelle absolue,
   **piège** : compare la hauteur du CANEVAS, pas du corps ; un perso qui
   lève une arme au-dessus de la tête sur l'attaque (Marceline) voit sa
   normalisation faussée par cette hauteur non représentative du corps.
   N'activer qu'après avoir confirmé que le déséquilibre vient bien d'une
   échelle de dessin incohérente, pas d'une pose qui s'étend légitimement
   plus haut/bas.
5. Paste : chaque frame collée à `paste_x = W*i + W/2 - anchor`,
   `paste_y = H - fh` (pieds alignés en bas du canevas partagé).
6. Option downscale (3ᵉ argument CLI, entier) : redimensionne le canevas
   fini en LANCZOS, **ne PAS utiliser** pour un gain de netteté (voir
   §7), seulement pour rapprocher la résolution bakée de la taille
   affichée finale quand le ratio est extrême (>~3×).

CLI : `python3 bake_spritesheets.py <clé> [downscale] [--normalize]`.

---

## 6. Réseau (`network/`)

### 6.1 Modèle d'autorité

Le serveur est la seule autorité : 50 fois par seconde il diffuse l'instantané `world` (joueurs, ennemis, PNJ).
`GameSync` en tient un petit historique par entité et affiche chacune avec 100 ms de retard, interpolée entre deux
instantanés, à un nombre entier de pixels du joueur local (méthode des fantômes, voir `RemotePlayer.update`) : c'est ce
qui évite le tremblement à l'écran. La position du joueur local reste produite par le client (Phaser), mais le serveur
la valide (vitesse, murs) et renvoie `player_correct` si elle est refusée.

### 6.2 Interfaces de synchronisation

Pas de relation d'héritage entre elles, chaque type liste exactement ce
que `GameSync` a besoin d'appeler, et les signatures diffèrent
volontairement (voir le commentaire sur `setPositionFromServer` dans
`GameSync.ts` : un ennemi normal la déclare avec `anim`/`flipX` requis, un
boss avec juste `(x, y)`, TypeScript n'autoriserait pas d'assigner une
méthode à MOINS de paramètres si le type visé les rendait optionnels).

```ts
interface SyncableEnemy {
  id: string; maxHp: number; sprite: Sprite;
  setHpFromServer(hp: number): void;
  setPositionFromServer(x: number, y: number, anim: string | null, flipX: boolean): void;
  flashOnHit(): void;                                 // clignotement quand un joueur le touche
  forceDie(dropType?, x?, y?, fromX?, fromY?): void;      // butin et emplacement tirés par le serveur
}
interface SyncableBoss {
  id: string;
  applyRemoteSpecialAttack(patches: { x: number; y: number; angleDeg: number }[]): void;   // flammes / tornades
}
interface SyncableNpc { id: string; sprite: Sprite; applyServerState(x, y, walking, facing): void; }
interface SyncableBox  { id: string; sprite: Sprite; setPositionFromServer(x: number, y: number): void; }
interface SyncableDrop { id: string; type: ItemType; collect(): boolean; }
```

`applyRemoteSpecialAttack` est générique (nom hérité de `Dragon.fireGroup`) : tout
boss qui diffuse une attaque à zone (souffle de feu, tornades...) l'implémente,
même si le contenu sémantique diffère (`FirePatch` pour Dragon, tornades
pour Angel).

### 6.3 Table des événements socket.io

Le client n'envoie que des **intentions** et sa propre position :

| Émis par le client | Rôle |
|---|---|
| `player_move` | sa position/anim (validée par le serveur ; `player_correct` si refusée) |
| `attack {dx, dy}` | un coup d'épée : le serveur calcule zone, cibles et dégâts |
| `player_attack` | animation du coup chez les autres (edge-triggered) |
| `object_state {id, value}` | « j'actionne ce levier / ce coffre / cette porte à clé / ce Lapras (monter ou descendre) » |
| `cutscene` | « je parle à la princesse » (le serveur exige tout le monde près d'elle) |
| `scene_change` (avec `ack`) | « je franchis cette porte » : le serveur vérifie, répond, et fait suivre la party |
| `box_moved` | caisse poussée (le serveur borne vitesse, murs et distance du pousseur) |
| `request_story_state` / `request_object_states` | « donne-moi le monde de la scène que je viens de construire » |

Et reçoit les **conséquences** : `world` (instantané 50 Hz), `story_state`, `enemy_spawn`, `enemy_update`, `enemy_dead`, `enemy_alert`, `boss_fire`,
`player_hurt` / `player_healed` / `player_correct`, `player_down` / `player_respawn` / `game_over_all`,
`drop_collected`, `object_state`, `key_state`, `mount_state` / `mount_dismount`, `cutscene`, `scene_changed`,
`box_update`, `player_moved` / `player_attacked`, `players_updated` / `player_left`, `match_stats`.

`SocketManager` : singleton, une seule connexion socket.io pour toute
l'app (menu + toutes les scènes), auth via `{ auth: { token } }` au
`connect()`. `GameSync` est instancié PAR scène (créé au premier update,
détruit au `SHUTDOWN`/`DESTROY` de la scène) pour ne pas empiler des
listeners sur un socket qui, lui, survit aux changements de scène.

---

## 7. Pièges déjà rencontrés (à ne pas refaire)

- **Ne jamais lisser (LANCZOS/BOX) un asset destiné à `pixelArt: true`**:
  ça crée des bords semi-transparents que le rendu plus-proche-voisin
  restitue en flou/bavures, pire que le crénelage que ça essayait de
  corriger (testé et retiré sur un ancien skin). Le seul levier légitime pour un
  personnage trop détaillé est d'augmenter son `scale` (accepter qu'il
  soit visuellement plus grand que les autres skins), pas de retoucher
  l'image.
- **Feuilles source avec une marge vide sous les pieds différente entre
  idle/walk/attack** → `bake_spritesheets.py` aligne le bas du CANEVAS
  (pas les pieds eux-mêmes) entre les 3 actions ; un écart de marge se
  traduit par un décalage vertical visible en changeant d'animation (vécu
  sur Luffy : marge 19px/0px/24px → walk affiché ~19px plus bas que idle).
  Vérifier `h - 1 - content_y1` par fichier AVANT de baker un nouveau
  personnage, pas après.
- **Frames "effet seul" détectées comme frames à part entière** : un
  swoosh/étincelle non collé au personnage (colonne transparente entre les
  deux) devient sa propre frame ; comme l'ancrage centre sur les pixels
  "corps" de CETTE frame, le personnage disparaît purement et simplement
  pendant cette frame (vécu sur Chun-Li, coup de pied). Filtrer les bandes
  détectées significativement plus étroites que les poses réelles avant de
  baker.
- **Feuille "attack_left" jouée dans l'ordre inverse de "attack_right"**:
  arrivé 3 fois (Danny, Luffy, Jenny) sur des sheets générées/mirror
  automatiquement : comparer visuellement les deux séquences AVANT de
  baker un perso avec attaque directionnelle claire (pas un mouvement
  cyclique type coup de pied circulaire, où l'inversion n'est pas
  détectable sur images fixes).
- **Clé de personnage avec un caractère hors `[a-z0-9]`** (ex. `"chun-li"`)
  `characterSprites.ts` avait une regex trop stricte
  (`[a-z0-9]+`, sans tiret) qui aurait silencieusement fait échouer toute
  la découverte d'assets. Corrigé (`[a-z0-9-]+`), mais à garder en tête si
  un futur personnage a un nom composé/accentué.

---

## 8. Index rapide par tâche

| Tâche | Où |
|---|---|
| Ajouter un personnage jouable | `assets/players/<clé>/` (6 PNG) → `bake_spritesheets.py <clé>` → `characters.ts` (`CharacterConfig`) → `../types.ts` (`SpriteKey` + `SPRITE_LABELS`) |
| Nouvel ennemi | d'abord son IA côté serveur (`backend/src/sim/entities/enemy.ts`), puis son affichage `entities/enemies/<Nom>.ts` sur le modèle de `Woodman.ts` ; l'ajouter à `DungeonEnemy` et à `createServerEnemy` (`BaseScene.ts`) |
| Nouveau boss | son IA côté serveur ; côté client le modèle `Angel.ts` (effets annoncés par `object_state`) ; implémenter `SyncableBoss`, redéfinir `syncBoss()` dans sa salle |
| Nouveau donjon | `scenes/dungeons/DungeonXScene.ts extends BaseScene` + `maps/dungeonX.json` (Tiled) + l'ajouter à `scene: [...]` dans `config.ts` |
| Nouvel event réseau | `network/types.ts` (payload), `GameSync` (emit + `socket.on` + handler), côté serveur `backend/` (hors de ce dossier) |
| Debug hitboxes | `debug.ts` → `DEBUG = true` |
| Comprendre la synchro | `backend/SIM.md`, `GameSync.ts` (instantanés `world`, intentions) |

# Le jeu "Zeldou" : comment tout ça fonctionne

Ce document explique comment est construit le mini-jeu façon Zelda intégré à
ft_transcendance, sans jargon de programmeur autant que possible. Le but :
que tu puisses ouvrir n'importe quel fichier de `frontend/src/game/` et
comprendre à quoi il sert, même sans savoir coder.

Le jeu est fait avec **Phaser**, une bibliothèque (un "kit d'outils tout
fait") pour créer des jeux 2D qui tournent dans un navigateur web. Phaser
s'occupe des choses de base, afficher des images, détecter les collisions,
jouer des animations, et tout le code de ce dossier vient se brancher
dessus pour créer CE jeu en particulier.

---

## 1. Les grands concepts, en une minute

Trois mots reviennent partout dans ce dossier :

- **Scène** : un "écran"/niveau du jeu. Le village, chaque donjon, la maison
  du joueur sont chacun une scène différente. Une seule scène est active à la
  fois, passer une porte, c'est passer d'une scène à une autre.
- **Sprite** : une image (ou une petite feuille d'images) affichée à
  l'écran, le personnage, un ennemi, un cœur de vie, une pièce...
- **Entité** : un objet du jeu qui a un comportement (se déplacer, attaquer,
  s'ouvrir...), pas juste une image fixe. Le joueur, un ennemi, une porte,
  un coffre sont chacun une "entité".

Le jeu tourne dans le navigateur du joueur ; le serveur (dossier `backend/`,
pas concerné par ce document) ne sert qu'à synchroniser les parties à
plusieurs joueurs et à gérer les comptes, toute la logique de jeu vit ici,
côté navigateur.

---

## 2. Comment le jeu démarre

- **`config.ts`** : la carte d'identité du jeu pour Phaser : taille de
  l'écran de jeu, et surtout la **liste de toutes les scènes** qui existent
  (le village, les 12 donjons, la maison). Le point de départ si tu veux
  savoir "quels niveaux existent".
- **`game-main.tsx`** (à la racine de `src/`, pas dans `game/`), le tout
  premier fichier exécuté à l'ouverture de la page de jeu : vérifie que le
  joueur est connecté, lit le personnage/skin choisis, démarre Phaser.
- **`constants.ts`** : une poignée de réglages globaux (ex. l'échelle
  d'affichage des personnages). Un seul endroit à modifier pour changer
  tout le jeu d'un coup.
- **`debug.ts`** : un interrupteur (`true`/`false`) qui affiche les zones de
  collision (hitbox) en rectangles rouges par-dessus le jeu.
- **`PlayerState.ts`** : la fiche de personnage qui **survit** quand on
  change de scène : points de vie, pièces, clés. Une scène qui se termine
  est détruite, donc ces informations vivent à part plutôt que dans une
  scène en particulier.

---

## 3. Le dossier `game/`, pièce par pièce

```
game/
├── config.ts, constants.ts, debug.ts, PlayerState.ts, characters.ts
├── assets/       toutes les images et sons
├── entities/     ce qui bouge : players/, enemies/, bosses/, npcs/
├── interactive/  le décor interactif (portes, coffres, leviers, caisses, butin...)
├── scenes/       chaque niveau du jeu : village/ (village, maison) et dungeons/ (12 donjons)
├── maps/         les plans des niveaux (exportés depuis l'éditeur Tiled)
├── network/      la synchronisation multijoueur
└── ui/           les éléments d'interface (cœurs de vie, dialogues...)
```

### `assets/` : les images et les sons

Un sous-dossier par catégorie : `players/` (personnages jouables),
`enemies/`, `npc/`, `items/` (pièces, cœurs...), `objects/` (décor
interactif), `effects/` (explosions, tornades...), `maps/` (fond de chaque
donjon), `hud/` (icônes d'interface), `mount/` (la monture), `music/`.

`assets/players/` a un fonctionnement à part, détaillé en section 5, car
c'est celui qu'on modifie le plus souvent (ajout de personnages).

### `entities/` et `interactive/` : tout ce qui a un comportement

Sous-dossiers de `entities/` : `players/` (`Player`, `RemotePlayer`), `enemies/` (ennemis normaux, `BaseEnemy`, `createEnemy`), `bosses/` (`Dragon`, `Angel`, `BaseBoss`), `npcs/` (`NPC`, `Princess`). `networkBody.ts` reste à la racine de `entities/`. Le décor interactif et le butin sont dans `interactive/` (`Door`, `Chest`, `Lever`, `FloorSwitch`, `Box`, `boxResolver`, `Vase`, `Lapras`, `DropItem`).

Une entité, c'est un "modèle" qui sait s'afficher et réagir :
`Player.ts` sait se déplacer/attaquer, `Woodman.ts` sait s'afficher, clignoter
quand il est touché et mourir, `Door.ts` sait s'ouvrir/se fermer. **Le
comportement des ennemis (patrouille, poursuite, dégâts) vit côté serveur**
(`backend/SIM.md`) : le client ne fait qu'afficher ce que le serveur décide.
Une scène (section 4) se contente de **placer** des entités sur la carte.

- **Le joueur** : `Player.ts` (déplacement, attaque, monture, vie, le
  fichier le plus important du dossier), `RemotePlayer.ts` (le "fantôme"
  qui représente un AUTRE joueur en multijoueur, voir section 7).
- **Les PNJ non-hostiles** : `NPC.ts` (habitants du village), `Princess.ts`
  (princesses à secourir), `Lapras.ts` (monture chevauchable).
- **Les ennemis normaux** : `Woodman.ts`, `Bat.ts`, `Arbok.ts`,
  `Electrode.ts`, `Gengar.ts`, `Gyarados.ts`, `Steelix.ts`, `Machamp.ts` :
  tous suivent le **même principe** : un sprite, ses animations, un
  clignotement quand on le touche, une mort (parfois un effet propre :
  explosion, fondu de téléportation, halo d'armure). Leur intelligence
  (patrouille → repère le joueur → poursuite, charge, téléportation...) est
  codée côté serveur. `Woodman.ts` est le plus simple à lire.
- **Les boss** : `Dragon.ts` (Donjon 4) et `Angel.ts` (Donjon 11) : même
  principe que les ennemis normaux ; le client dessine leurs flammes /
  tornades et leur barre de vie à l'écran.
- **Le décor interactif** : `Door.ts` (porte), `Chest.ts` (coffre, touche
  E), `Lever.ts` (levier, touche E), `FloorSwitch.ts` (dalle au sol),
  `Box.ts` (caisse poussable), `Vase.ts` (vase cassable) : chacun ne gère
  que SA propre mécanique (s'ouvrir, se pousser...), c'est la scène qui
  décide ce que ça déclenche (ouvrir telle porte, faire apparaître tel
  ennemi...). `DropItem.ts` gère les objets qui tombent d'un ennemi/coffre
  (et le tirage au sort de ce qui tombe).

### `scenes/` : chaque niveau du jeu

`scenes/dungeons/` contient `BaseScene.ts` et les 12 donjons ; `scenes/village/` contient `MainScene.ts` et `HouseScene.ts`.

Une scène = un fichier. Toutes les scènes de donjon partagent une base
commune (`BaseScene.ts`) qui gère ce qui est identique partout : les
murs, les caisses, les objets qui tombent, la caméra, les touches du
clavier, et la boucle de jeu (lire les touches, envoyer les intentions
au serveur, mettre à jour l'affichage) à chaque image. Chaque `DungeonXScene.ts`
n'écrit donc que ce qui lui est **propre** : quels ennemis à quel endroit,
quelles portes mènent où, quelle mécanique spéciale (interrupteur, boss,
monture...), les 12 donjons suivent tous ce même moule.

- `MainScene.ts` : le village, l'écran central par lequel on entre dans
  chaque donjon.
- `DungeonScene.ts` à `Dungeon12Scene.ts`, les 12 donjons, dans l'ordre de
  progression (les Donjons 4 et 11 contiennent un combat de boss).
- `HouseScene.ts` : la maison du joueur, aussi utilisée comme scène
  d'arrivée automatique après avoir secouru une princesse.

### `maps/` : les plans des niveaux

Chaque `dungeonX.json` (et `village.json`, `house.json`) est le plan d'un
niveau, dessiné avec un logiciel externe appelé **Tiled** (pas dans ce
dépôt) puis exporté ici : murs, points d'apparition des ennemis, portes...
La scène correspondante lit ce fichier et construit le niveau en
conséquence, plutôt que d'avoir tout écrit "en dur" dans le code, modifier
le plan d'un donjon se fait donc dans Tiled, pas dans le code.

`mapUtils.ts` regroupe les petits calculs partagés pour lire ces plans.

### `network/` : le multijoueur

Détaillé en section 7.

### `ui/` : l'interface visible à l'écran

`HUD.ts` (cœurs/pièces/clés en haut de l'écran), `DialogueBox.ts` (boîte de
dialogue), `GameOverScreen.ts` (écran de fin), `BossHealthBar.ts` (barre de
vie de boss), `MinimapData.ts` (données partagées avec la mini-carte,
affichée par une autre partie du site en dehors de Phaser).

---

## 4. Comment une scène de donjon fonctionne, concrètement

1. Le fichier `dungeonX.json` est chargé, il dit où sont les murs, les
   ennemis, les portes, le point de départ du joueur.
2. La scène crée le joueur, les ennemis prévus par le plan, les portes, les
   caisses, etc., chacun est une entité (section 3).
3. À chaque image (60 fois par seconde environ) : les touches du clavier
   sont appliquées au joueur, chaque ennemi "réfléchit", les collisions
   sont vérifiées, l'affichage (HUD, barre de boss...) est mis à jour.
4. Franchir une porte déclenche une transition vers une autre scène (fondu
   au noir, puis la scène suivante démarre à la bonne position).

---

## 5. Les personnages jouables : `characters.ts` et `assets/players/`

C'est la partie du jeu la plus souvent modifiée récemment (ajout de Finn,
Jake, Danny, Luffy, Jenny, Chun-Li...), donc elle mérite une
explication à part.

Tous les personnages ("skins") passent par un système commun décrit ici,
pour qu'ajouter un personnage ne demande JAMAIS de toucher au code de
`Player.ts`, juste des images et une entrée de réglages. Un skin inconnu
devient `DEFAULT_CHARACTER` (Finn).

### Le principe

Pour un personnage (ex. "jenny"), il faut 6 images sources dans
`assets/players/jenny/` :

```
jenny_idle_left.png    jenny_idle_right.png     (personnage immobile)
jenny_walk_left.png    jenny_walk_right.png     (personnage qui court)
jenny_attack_left.png  jenny_attack_right.png   (personnage qui attaque)
```

Chaque image est une bande d'images collées côte à côte (une "feuille de
sprites") : plusieurs poses qui, jouées à la suite, donnent l'animation.
Un personnage n'a besoin de fournir QUE gauche/droite (pas
haut/bas), quand il se déplace vers le haut ou le bas, le jeu garde
simplement le dernier sprite gauche/droite affiché plutôt que de planter.

### L'outil `bake_spritesheets.py` (dans `assets/players/`)

Les images fournies par un artiste ont presque toujours des défauts pour
un moteur de jeu : les poses n'ont pas exactement la même largeur, ne sont
pas alignées les unes sous les autres, etc. Ce script Python règle ça
automatiquement :

1. il repère où commence et où finit chaque pose (en cherchant les zones
   transparentes entre elles) ;
2. il colle toutes les poses de idle/walk/attack d'une même direction sur
   **un seul et même gabarit de taille fixe**, pieds alignés en bas, sans
   ça, le personnage "sauterait" visuellement en changeant d'animation ;
3. il écrit le résultat dans `assets/players/jenny_baked/`, c'est CE
   dossier que le jeu charge réellement, jamais le dossier source.

Utilisation (dans un terminal, depuis `assets/players/`) :
```
python3 bake_spritesheets.py jenny
```

Le script gère aussi tout seul deux cas particuliers déjà rencontrés :
une image sans vraie transparence (un damier gris/blanc dessiné "en dur"
dans l'image au lieu d'un vrai fond transparent), et des poses rangées en
grille (plusieurs rangées) plutôt qu'en une seule bande.

### `characters.ts` : les réglages de chaque personnage

Une fois les images "baked", il faut ajouter une entrée dans `CHARACTERS`
avec :
- `scale` : de combien réduire/agrandir le personnage pour qu'il ait à peu
  près la même taille à l'écran que les autres ;
- `bodySize` / `bodyOffset`, la zone invisible qui sert à détecter les
  collisions (un peu plus petite que le dessin, pour que ça reste juste) ;
- `frameSize` : la taille d'une case de la feuille "baked" (affichée par le
  script à la fin de son exécution, il suffit de recopier) ;
- `frameRate` : la vitesse de chaque animation.

Les commentaires au-dessus de chaque personnage racontent l'historique des
soucis rencontrés (et leur solution) pour CE personnage en particulier,
utile si un problème similaire revient sur le suivant.

### Où le personnage choisi apparaît dans le menu

Pour qu'un nouveau personnage soit sélectionnable, il suffit d'ajouter son
nom dans `src/types.ts` (`SpriteKey` et `SPRITE_LABELS`) : l'écran de choix
(`modals/SpriteSelectModal.tsx`) lit `SPRITE_LABELS`. Une valeur invalide
qui traîne dans le navigateur retombe sur `DEFAULT_CHARACTER` (`characters.ts`).

---

## 6. Les combats, en bref

- **Le joueur** attaque avec l'épée (ou un coup de poing/pied selon le
  skin), une petite zone invisible apparaît brièvement devant lui et fait
  mal à tout ennemi qui la touche.
- **Les ennemis normaux** meurent en quelques coups et laissent parfois
  tomber une pièce ou un cœur (tirés par le serveur, affichés par `DropItem`).
- **Les boss** ont une jauge de vie affichée à l'écran, plusieurs attaques
  tirées au sort, et une brève invincibilité après chaque coup reçu.
- Toucher un ennemi fait perdre un demi-cœur au joueur et le repousse ; c'est
  le serveur qui le décide (`player_hurt`, appliqué par `Player.receiveHit`) ;
  à 0 cœur, l'écran "Game Over" s'affiche.

---

## 7. Le multijoueur : `network/`

- `SocketManager.ts` : ouvre UNE connexion réseau (un "socket") vers le
  serveur à la connexion, réutilisée pour tout le reste de la session.
- `GameSync.ts` : le pont entre cette connexion et la scène Phaser
  actuelle : **envoie** régulièrement la position/action du joueur local,
  et **reçoit** les mêmes informations pour les AUTRES joueurs, appliquées
  aux "fantômes" (`RemotePlayer`) affichés à leur place.

Règle importante : le **serveur** simule le monde (ennemis, boss, PNJ,
butin, portes). Le client lui envoie des intentions (« je frappe par là », « j'actionne ce
levier ») et affiche ce qu'il répond. Tous les joueurs voient donc la même chose.

---

## 8. "Je veux modifier..." : index rapide

| Je veux...                                          | Fichier(s) à regarder |
|-------------------------------------------------------|------------------------|
| Ajouter un personnage jouable                          | `assets/players/`, `bake_spritesheets.py`, `characters.ts`, + `types.ts` (hors `game/`) |
| Changer les PV/dégâts du joueur                        | `entities/players/Player.ts`, `PlayerState.ts` |
| Ajouter/modifier un ennemi                             | `entities/enemies/` (sur le modèle de `Woodman.ts`, le plus simple) |
| Modifier une attaque de boss                           | `entities/bosses/Dragon.ts` ou `Angel.ts` |
| Changer le plan d'un donjon (murs, ennemis, portes)     | le `.json` correspondant dans `maps/` (édité avec Tiled), pas le code |
| Ajouter un donjon                                      | nouveau `DungeonXScene.ts` + son `.json`, puis l'ajouter à la liste dans `config.ts` |
| Changer l'apparence des cœurs/pièces/clés               | `ui/HUD.ts`, `interactive/DropItem.ts`, `assets/items/` |
| Voir les zones de collision à l'écran                   | `debug.ts` (mettre `DEBUG = true`) |
| Comprendre le multijoueur                               | `network/GameSync.ts` |

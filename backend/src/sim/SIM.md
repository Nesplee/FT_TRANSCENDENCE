# SIM.md : la simulation côté serveur

Référence technique de `backend/src/sim/` et de son branchement dans `backend/src/game/`.
Pour **apprendre** le code (architecture, exemples de bout en bout, questions d'évaluation), commencer par [README.md](README.md).
Pour une présentation illustrée, voir `docs/gameplay/gameplay-server-architecture.html` (serveur) et
`docs/gameplay/gameplay-architecture.html` (client).

## Sommaire

1. [En bref](#1-en-bref)
2. [Vocabulaire](#2-vocabulaire)
3. [Architecture](#3-architecture)
4. [Vie d'un monde et boucle](#4-vie-dun-monde-et-boucle)
5. [Protocole](#5-protocole)
6. [Règles du jeu](#6-règles-du-jeu)
7. [Réglages : où changer quoi](#7-réglages--où-changer-quoi)
8. [Recettes](#8-recettes)
9. [Limites connues](#9-limites-connues)

---

## 1. En bref

- Le **serveur est autoritaire**. Il simule les ennemis, les boss, les dégâts, le butin, les objets interactifs et la
  mort. Le client est une **vue** : il envoie des intentions et affiche ce que le serveur annonce.
- Avant, le navigateur de l'hôte faisait tourner l'IA pour toute la party. Ce rôle n'existe plus.
- La simulation avance par pas fixes de **20 ms (50 Hz)**.
- `sim/` est **pur** : pas de Socket.IO, pas de Prisma, pas d'horloge réelle, un aléatoire à graine. Mêmes commandes
  et même graine donnent le même résultat.
- Deux choses restent calculées par le client, sous contrôle du serveur : la **position de son propre joueur** et la
  **poussée des caisses**.

## 2. Vocabulaire

| Mot | Sens |
|---|---|
| **Monde** (`World`) | L'état simulé d'une salle : joueurs, ennemis, butin, zones de danger, PNJ. |
| **Pas** (`step`, tick) | Une avance de 20 ms du monde. |
| **Commande** | Ce qu'un client demande, validé par le monde : `commandMove`, `commandAttack`, `commandBox`, `interact`. |
| **Événement** (`SimEvent`) | Ce que le monde annonce à la fin d'un pas (un ennemi touché, un joueur blessé...). |
| **Instantané** (`WorldSnapshot`) | Les positions de tous les joueurs, ennemis et PNJ, diffusées à chaque pas. |
| **Session** (`SimSession`) | Le monde d'une party pour la salle en cours, plus le nom de cette salle. |
| **Niveau** (`StoryLevel`) | Les règles propres à une salle : portes, interrupteurs, coffres, boss, princesse. |

## 3. Architecture

```
frontend (Phaser)                          backend
  Scene ── GameSync ── socket.io ────────  game/handlers/*          valident les messages
  (affichage)  intentions ↑                      │
               instantanés ↓                     ▼
                                           game/sim/session.ts      horloge 50 Hz, pont réseau ↔ règles
                                                 │  commandes ↓   événements ↑
                                                 ▼
                                           sim/world/World.ts       le monde (pur) ; logique dans world/*/ (voir World.md)
                                             ├─ physics/            grille de collision, corps, formes
                                             ├─ entities/           enemies/ (données + IA), players/, npcs/
                                             └─ story/              level.ts (règles d'une salle), constants.ts (LEVELS),
                                                                    interactive/, enemies/, npcs/ (un fichier par sujet)
```

| Fichier | Rôle |
|---|---|
| `sim/world/World.ts` | Le monde : l'état et l'API publique, `step()`. La logique est dans `world/players/`, `combat/`, `enemies/`, `loot/`, `bosses/`, `boxes/`, `snapshot/` : validation des positions, combat, contacts, zones de danger, ramassage, caisses, instantané. Voir `sim/World.md`. |
| `sim/entities/enemies/` | Ennemis : `constants.ts` (`ENEMY_DEFINITIONS`, réglages), `types.ts`, `enemy.ts` (création, coups reçus), `ai.ts` (`updateEnemyAi`), `extraEnemies.ts`, `bosses.ts`, `phases.ts`, `movement.ts`. |
| `sim/entities/players/player.ts` | Corps et état d'un joueur (`SimPlayer`). |
| `sim/entities/npcs/npc.ts` | Villageois et princesse qui errent. |
| `sim/story/level.ts` | `StoryLevel` : l'état d'une salle lue dans la carte ; méthodes groupées en « Appelé par World » et « Appelé par game/ ». |
| `sim/story/types.ts` | Types du mode histoire : config d'une salle, état des objets. |
| `sim/story/constants.ts` | Constantes (portées, valeurs par défaut) et `LEVELS` : une entrée par salle, dans l'ordre du jeu. |
| `sim/story/interactive/` | Un fichier par objet de la carte : `doors`, `switches`, `levers`, `chests`, `vases`, `boxSpawns`, `mounts`. |
| `sim/story/enemies/enemySpawns.ts`, `npcs/npcSpawns.ts` | Apparition des ennemis depuis la carte ; princesse, villageois et dialogue. |
| `sim/story/utils/utilsMap.ts` | Lecture des objets Tiled (`centeredRect`, `readProperty`) et portée d'interaction (`isNear`). |
| `sim/story/index.ts` | `createStoryWorld(scene, dropRates, flags, partyHasKey)` (tous les paramètres sont obligatoires) : associe une scène à sa carte et crée le monde. |
| `sim/physics/grid.ts` | `CollisionGrid` : murs, eau, obstacles dynamiques, case libre la plus proche. |
| `sim/physics/body.ts` | `Body`, `moveBody()` (déplacement contre les murs). |
| `sim/physics/shapes.ts` | Tests de recouvrement, dont le rectangle tourné (`RotatedRect`) de la zone d'attaque. |
| `sim/world/constants.ts` | Toutes les constantes (cadence, tuile, tolérances, combat, caisses, butin). |
| `sim/world/types.ts` | Le contrat avec `game/` : `SimEvent` et `WorldSnapshot` ; aussi le format des cartes (`MapData`) et les options du monde. |
| `data/maps/*.ts` | Cartes générées (voir `scripts/sim/gen-map-data.js`). |
| `game/sim/session.ts` | L'horloge unique, `dispatch()` (événements → score, stats, messages), `creditHit()`. |

**Règle de dépendance** : `game/` importe `sim/`, jamais l'inverse.

## 4. Vie d'un monde et boucle

### Création et fin

- **Un monde par salle.** `createStorySession()` le crée à chaque entrée dans une salle (handler `scene_change`) et au
  Restart après un game over. `stopSim()` le détruit en sortant.
- Les **PV des joueurs** survivent au changement de salle (`Party.playerHp`). Un joueur à terre arrive mort dans le
  nouveau monde.
- La **maison** et le **village** ont un monde, sans ennemis : la maison ne sert qu'à valider les déplacements et la sortie (`door_1`), la cinématique de la princesse reste scriptée côté client ; le village garde ses PNJ.
- Chaque monde reçoit une graine aléatoire neuve.

### L'horloge (`ensureTicker`)

Un seul `setInterval` pour tout le serveur, réveillé toutes les 10 ms. Il calcule les pas dus depuis l'allumage
(temps écoulé / 20 ms) et joue ceux qui manquent. En cas de retard il rattrape au plus 3 pas et abandonne le reste.

À chaque pas, pour chaque party en jeu (`tickAll`) :

1. `events = world.step()`
2. `dispatch(events)` : score, stats, mort, messages aux clients
3. diffusion de l'instantané `world` en `volatile` (un instantané perdu n'est pas renvoyé)

### Ordre d'un pas (`World.step`)

| # | Étape | Effet |
|---|---|---|
| 1 | budgets | Recharge le budget de déplacement des joueurs et des caisses. |
| 2 | `level.resolveSwitches()` | Interrupteurs : ouvre ou ferme les portes, fait apparaître ennemis et coffres. |
| 3 | PNJ | Villageois et princesse se déplacent. |
| 4 | `moveEnemies()` | IA (`updateEnemyAi`) puis déplacement (`moveBody`) de chaque ennemi, arrêté contre les joueurs (`stopAtPlayers`). |
| 5 | `resolveAttacks()` | Ennemis et vases dans la zone d'un coup en cours. |
| 6 | `resolveContacts()` | Un ennemi qui touche un joueur le blesse. |
| 7 | `resolveBossesSpecial()` | Flammes et tornades blessent, puis expirent. |
| 8 | `collectDrops()` | Un joueur qui touche un butin le ramasse. |

## 5. Protocole

### Client → serveur : des intentions

| Événement | Sens | Vérification |
|---|---|---|
| `player_move {x, y, bx, by, dir, anim}` | ma position | vitesse et murs ; sinon `player_correct` |
| `scene_arrived` | ma scène est construite | ma prochaine position est mon point d'apparition, acceptée telle quelle |
| `attack {dx, dy}` | je frappe dans cette direction | le serveur calcule zone, cibles et dégâts |
| `player_attack {dir}` | animation d'attaque | simple relais aux coéquipiers |
| `object_state {id, value}` | j'agis sur ce levier, coffre, porte à clé, Lapras | distance et état de l'objet |
| `scene_change {scene, data}` (avec `ack`) | je franchis cette porte | porte atteinte et ouverte (`canTransition`) |
| `cutscene` | je parle à la princesse | le joueur et ses coéquipiers vivants sont près d'elle |
| `box_moved {boxId, x, y}` | j'ai poussé cette caisse | bornée par `commandBox` |
| `request_story_state` | donne-moi le monde de la salle | |
| `request_object_states` | donne-moi l'état des objets et des caisses | |
| `request_match_stats`, `request_run_recap` | stats en cours, récap de fin | lecture seule |

### Serveur → clients

| Événement | Contenu |
|---|---|
| `world` | Instantané à 50 Hz : joueurs, ennemis (par index), PNJ. |
| `story_state` | Le monde complet à l'entrée : ennemis, butin au sol, objets, PV, Lapras, dialogue en cours. |
| `enemy_spawn` | Un ennemi apparaît (avec le nom de sa salle). |
| `enemy_update` | PV d'un ennemi touché, origine du coup. |
| `enemy_dead` | Mort d'un ennemi, type et position du butin. |
| `enemy_alert` | Un Electrode vient de repérer un joueur. |
| `boss_fire` | Flammes ou tornades à dessiner. |
| `drop_collected` | Un butin a été ramassé, par qui. |
| `player_hurt`, `player_healed` | Nouveaux PV d'un joueur. |
| `player_correct` | Position refusée : replace-toi ici. |
| `player_down`, `player_respawn`, `game_over_all` | Mort, réapparition, fin pour toute la party. |
| `object_state` | État d'un objet ou d'un effet (`<id>-armor`, `<id>-vanish`, `<id>-flash`, `<id>-dead`, `<id>-revealed`). |
| `key_state` | La party a, ou n'a plus, la clé. |
| `mount_state`, `mount_dismount` | Montée et descente d'un Lapras. |
| `cutscene` | Lance le dialogue de la princesse chez tous. |
| `scene_changed` | Toute la party change de salle. |
| `player_moved`, `player_attacked`, `box_update` | Relais vers les coéquipiers. |
| `match_stats` | Stats de la run ou récap. |

### Points d'attention

- **Arrivée dans une salle.** Le monde est créé au `scene_change`, mais le client est encore en fondu (environ
  300 ms). Tant qu'il n'a pas envoyé `scene_arrived`, ses positions, qui sont celles de l'ancienne salle, sont
  ignorées (`SimPlayer.arrived`).
- **Annonce d'une autre salle.** `enemy_spawn` et `story_state` portent le nom de leur salle. Un client encore dans la
  salle précédente les ignore.
- **Index des ennemis.** L'instantané désigne un ennemi par son index de session (`idx`, donné dans `enemy_spawn`),
  pas par son identifiant texte, pour rester compact.

## 6. Règles du jeu

### 6.1 Déplacement du joueur (tolérances)

Le serveur ne déplace pas le joueur, il vérifie la position déclarée (`World.commandMove`).

- **Budget de déplacement.** Chaque joueur a un « porte-monnaie » de pixels. Il gagne `MOVE_REFILL_PX_S` (200 px/s,
  la marche est à 150), ne dépasse jamais `MOVE_MAX_PX` (75 px, 0,5 s de marche) et paie la distance de chaque
  position acceptée. Une position est refusée si sa distance dépasse le budget.
- **Pourquoi un budget.** Les messages arrivent groupés ou en retard. Un budget ne dépend pas de l'instant
  d'arrivée : pendant un lag court, il se remplit, puis paie les messages qui arrivent d'un coup.
- **Les rythmes.** Chaque action a sa propre cadence :

  | Action | Qui | Toutes les… | Combien |
  |---|---|---|---|
  | Avancer | client | 16,7 ms (une image, 60/s) | +2,5 px (150 px/s ÷ 60) |
  | Envoyer sa position | client | 50 ms (`EMIT_INTERVAL_MS`, `GameSync.ts`) | la position actuelle, 7,5 px plus loin |
  | Remplir le budget | serveur | 20 ms (un pas de simulation) | +4 px, plafonné à 75 (`refillPlayerBudgets`) |
  | Vérifier la position | serveur | à chaque `player_move` reçu | refus si distance > budget, sinon budget − distance (`commandMove`) |

- **Exemple : les 100 premières ms d'un joueur qui marche tout droit.**

- Client: 60 Herz = 16.7ms, Socket: 20 Herz = 50ms, Serveur: 50 Herz = 20ms

  | Temps | Client | Serveur | Budget |
  |---|---|---|---|
  | 0 ms | position 0 | | 75 |
  | 16,7 ms | avance → 2,5 px | | 75 |
  | 20 ms | | remplit +4 → plafonné | 75 |
  | 33,3 ms | avance → 5 px | | 75 |
  | 40 ms | | remplit +4 → plafonné | 75 |
  | 50 ms | avance → 7,5 px, **envoie 7,5** | reçoit : 7,5 ≤ 75, accepté, −7,5 | 67,5 |
  | 60 ms | | remplit +4 | 71,5 |
  | 66,7 ms | avance → 10 px | | 71,5 |
  | 80 ms | | remplit +4 → plafonné | 75 |
  | 83,3 ms | avance → 12,5 px | | 75 |
  | 100 ms | avance → 15 px, **envoie 15** | remplit (plafonné) ; reçoit : 15 − 7,5 = 7,5 ≤ 75, accepté, −7,5 | 67,5 |

  Le budget oscille entre 67,5 et 75 : le joueur dépense 7,5 px toutes les 50 ms et en regagne 10. Un tricheur à
  300 px/s dépense 15 px pour 10 regagnés, perd 5 px par message, et il est refusé au bout d'environ 0,65 s. Dans la
  réalité, chaque message arrive quelques ms après son envoi : la réserve de 75 px absorbe ce retard.
- **Murs.** Un trajet est refusé s'il passe par le **centre** d'une tuile pleine (`crossesWall`). Le test porte sur le
  centre et non sur la hitbox : sinon un joueur qui longe un mur serait sans cesse recalé.
- **Refus.** `player_correct` renvoie la dernière position valide.
- **Quelle position.** Le client envoie le centre de son **corps physique** (`bx`, `by`). C'est lui qui touche,
  ramasse et franchit les portes. `x`, `y` (le sprite) ne servent qu'à afficher le joueur chez les autres. Les
  corrections du serveur sont en coordonnées de corps.

### 6.2 Attaque du joueur

- `commandAttack` est ignoré tant que le coup précédent n'est pas fini (`attackMs`, 400 ms).
- La zone est un **rectangle orienté** dans la direction du coup : centré 27,5 px devant le corps, 28,25 px de
  profondeur, 25 px de large. Calcul : côté de base 25 × `ZONE_SLACK` 1,25, largeur à 80 % (`ZONE_WIDTH_RATIO`),
  3 px de portée en moins (`ZONE_REACH_CUT`).
- Un ennemi est touché **une fois par coup** (`dontHitTwice`) et perd **1 PV**.
- Un ennemi invulnérable ignore le coup : ni PV, ni recul, ni score (`isInvulnerable`, dans `entities/enemies/enemy.ts`).
- La même zone brise les vases (`level.onAttack`).

### 6.3 Dégâts subis

- Sources : contact d'un ennemi, explosion d'un Electrode, frappe de réapparition (Gengar, Ange), flamme, tornade.
- Toujours **un demi-cœur** (les PV sont en demi-cœurs : 6 = 3 cœurs), puis **960 ms d'invincibilité**.
- Un ennemi disparu, caché ou en cours de réapparition ne blesse pas au contact.
- À 0 PV : événement `player_dead`, traité par `game/party/death.ts`.

### 6.4 Ennemis

Tous visent le joueur vivant le plus proche. Un coup reçu donne un recul et un étourdissement.

| Ennemi | Réveil | Comportement | Catégorie |
|---|---|---|---|
| Woodman | 120 px | Dort, puis poursuit en glissant le long des murs. | 1 |
| Bat, Arbok | 120 px | Patrouillent, puis poursuivent sans lâcher. | 2 |
| Gyarados | 130 px | Patrouille ou erre, puis poursuit. Confiné à l'eau. | 3 |
| Electrode | 110 px | Erre ; s'arrête à l'approche d'un joueur (alerte) et explose 700 ms après, rayon 80 px. Pas de dégâts au contact. | 3 |
| Machamp | 130 px | Poursuit et charge toutes les 1,5 s (350 ms à 260 px/s), invulnérable pendant la charge. | 4 |
| Gengar | 100 px | Disparaît (400 ms), reste caché (250 ms), réapparaît 44 px dans le dos du joueur, frappe (rayon 28 px), poursuit 1,8 s. | 4 |
| Steelix | 170 px | Poursuit, charge toutes les 1,5 à 4,5 s, armure de 4 s toutes les 8 s. | 5 |
| Dragon | 380 px | Poursuit, charge toutes les 5 à 9 s, 3 flammes toutes les 7,5 s (20 s au sol). 650 ms d'invulnérabilité entre deux coups. | 6 |
| Ange | 600 px | Toutes les 1,3 à 3,8 s : charge, téléportation dans le dos, ou 10 tornades (18 s au sol). Vulnérable seulement en poursuite. | 6 |

États possibles (`EnemyState`) : `sleeping`, `patrol`, `chase`, `dashing`, `alert`, `vanishing`, `hidden`,
`appearing`, `tornado`.

### 6.5 Butin

- **Ennemi normal** : tirage à sa mort, 30 % cœur, 35 % pièce, 35 % rien (`DROP_RATES`).
- **Boss** : un anneau de `numberItem` objets à 40 px. Le client le recrée avec les mêmes identifiants.
- **Coffre, vase** : nombre et type fixés par la carte.
- **Ramassage** : le premier joueur vivant dont le corps recouvre l'objet. Un cœur ne soigne que si le joueur n'est
  pas au maximum.
- **Clé** : ressource partagée de la party.

### 6.6 Objets des donjons

| Objet | Règle |
|---|---|
| `switch` | Enfoncé par un joueur vivant ou une caisse. Ouvre une porte pendant la pression, ou fait apparaître une fois des ennemis ou un coffre. |
| `door_switch` | Mur, sauf pendant que son interrupteur est enfoncé. |
| `barred_door` + `lever` | Mur jusqu'à ce qu'un joueur proche actionne le levier. Définitif. |
| `door_key` | S'ouvre avec la clé de la party, qu'elle consomme. |
| `chest` | Ouvert par un joueur proche ; lâche son butin. |
| `chest_gold` | Apparaît quand tous les Steelix sont morts ; contient la clé. |
| `vase` | Brisé par la zone d'attaque ; lâche son butin. |
| portes de boss | Murées jusqu'à la mort du boss. |
| Lapras | Monture du donjon 7 : le joueur nage tant qu'il est en selle. |
| princesse | Le dialogue exige que tous les joueurs vivants soient près d'elle ; il ouvre la sortie. |

### 6.7 Mort et réapparition

- Un joueur mort reste spectateur 30 s (`RESPAWN_DELAY_MS`), y compris à travers un changement de salle ou un F5
  (`Party.respawnTimeByUser`).
- Il réapparaît sur un coéquipier vivant, PV pleins. Mort en selle : au point d'apparition de la salle.
- Plus personne en vie : `finishMatch('WIPED')`. Le Restart repart d'un monde neuf.

### 6.8 Caisses

Toujours poussées par les clients ; le serveur ne simule pas leur physique. Il borne chaque déplacement
(`commandBox`) : 300 px/s, plafond de 120 px, pas dans un mur, pousseur à 110 px au plus. Sinon l'émetteur est recalé
(`box_update`). Les ennemis ne traversent pas les caisses.

### 6.9 Hitbox des ennemis

Le serveur juge coups et contacts sur la hitbox que le joueur voit. `EnemyStats.hitboxOffsetY` donne le décalage vertical
entre le centre du sprite et le corps affiché par le client.

## 7. Réglages : où changer quoi

| Quoi | Où |
|---|---|
| Taille, recul, étourdissement, portée de réveil, catégorie d'un ennemi | `ENEMY_DEFINITIONS` dans `sim/entities/enemies/constants.ts` |
| PV, vitesse, butin d'un ennemi ou d'un boss | propriétés de son point d'apparition dans la carte Tiled, puis `gen-map-data.js` |
| Charges du Machamp et du Steelix, armure, explosion de l'Electrode | `sim/entities/enemies/constants.ts` |
| Gengar, Dragon, Ange (réapparition, flammes, tornades) | `sim/entities/enemies/constants.ts` |
| Durée de vie des flammes (20 s) et des tornades (18 s) | `SPECIAL_ATTACK_SPEC` dans `sim/world/constants.ts`, et `FIRE_LIFE_MS` / `TORNADO_LIFE_MS` côté client |
| Zone d'attaque du joueur | `STORY_COMBAT`, `ZONE_SLACK`, `ZONE_WIDTH_RATIO`, `ZONE_REACH_CUT` dans `sim/world/constants.ts` ; dessin de contrôle dans `BaseScene.drawAttackZone` |
| Tolérance de vitesse | `MOVE_REFILL_PX_S`, `MOVE_MAX_PX` dans `sim/world/constants.ts` |
| Invincibilité après un coup | `INVINCIBLE_MS` dans `sim/world/constants.ts` |
| Vitesse du joueur | `WALK_SPEED` dans `movement.ts` côté client (le serveur la borne par `MOVE_REFILL_PX_S`) |
| Chances de butin, délai de respawn | `DROP_RATES`, `RESPAWN_DELAY_MS` dans `game/constants.ts` |
| Portes, conditions de passage, boss d'une salle | `LEVELS` dans `sim/story/constants.ts` |
| Points par coup | `creditHit` dans `game/sim/session.ts`, barème dans `api/stats/score.ts` |

## 8. Recettes

### Après toute modification d'une carte

```
node backend/scripts/sim/gen-map-data.js
```

Le serveur ne lit pas les JSON de `frontend/src/game/maps/` : il lit `backend/src/data/maps/*.ts`, générés par ce
script. Sans cela, le client et le serveur ne voient plus la même salle.

### Ajouter une salle

1. Dessiner la carte dans Tiled et l'exporter en JSON.
2. Créer la scène côté client et l'enregistrer dans `frontend/src/game/config.ts`.
3. Ajouter la carte à `TARGETS` dans `gen-map-data.js`, puis lancer le script.
4. Ajouter la scène à `MAP_NAME_BY_SCENE` (`sim/story/index.ts`) et à `LEVELS` (`sim/story/constants.ts`) : la liste
   des scènes acceptées par `scene_change` (`SIMULATED_SCENES`) en est tirée.

### Ajouter un ennemi

1. Ajouter son nom à `EnemyKind` (`sim/world/types.ts`) et à `SIMULATED_KINDS` (`sim/story/constants.ts`).
2. Ajouter sa ligne à `ENEMY_DEFINITIONS` (`entities/enemies/constants.ts`) et son comportement dans `updateEnemyAi` (`entities/enemies/ai.ts`, ou `extraEnemies.ts`).
3. Côté client : une classe d'affichage dans `entities/` et un cas dans `BaseScene.createServerEnemy`.

### En cas de désaccord entre client et serveur, vérifier d'abord

- `gen-map-data.js` a-t-il été relancé ?
- La hitbox de l'ennemi : `ENEMY_DEFINITIONS` (taille, `hitboxOffsetY`) correspond-elle au corps Phaser du client ?
- Passer `DEBUG` à `true` (`frontend/src/game/debug.ts`) pour voir les hitbox et la zone d'attaque du serveur.

## 9. Limites connues

- **Direction de regard.** Le serveur ne connaît que les 4 directions envoyées par `player_move` (le client en a 8).
  En diagonale, la réapparition du Gengar et de l'Ange est légèrement décalée.
- **Comportements d'origine conservés.** Le Machamp est insensible pendant sa charge. Le Steelix ne fait pas avancer
  ses minuteries pendant la charge. L'Electrode explose aussi quand on le tue à l'épée.
- **Recul.** Le recul visible d'un ennemi touché vient seulement des positions du serveur.
- **Ange.** Son invincibilité pendant les tornades se voit par une teinte bleutée (`<id>-flash`), à la place de
  l'ancien clignotement blanc. L'attaque `light` listée dans la carte n'est pas implémentée.
- **Caisses.** Un client modifié peut encore pousser une caisse à 2x la vitesse de marche là où un joueur légitime ne le
  pourrait pas.

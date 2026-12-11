# BaseScene

`BaseScene` est la classe mère de toutes les scènes de jeu (village, maison, donjons). Elle contient ce qui est identique dans chaque scène : le joueur, les murs, la caméra, le lien avec le serveur, les ennemis, le butin, les changements de salle et la mort.

Chaque salle n'ajoute que ce qui lui est propre : sa carte, ses portes, ses coffres, ses interrupteurs ou sa cinématique.

**Cette scène est une vue.** Le serveur décide des PV, des ennemis, du butin et des objets interactifs. Le client affiche le résultat et n'envoie que des intentions, comme « je frappe dans cette direction ».

## Ce que la carte décide

Ces règles sont les mêmes que celles du serveur (`backend/src/sim/story/level.ts`), donc il n'y a pas de nom en dur à maintenir :

| Sujet | Règle |
|---|---|
| Point de spawn | Le premier objet du layer `PlayerSpawn`, son nom n'a pas d'importance (sauf dans `HouseScene`, qui en a deux) |
| Arrivée par une porte | À côté de cette porte (`spawnBesideDoor`), pour ne pas retomber dans sa zone de sortie |
| Coffres présents au départ | Tous les objets de type `chest`, sauf ceux qu'un interrupteur révèle |
| Coffre révélé par un interrupteur | Le nom d'un coffre dans sa propriété `target`, sinon `target_2` |
| Portes | `DOOR_TARGETS` (et `SWITCH_DOOR_TARGETS` pour les portes à interrupteur) associent le nom d'une porte à sa destination |
| Coffre doré, porte de la maison | Trouvés par leur type (`chest_gold`, `door`), car il n'y en a qu'un |

## Qui en hérite

| Scène | Hérite de `BaseScene` ? | Remarque |
|---|---|---|
| `DungeonScene`, `Dungeon2Scene` à `Dungeon12Scene` | Oui | `Dungeon5` et `Dungeon12` figent le joueur pendant leur cinématique (`isPlayerFrozen`) |
| `HouseScene` | Oui | Fige aussi le joueur pendant sa cinématique (`isPlayerFrozen`) |
| `MainScene` (le village) | Oui | Redéfinit `init`, `preload`, `create`, `setupCamera` et quelques points marqués « Divergence village (à trancher) » (voir `TEST.md` §6) |

## Ce que contient la classe

| # | Section | Fonctions | Rôle métier |
|---|---|---|---|
| 1 | Cycle de vie | `init`, `update`, `onUpdate`, `isPlayerFrozen` | Remet la salle à zéro et fait tourner chaque image |
| 2 | Construction de la salle | `preloadCommon`, `createBackground`, `buildWalls`, `spawnAtMapObject`, `spawnBesideDoor`, `createPlayerAndHud`, `setupCamera`, `setupInput` | Charge les images communes, pose le fond, les murs, le spawn, le joueur, le HUD, la caméra et le clavier |
| 3 | Liaison avec le serveur | `updateMultiplayer`, `onObjectState`, `syncBoss`, `extraSyncOptions`, `onRemoteCutscene` | Crée `GameSync`, applique les PV envoyés par le serveur, gère le retour après F5 et les options propres à une salle |
| 4 | Monde du serveur | `createServerEnemy`, `applyStoryState`, `onStoryStateApplied` | Affiche les ennemis et l'état annoncés par le serveur (fabrication dans `entities/enemies/createEnemy.ts`) |
| 5 | Caisses et coffres | `addBoxes`, `addBoxColliders`, `addChests`, `addChestByName`, `checkChestInteraction` | Appelle `interactive/Box.ts` et `interactive/Chest.ts`, qui contiennent la logique |
| 6 | Butin et pièces | `spawnSpecificDrop`, `spawnBossLoot`, `setRunCoins` | Affiche le butin sans doublon et met à jour les pièces |
| 7 | Changements de salle | `addDoorTransitions`, `addSwitchDoorTransitions`, `checkExitZone`, `startSceneTransition`, `runTransition` | Branche les portes (zones dans `interactive/Door.ts`), demande l'accord du serveur, fait le fondu et change de scène |
| 8 | Mort | `triggerGameOver`, `enterDownState`, `updateDownHud`, `respawnLocalPlayer`, `shouldRespawnAtSpawn`, `onForceRespawnCleanup`, `clearDownState`, `showGameOverScreen` | Gère la mort, le mode spectateur, le respawn et le game over |
| 9 | Messages | `flashHint` | Affiche un message temporaire à l'écran |

## Ce qui se passe à chaque image

`update()` exécute ces étapes dans l'ordre :

1. S'arrête si la partie est finie (`isGameOver`).
2. Lit le clavier, sauf si le joueur est à terre (`isDown`) ou figé par une cinématique (`isPlayerFrozen`).
3. Met à jour le HUD ou le compte à rebours du spectateur (`updateDownHud`).
4. Met à jour la minimap.
5. Exécute la logique propre à la salle (`onUpdate`).
6. Communique avec le serveur (`updateMultiplayer`).

> Aucune scène ne redéfinit `update()`. Une salle à cinématique (`Dungeon5Scene`, `Dungeon12Scene`, `HouseScene`) redéfinit `isPlayerFrozen()` pour bloquer le clavier et joue sa cinématique dans `onUpdate()`.

## Ce qu'une salle peut personnaliser

| Fonction | Sert à | Utilisée par |
|---|---|---|
| `onUpdate` | Logique de la salle à chaque image (obligatoire) | Toutes |
| `syncBoss` | Donner le boss de la salle au serveur | `Dungeon4`, `Dungeon11` |
| `extraSyncOptions` | Ajouter des callbacks réseau | `Dungeon5`, `Dungeon7`, `Dungeon12` |
| `onStoryStateApplied` | Reprendre un état propre à la salle | `Dungeon5`, `Dungeon7`, `Dungeon12` |
| `onRemoteCutscene` | Jouer une cinématique lancée par un autre joueur | `Dungeon5`, `Dungeon12` |
| `shouldRespawnAtSpawn`, `onForceRespawnCleanup` | Adapter le respawn | `Dungeon7` |

## Ce qui se trouve ailleurs

| Sujet | Fichier |
|---|---|
| Logique des caisses | `interactive/Box.ts`, `interactive/boxResolver.ts` |
| Coffres, vases, leviers, interrupteurs, portes et leurs zones de sortie | `interactive/Chest.ts`, `Vase.ts`, `Lever.ts`, `FloorSwitch.ts`, `Door.ts` |
| Fabrication des ennemis | `entities/enemies/createEnemy.ts` |
| Panneau de stats (touche H) | `ui/MatchStatsScreen.ts` |
| Zone d'attaque en mode debug | `debug.ts` |
| Murs, position du spawn, zones d'objets, lecture d'un boss dans la carte | `maps/mapUtils.ts` |
| Communication avec le serveur | `network/GameSync.ts` |

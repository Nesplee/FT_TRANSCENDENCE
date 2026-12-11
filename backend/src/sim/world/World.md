# `World` : le monde simulé d'une salle

`world/World.ts` est le monde d'**une** salle du mode histoire, côté serveur. C'est lui qui **fait autorité** : les clients déclarent (« je suis ici », « je frappe », « je pousse cette caisse »), le monde valide ou corrige, puis produit des événements. Il ne connaît ni le réseau ni la base de données.

## Ce qu'il valide, ce qu'il produit

| Entrée (commande d'un client) | Validation | Sortie |
|---|---|---|
| `commandMove` | Budget de déplacement, pas hors carte, pas à travers un mur | `player_correct` si refusé |
| `commandAttack` | Joueur vivant, coup précédent fini ; direction normalisée | Aucune tout de suite : le coup est résolu au `step()` suivant |
| `commandBox` | Joueur vivant et proche, caisse connue, vitesse bornée, pas dans un mur | `true` / `false` |
| `respawnPlayer`, `playerArrived`, `addPlayer` | Appelés par `game/` (pas par un message client direct) | État du joueur |

Le monde produit des **événements** (`SimEvent`, rendus par `step()`) et un **snapshot** compact (`snapshot()`), voir `world/types.ts` : c'est le contrat réseau, ses noms de champs ne changent pas.

## Comment `game/` le pilote

1. `game/sim/session.ts` crée le monde (`createStoryWorld`, dans `story/index.ts`).
2. Les handlers de `game/` appellent les commandes à la réception des messages.
3. Une horloge à 50 Hz appelle `step()` : le monde avance de `DT_MS` (20 ms) de temps **simulé** (jamais l'horloge murale).
4. `game/` diffuse les événements rendus par `step()` et le `snapshot()`.

Le hasard (butin, errance, attaques des boss) est tiré par le serveur avec `Math.random()`.

## L'ordre de `step()`

| # | Étape | Pourquoi à cette place |
|---|---|---|
| 1 | `now`, `tick` avancent | Tout ce qui suit lit le temps du pas courant |
| 2 | `refillBoxBudgets`, puis `refillPlayerBudgets` | Les commandes du pas suivant disposent d'un budget à jour |
| 3 | `level.resolveSwitches()` | Portes et ennemis révélés avant que les ennemis ne bougent |
| 4 | PNJ (`stepNpc`) | Ils errent avant les ennemis, indépendamment des joueurs |
| 5 | `moveEnemies` | IA puis déplacement, arrêté par les murs et les joueurs (on **déplace d'abord**) |
| 6 | `resolveAttacks` | Les coups touchent les ennemis tels qu'ils sont APRÈS leur déplacement |
| 7 | `resolveContacts` | Les ennemis blessent les joueurs |
| 8 | `resolveBossesSpecial` | Flammes et tornades blessent, ou expirent |
| 9 | `collectDrops` | Un butin tombé à l'étape 6 peut être ramassé au même pas |

Changer cet ordre change les événements produits : à ne faire qu'en connaissance de cause.

## Architecture de `world/`

La classe `World` garde l'état et l'API publique ; chaque sujet est un fichier de fonctions qui prennent `world` en premier paramètre.

| Fichier | Contenu |
|---|---|
| `World.ts` | État, constructeur, `storeEvent`, `step()`, méthodes publiques qui délèguent |
| `constants.ts` | Toutes les constantes, par sections (cadence, combat, tolérances, caisses, butin, boss) |
| `types.ts` | `MapData`, `SimEvent`, `WorldSnapshot`, `WorldOptions`, `Drop`, `SpecialAttack` |
| `players/playerLifecycle.ts` | `commandMove`, `respawnPlayer`, budget des joueurs, `hurtPlayer`, `hurtPlayersInExplosion` |
| `combat/combat.ts` | `commandAttack`, `resolveAttacks`, `hitEnemy`, `resolveContacts` |
| `enemies/enemyLifecycle.ts` | `spawnEnemy`, `moveEnemies` (construit l'`AiContext`), placement, collisions, `killEnemy` |
| `loot/loot.ts` | `addDrops`, `dropBossLoot`, `dropEnemyLoot`, `rollDrop`, `collectDrops` |
| `bosses/specialAttacks.ts` | Flammes et tornades : création, dégâts, expiration, retrait à la mort du boss |
| `boxes/boxMovement.ts` | `setBox`, `commandBox`, `boxAt`, budget des caisses |
| `snapshot/snapshot.ts` | `snapshot()` |

Les champs `boxBudget`, `specialAttackSequence`, `nextEnemyIndex` et `dropRates` de `World` sont publics mais **réservés à `world/`**. `pendingEvents` reste privé : on passe par `storeEvent`.

## Où se branchent les autres dossiers

| Dossier | Rôle vis-à-vis du monde |
|---|---|
| `story/` | `StoryLevel` est créé via `WorldOptions.level` une fois le monde prêt. Le monde l'appelle : `resolveSwitches()` (chaque pas), `onAttack(zone)` (vases), `onEnemyDead(enemy)` (porte du boss, coffre du dernier steelix), `onMountPlayerDead(player)` (monture). `story/` utilise en retour `storeEvent`, `grid`, `drops` (via `addDrops`), `spawnEnemy`, `addNpc`, `setBox` |
| `physics/` | Grille de collision, corps (`moveBody`) et formes : aucune connaissance du monde |
| `entities/` | État et règles d'un ennemi / joueur / PNJ : IA (`updateEnemyAi`, qui n'accède au monde que par l'`AiContext`), `isInvulnerable`, `knockBack` |

## Où modifier quoi

| Je veux... | Je modifie |
|---|---|
| Ajouter une constante | `world/constants.ts`, dans la bonne section ; l'importer là où elle sert |
| Ajouter un type d'événement | L'union `SimEvent` dans `world/types.ts` (avec un commentaire), l'émettre par `world.storeEvent(...)`, puis le traiter dans `game/sim/session.ts` (`dispatch`) **et** côté client |
| Ajouter une commande | Une fonction `commandXxx(world, ...)` dans le fichier du sujet, une méthode qui délègue dans `World.ts`, puis l'appel depuis `game/handlers/` |
| Ajouter une étape à `step()` | Une fonction `resolveXxx(world)` dans son sujet, appelée dans `World.step()` **à la bonne place** (voir le tableau ci-dessus) |
| Changer une règle d'ennemi (invulnérabilité, IA) | `entities/enemies/` (`enemy.ts` invulnérabilité, `ai.ts` IA) |
| Changer le butin | `world/loot/loot.ts` (et les taux : `DROP_RATES` dans `game/constants.ts`) |

Après tout changement, rejouer un scénario avant / après et comparer les événements (voir `TEST.md`) : le serveur n'a pas de test automatique.

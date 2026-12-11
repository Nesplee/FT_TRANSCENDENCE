/**
 * File: BaseScene.ts
 *
 * Role: classe de base de toutes les scènes de jeu : le village (MainScene), la maison (HouseScene) et les donjons
 * (DungeonScene, Dungeon2 à 12).
 *
 * Le SERVEUR simule le monde (voir backend/SIM.md) : cette scène n'est qu'une vue. Le client n'envoie que des
 * intentions ; PV, ennemis, butin, interrupteurs, leviers et coffres sont décidés par le serveur.
 * Structure détaillée : scenes/BASE.md.
 */

import Phaser from "phaser";
import { Player }             from "../entities/players/Player";
import { Box }                from "../interactive/Box";
import { Chest }              from "../interactive/Chest";
import { Door, type DoorTargets } from "../interactive/Door";
import type { BaseBoss } from "../entities/bosses/BaseBoss";
import { createEnemy, type DungeonEnemy } from "../entities/enemies/createEnemy";
import { DropItem, type ItemType } from "../interactive/DropItem";
import { HUD }                from "../ui/HUD";
import { GameOverScreen }     from "../ui/GameOverScreen";
import { leaveParty }         from "../network/leaveParty";
import { MatchStatsScreen }   from "../ui/MatchStatsScreen";
import { playerState }        from "../PlayerState";
import { DEBUG }              from "../constants";
import { drawAttackZone }     from "../debug";
import { GameSync } from "../network/GameSync";
import type { EnemySpawnPayload, GameSyncOptions, MultiplayerRegistryData } from "../network/syncTypes";
import type { MatchStatsPayload, StoryStatePayload } from "../network/types";
import {
    MAP_W, MAP_H, COLS, ROWS,
    type TiledLayer,
    besideDoorPos, buildCollisionWalls, getTileData, playerSpawnPos,
} from "../maps/mapUtils";
import { minimapInit, minimapUpdate } from "../ui/MinimapData";
import { ParchmentBox }       from "../ui/ParchmentBox";
import { tutorialPages, tutorialHintKey } from "../ui/tutorial";
import { isTouchDevice } from "../../lib/device";
import type { Direction } from "../characters/characters";

export type { DoorTargets };

// Attente d'un joueur à terre avant son respawn, en miroir de RESPAWN_DELAY_MS côté serveur. Sert UNIQUEMENT au compte à
// rebours affiché, calculé avec l'horloge locale car celle du serveur peut être décalée : le vrai respawn vient du serveur.
const RESPAWN_DELAY_MS = 30_000;   // ↔ serveur RESPAWN_DELAY_MS (backend/src/game/constants.ts)
// Attente avant de redemander au serveur une porte qu'il vient de refuser (voir startSceneTransition).
const REFUSED_DOOR_RETRY_MS = 400;

export abstract class BaseScene extends Phaser.Scene {

    // Objets de la salle
    protected player!: Player;
    protected boxes:   Box[]                = [];
    protected drops:   DropItem[]           = [];
    protected chests:  Chest[]              = [];
    protected enemies: DungeonEnemy[] = []; //une entrée = 1 ennemi
    // Sprites des ennemis ET du boss contre lesquels le joueur bute (voir collidePlayerWithEnemies).
    private solidEnemies: Phaser.Physics.Arcade.Sprite[] = [];
    protected hud!:    HUD;
    protected spawnX        = 0;
    protected spawnY        = 0;

    // Clavier
    protected cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
    protected wasd!: {
        up:    Phaser.Input.Keyboard.Key;
        down:  Phaser.Input.Keyboard.Key;
        left:  Phaser.Input.Keyboard.Key;
        right: Phaser.Input.Keyboard.Key;
    };

    protected spaceKey!:    Phaser.Input.Keyboard.Key;
    // Touche E : actionner un objet, parler, avancer un dialogue (créée dans setupInput).
    protected actionKey!:   Phaser.Input.Keyboard.Key;

    // Lien avec le serveur
    protected multiplayerSync?: GameSync;

    // Panneau de stats du match en cours, ouvert/fermé à la touche 'h' (voir MatchStatsScreen).
    private matchStatsScreen = new MatchStatsScreen(this, {
        getMultiplayerSync:     () => this.multiplayerSync,
        isSoloParty:            () => this.isSoloParty(),
        setSpectateTextVisible: visible => this.spectateText?.setVisible(visible),
    });

    protected transitioning = false;
    // Faux au village : pas de monde simulé à demander (voir connectToServer).
    protected syncServerWorld = true;

    // Fin réelle de la partie pour tout le monde.
    protected isGameOver    = false;
    // CE joueur est mort, mais au moins un coéquipier est encore en vie (voir triggerGameOver).
    protected isDown        = false;

    // Taille du monde de CETTE scène (voir setupCamera), utilisée pour cadrer toute la map pendant isDown.
    private worldW = MAP_W;
    private worldH = MAP_H;

    // Texte affiché pendant isDown, voir enterDownState.
    private spectateText?: Phaser.GameObjects.Text;
    // Heure LOCALE du respawn prévu, voir RESPAWN_DELAY_MS.
    private spectateDeadlineAt?: number;

    // Temps de respawn restant d'un joueur rechargé alors qu'il était à terre (voir game-main 'rejoinDead').
    private rejoinRespawnMs?: number;
    // Vrai quand cette scène démarre avec un joueur déjà à terre (voir init).
    private enterDownOnStart = false;

    private hintText?: Phaser.GameObjects.Text;
    private tutorial?: ParchmentBox;


    // ── 1. Cycle de vie de la scène ──────────────────────────────────────────

    init(): void {
        this.isGameOver         = false;
        this.isDown             = false;
        this.tutorial           = undefined;
        this.spectateText       = undefined;
        this.spectateDeadlineAt = undefined;
        this.transitioning      = false;
        // Arrivé à terre depuis la salle précédente (voir runTransition) : on y reste spectateur. Lu ICI et pas dans
        // update : pendant le fondu, l'ANCIENNE scène tourne encore et consommerait ce marqueur avant nous.
        const carried = this.game.registry.get("carriedDown") as number | undefined;
        this.game.registry.set("carriedDown", undefined);
        this.enterDownOnStart = carried !== undefined;
        if (carried !== undefined)
            this.rejoinRespawnMs = carried;
        this.boxes          = [];
        this.enemies        = [];
        this.solidEnemies   = [];
        this.drops          = [];
        this.chests         = [];
        this.spawnX         = 0;
        this.spawnY         = 0;
        // on coupe la ref à l'ancien GameSynch (détruit les références aux anciens ennemies)
        this.multiplayerSync = undefined;
    }

    /**
     * Une seule boucle pour toutes les scènes : aucune ne redéfinit update(). Une scène à cinématique fige le joueur
     * avec isPlayerFrozen() et joue sa cinématique dans onUpdate().
     */
    update(): void {
        if (this.isGameOver)
            return;

        if (this.isTutorialOpen() && Phaser.Input.Keyboard.JustDown(this.actionKey))
            this.tutorial!.advance();

        if (!this.isDown && !this.isPlayerFrozen() && !this.isTutorialOpen())
            this.player.handleInput(this.cursors, this.wasd, this.spaceKey);

        const remotePositions = this.multiplayerSync?.getRemotePositions() ?? [];

        this.updateDownHud();

        // Mise à jour minimap chaque frame
        minimapUpdate(
            this.player.sprite.x,
            this.player.sprite.y,
            this.enemies
                .filter(e => e.sprite.active)
                .map(e => ({ x: e.sprite.x, y: e.sprite.y })),
            remotePositions,
        );

        this.onUpdate();
        // relie la scène de jeu au serveur
        this.updateMultiplayer();
    }

    /** Logique propre à la salle, à chaque image (interrupteurs, leviers, cinématique...). */
    protected abstract onUpdate(): void;

    /** Vrai pendant une cinématique (dialogue, sortie avec la princesse) : le clavier ne déplace plus le joueur. */
    protected isPlayerFrozen(): boolean { return false; }

    showTutorial(): void {
        if (this.isTutorialOpen())
            return;
        const touch = isTouchDevice();
        this.tutorial = new ParchmentBox(this);
        this.tutorial.show(tutorialPages(touch), tutorialHintKey(touch));
    }

    isTutorialOpen(): boolean {
        return this.tutorial?.isOpen() ?? false;
    }

    closeTutorial(): void {
        this.tutorial?.close();
    }


    // ── 2. Construction de la salle ──────────────────────────────────────────

    /** Images communes à toutes les salles : butin, HUD et joueur. */
    protected preloadCommon(): void {
        this.load.spritesheet("drop-heart", "src/game/assets/items/heart.png",   { frameWidth: 16, frameHeight: 12 });
        this.load.spritesheet("heart-hud",  "src/game/assets/hud/heart_hud.png", { frameWidth: 16, frameHeight: 16 });
        this.load.spritesheet("drop-coin",  "src/game/assets/items/coin.png",    { frameWidth: 15, frameHeight: 13 });
        Player.preload(this);
    }

    /** Pose l'image de fond de la salle et prépare la texture "pixel" des corps invisibles. */
    protected createBackground(key: string, worldW: number = MAP_W, worldH: number = MAP_H): void {
        this.add.image(0, 0, key).setOrigin(0, 0).setDisplaySize(worldW, worldH);
        this.ensurePixelTexture();
    }

    private ensurePixelTexture(): void {
        if (this.textures.exists("pixel"))
            return;
        const gfx = this.add.graphics();
        gfx.fillStyle(0xffffff).fillRect(0, 0, 1, 1);
        gfx.generateTexture("pixel", 1, 1);
        gfx.destroy();
    }

    /** Murs physiques de la salle, d'après son calque Collision (voir mapUtils.buildCollisionWalls), et minimap. */
    protected buildWalls(layers: TiledLayer[], cols: number = COLS, rows: number = ROWS): Phaser.Physics.Arcade.StaticGroup {
        const collisionData = getTileData(layers, "Collision");
        const walls = buildCollisionWalls(this, collisionData, cols, rows);
        minimapInit((MAP_W / COLS) * cols, (MAP_H / ROWS) * rows, cols, rows, collisionData);
        return walls;
    }

    /** Place le spawn sur le point PlayerSpawn de la carte (voir mapUtils.playerSpawnPos). false si la carte n'en a pas. */
    protected spawnAtMapObject(layers: TiledLayer[]): boolean {
        return this.setSpawn(playerSpawnPos(layers));
    }

    /** Place le spawn à côté d'une porte, pour un joueur qui arrive par elle (voir mapUtils.besideDoorPos). */
    protected spawnBesideDoor(layers: TiledLayer[], doorName: string, side: "left" | "right" | "up" | "down", tiles = 1, from: "edge" | "center" = "edge"): boolean {
        return this.setSpawn(besideDoorPos(layers, doorName, side, tiles, from));
    }

    private setSpawn(pos: { x: number; y: number } | undefined): boolean {
        if (!pos)
            return false;
        this.spawnX = pos.x;
        this.spawnY = pos.y;
        return true;
    }

    /** Crée le joueur, avec les PV qu'il avait dans la salle précédente, et le HUD. */
    protected createPlayerAndHud(facing?: Direction): void {
        this.player    = new Player(this, this.spawnX, this.spawnY, facing);
        this.player.hp = playerState.hp;
        // Chaque coup est envoyé au serveur : simple intention, il calcule la zone, les cibles et les dégâts.
        this.player.onAttackStart = (dx, dy) => {
            this.multiplayerSync?.reportAttack(dx, dy);
            if (DEBUG)
                drawAttackZone(this, this.player.sprite.body as Phaser.Physics.Arcade.Body, dx, dy);
        };
        this.hud       = new HUD(this);
        this.collidePlayerWithEnemies();
    }

    /**
     * Le joueur ne traverse ni les ennemis ni le boss : sans ça il entrait dans leur corps sur son écran, et le serveur
     * éjectait l'ennemi de l'autre côté (saccades, téléportation). Un seul collider sur un TABLEAU de sprites : Phaser le
     * relit à chaque image, donc les ennemis ajoutés plus tard (createServerEnemy) en font partie. Aucun ennemi n'est
     * poussé : ils sont pushable = false et c'est le serveur qui les place.
     */
    private collidePlayerWithEnemies(): void {
        this.physics.add.collider(this.player.sprite, this.solidEnemies, undefined, (_player, enemy) => {
            // Un ennemi mort a son corps désactivé ; un fantôme / l'Ange qui s'estompe est intangible (voir setRemoteVanishFx).
            const sprite = enemy as Phaser.Physics.Arcade.Sprite;
            return sprite.active && !sprite.getData("intangible");
        });
    }

    // Par défaut 800×600. Un donjon plus grand (voir Dungeon9Scene, 40×30) passe la taille réelle de son monde.
    protected setupCamera(worldW: number = MAP_W, worldH: number = MAP_H): void {
        this.worldW = worldW;
        this.worldH = worldH;
        this.physics.world.setBounds(0, 0, worldW, worldH);
        this.cameras.main.setBounds(0, 0, worldW, worldH);
        this.cameras.main.startFollow(this.player.sprite, true, 1, 1);
    }

    protected setupInput(): void {
        this.cursors  = this.input.keyboard!.createCursorKeys();
        this.spaceKey  = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
        this.actionKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.E);
        this.wasd = {
            up:    this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.W),
            down:  this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.S),
            left:  this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.A),
            right: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        };

        // 'h' : stats du match. Un listener : le panneau s'ouvre même pendant le game over, où update() ne fait plus rien.
        this.input.keyboard!.on("keydown-H", () => this.toggleMatchStats());
    }

    /** Touche 'h' : ouvre/ferme le panneau de stats. Redéfinissable (voir MainScene). */
    protected toggleMatchStats(): void { this.matchStatsScreen.toggleMatchStats(); }

    /** Stats reçues du serveur (à la demande ou en fin de match). Redéfinissable (voir MainScene). */
    protected showMatchStats(stats: MatchStatsPayload): void { this.matchStatsScreen.showMatchStats(stats); }


    // ── 3. Liaison avec le serveur ───────────────────────────────────────────

    /** À chaque image : se connecte au serveur à la première image, rejoue un état de mort en attente, puis envoie la position. */
    private updateMultiplayer(): void {
        // Première image de la salle : init() a remis multiplayerSync à undefined, on crée la connexion. Ici et pas dans
        // ?? : GameSync existe déjà ? on le prend. Sinon (vide) on le crée avec connectToServer().
        const sync = this.multiplayerSync ?? this.connectToServer();
        // Envoie la position du joueur au serveur.
        sync.update(this.time.now);
    }

    /**
     * Crée GameSync (une fois par salle), demande le monde de la salle et rejoue un état de mort en attente. Le jeu ne
     * démarre qu'avec une party, même en solo (party d'un joueur, voir startPhaser dans game-main.tsx).
     */
    private connectToServer(): GameSync {
        const sync = new GameSync(this, this.player, this.syncOptions());
        this.multiplayerSync = sync;
        // Le monde de la scène (ennemis, butin, PV) : le serveur répond 'story_state'. Pas au village (aucun monde simulé).
        if (this.syncServerWorld)
            sync.requestStoryState();
        this.applyPendingDownState();
        return sync;
    }

    /** Ce que GameSync synchronise, et comment la salle réagit à chaque message du serveur. */
    private syncOptions(): GameSyncOptions {
        // GameSync attend des listes : celle du boss reste vide dans une salle sans boss.
        const bosses: BaseBoss[] = [];
        const boss = this.syncBoss();
        if (boss)
            bosses.push(boss);
        return {
            // Ce qui est synchronisé avec le serveur.
            enemies:      this.enemies,
            extraEnemies: bosses,       // rôle 1 : "c'est un ennemi comme les autres"
            boxes:        this.boxes,
            drops:        this.drops,
            bosses,                     // rôle 2 : "c'est LE boss"
            // Le monde de la salle.
            onEnemySpawn:        spawn => this.createServerEnemy(spawn),
            onStoryState:        state => this.applyStoryState(state),
            onRunCoins:          coins => this.setRunCoins(coins),
            // Le joueur.
            onPlayerHurt: ({ hp, fromX, fromY }) => {
                this.player.receiveHit(hp, fromX, fromY);
                this.setPlayerHp(hp);
                if (hp <= 0)
                    this.triggerGameOver();
            },
            onPlayerHealed:  ({ hp }) => this.setPlayerHp(hp),
            onPlayerCorrect: ({ x, y }) => { (this.player.sprite.body as Phaser.Physics.Arcade.Body).reset(x, y); },
            // Mort et changements de salle.
            onRemoteGameOver:    () => this.triggerGameOver(true),
            onPlayerRespawn:     (x, y, allyMounted) => this.respawnLocalPlayer(x, y, allyMounted),
            onRemoteSceneChange: (scene, data) => this.startSceneTransition(scene, data, true),
            // Affichage.
            onMatchStats:        stats => this.showMatchStats(stats),
            onCutscene:          (id, fromX, fromY) => this.onRemoteCutscene(id, fromX, fromY),
            // En dernier : une salle peut ajouter ses propres réactions, voire remplacer celles-ci.
            ...this.extraSyncOptions(),
        };
    }

    /**
     * Le joueur arrive dans la salle alors que le serveur le sait déjà mort : on remet l'écran dans le même état.
     * Chaque cas n'est traité qu'une fois (le marqueur est effacé).
     */
    private applyPendingDownState(): void {
        // F5 pendant l'écran Game over : le serveur attend un Restart, on réaffiche donc cet écran (voir ERRORS.md §2.6).
        if (this.game.registry.get("rejoinGameOver")) {
            this.game.registry.set("rejoinGameOver", false);
            this.triggerGameOver(true);
        }
        // F5 alors que CE joueur était à terre : le serveur le garde mort (voir backend Party.respawnTimeByUser). On le remet
        // en spectateur, avec le temps de respawn qui lui reste.
        const rejoinDead = this.game.registry.get("rejoinDead") as number | undefined;
        if (rejoinDead !== undefined) {
            this.game.registry.set("rejoinDead", undefined);
            this.rejoinRespawnMs = rejoinDead;
            this.triggerGameOver();
        }
        // Arrivé à terre depuis la salle précédente (voir init et runTransition).
        if (this.enterDownOnStart) {
            this.enterDownOnStart = false;
            this.triggerGameOver();
        }
    }

    /**
     * Vrai si le joueur est seul dans sa party.
     * Décide de la mort : solo = game over direct, à plusieurs = à terre en spectateur (voir shouldGoDown).
     */
    private isSoloParty(): boolean {
        const data = this.game.registry.get("multiplayer") as MultiplayerRegistryData | undefined;
        if (!data)
            return true;
        // roster = toute la party, même un coéquipier déconnecté ; 
        // players (connectés seulement) en repli s'il manque.
        const members = data.roster ?? data.players; //rosters est optionel
        return members.length <= 1;
    }

    /**
     * PV annoncés par le serveur : joueur, état gardé d'une salle à l'autre, et HUD. Le HUD est redessiné TOUT DE SUITE
     * (et pas seulement par updateDownHud à l'image suivante) : un coup mortel met fin à update() (isGameOver), le HUD
     * resterait sinon figé sur les derniers cœurs.
     */
    private setPlayerHp(hp: number): void {
        this.player.hp = hp;
        playerState.hp = hp;
        this.hud.update(hp);
    }

    /**
     * Récupère l'état d'un objet interactif (interrupteur, porte, Lapras...), tel que le SERVEUR l'a annoncé
     * ('object_state'). Se fier à l'état local ouvrirait une porte que le serveur garde fermée.
     */
    protected onObjectState(id: string): boolean {
        return this.multiplayerSync?.getRemoteState(id) ?? false;
    }

    /**
     * Le boss de la salle, ou undefined s'il n'y en a pas. Un boss n'est pas dans `this.enemies` : c'est sa salle qui le
     * crée (avec sa barre de vie et ses portes). Une salle de boss redéfinit cette fonction pour le donner au serveur
     * (voir Dungeon4Scene, Dungeon11Scene), qui suit alors ses PV, sa position et ses attaques spéciales.
     */
    protected syncBoss(): BaseBoss | undefined {
        return undefined;
    }

    /** Options de synchro propres à une scène, fusionnées avec les options communes (princesse, Lapras). Vide par défaut. */
    protected extraSyncOptions(): Partial<GameSyncOptions> {
        return {};
    }

    /**
     * Cinématique lancée par un AUTRE joueur : la scène la joue aussi chez elle (dialogue princesse). No-op par défaut.
     * `void x` marque les paramètres comme utilisés (ESLint n'accepte pas le préfixe `_` ici).
     */
    protected onRemoteCutscene(id: string, fromX?: number, fromY?: number): void { void id; void fromX; void fromY; }


    // ── 4. Monde envoyé par le serveur ───────────────────────────────────────

    /**
     * Crée l'AFFICHAGE d'un ennemi décidé par le serveur (IA, dégâts, explosions : tout est côté serveur), déplacé
     * ensuite par les instantanés 'world'. Un ennemi annoncé deux fois (monde complet, puis 'enemy_spawn') n'est créé qu'une fois.
     * Renvoie l'entité (boss, ennemi créé ou déjà existant), ou undefined si l'annonce concerne une autre salle.
     */
    private createServerEnemy(spawn: EnemySpawnPayload): BaseBoss | DungeonEnemy | undefined {
        // check si la salle du serveur et du client matchent
        if (spawn.scene && spawn.scene !== this.scene.key)
            return undefined;
        // renvoie le boss de la scene fille  ou undefined s'il n'y en a pas.
        const boss = this.syncBoss();
        if (boss?.id === spawn.enemyId) {
            boss.idx = spawn.idx;
            boss.setHpFromServer(spawn.hp);
            if (!this.solidEnemies.includes(boss.sprite))
                this.solidEnemies.push(boss.sprite);
            return boss;
        }
        // check si l'ennemi n'a pas déjà spawn (le boss n'est jamais dans this.enemies)
        const existing = this.enemies.find(e => e.id === spawn.enemyId);
        if (existing)
            return existing;
        // ennemies normaux
        const onDeath = (dx: number, dy: number, dropType?: ItemType | null) =>
            this.spawnSpecificDrop(dx, dy, dropType, `${spawn.enemyId}-drop`);

        const enemy = createEnemy(spawn.kind, this, spawn.x, spawn.y, onDeath, spawn.hp);
        enemy.id = spawn.enemyId;
        enemy.idx = spawn.idx;
        this.enemies.push(enemy);
        this.solidEnemies.push(enemy.sprite);
        return enemy;
    }

    /** Monde complet d'une scène simulée, reçu à la construction (voir 'story_state'). */
    private applyStoryState(state: StoryStatePayload): void {
        if (!state.sim)
            return;
        // si la scene du serveur et celle du client correspondent
        if (state.scene && state.scene !== this.scene.key)
            return;
        // enemies de la scene
        // Créé avec ses PV MAX (taille de sa barre de vie), puis mis à ses PV ACTUELS (ennemi déjà blessé avant un F5).
        for (const e of state.enemies ?? []) {
            const enemy = this.createServerEnemy({ enemyId: e.enemyId, kind: e.kind, x: e.x, y: e.y, hp: e.maxHp ?? e.hp, speed: e.speed, idx: e.idx });
            enemy?.setHpFromServer(e.hp);
        }
        // drops: pendant un F5
        for (const d of state.drops ?? [])
            this.spawnSpecificDrop(d.x, d.y, d.type, d.dropId);
        if (state.hp !== undefined)
            this.setPlayerHp(state.hp);
        if (state.coins !== undefined)
            this.setRunCoins(state.coins);
        this.onStoryStateApplied(state);
    }

    /** Une scène simulée y reprend ce que le monde du serveur contient de propre à elle (Lapras, cinématique...). */
    protected onStoryStateApplied(state: StoryStatePayload): void { void state; }


    // ── 5. Caisses et coffres ────────────────────────────────────────────────

    // Scans all object layers for push_box objects and creates Box instances (voir Box.addBoxes).
    protected addBoxes(layers: TiledLayer[]): void {
        Box.addBoxes(this, this.boxes, layers);
    }

    /** Enregistre la résolution des caisses de cette scène, une fois par step physique (voir Box.addBoxColliders). */
    protected addBoxColliders(walls: Phaser.Physics.Arcade.StaticGroup, doorGroups: Phaser.Physics.Arcade.StaticGroup[] = []): void {
        Box.addBoxColliders(this, () => ({
            player:          this.player,
            boxes:           this.boxes,
            enemies:         this.enemies,
            getRemoteBodies: () => this.multiplayerSync?.getRemoteBodies() ?? [],
        }), walls, doorGroups);
    }

    protected addChests(layers: TiledLayer[]): void {
        Chest.addChests(this, this.chests, layers, this.player.sprite);
    }

    protected addChestByName(layers: TiledLayer[], name: string): void {
        Chest.addChestByName(this, this.chests, layers, name, this.player.sprite);
    }

    protected checkChestInteraction(actionPressed: boolean): void {
        Chest.checkChestInteraction(this, this.chests, actionPressed, this.player.sprite, this.multiplayerSync,
            (x, y, type, dropId) => this.spawnSpecificDrop(x, y, type, dropId));
    }


    // ── 6. Butin et pièces ───────────────────────────────────────────────────

    /**
     * Affiche un butin. type vient du serveur (voir Woodman/Bat.forceDie) ou de la source (coffre, boss) ; il vaut null
     * ou est absent quand rien ne tombe. dropId doit venir d'une source synchronisée (enemy.id, chest.id...) : avec un
     * compteur local, l'id différerait d'un client à l'autre et le serveur ne retrouverait plus l'objet au ramassage.
     * Le ramassage, lui, est décidé par le serveur ('drop_collected').
     */
    protected spawnSpecificDrop(x: number, y: number, type: ItemType | null | undefined, dropId: string): void {
        if (!type)
            return;
        // Déjà ramassé pendant le tween de mort de l'ennemi : un objet affiché ne pourrait plus jamais être pris.
        if (this.multiplayerSync?.isDropAlreadyCollected(dropId))
            return;
        // Déjà affiché (monde rejoué, coffre ou boss rejoué) : le serveur ne ramasse qu'un butin par id, un doublon resterait.
        if (this.drops.some(d => d.id === dropId && !d.collected))
            return;
        const drop = new DropItem(this, x, y, type);
        drop.id = dropId;
        this.drops.push(drop);
    }

    /** Butin d'un boss : un anneau autour de sa mort. Positions et ids calculés, donc identiques chez tous les clients. */
    protected spawnBossLoot(x: number, y: number, type: "coin" | "heart", count: number, bossId: string): void {
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2;
            this.spawnSpecificDrop(x + Math.cos(angle) * 40, y + Math.sin(angle) * 40, type, `${bossId}-drop-${i}`);
        }
    }

    /** Pièces de la run de CE joueur, telles que le SERVEUR les compte : le client ne fait plus +1 de son côté. */
    // Le HUD affichera ce nombre à l'image suivante (voir updateDownHud).
    private setRunCoins(coins: number): void {
        playerState.coins = coins;
    }


    // ── 7. Changements de salle ──────────────────────────────────────────────

    /** Branche les portes listées dans targets (voir Door.addDoorTransitions). */
    protected addDoorTransitions(layers: TiledLayer[], targets: DoorTargets): void {
        Door.addDoorTransitions(this, this.player.sprite, layers, targets, (key, data) => this.startSceneTransition(key, data));
    }

    /** Portes à interrupteur : leur zone de sortie reste inactive tant que la porte est fermée (voir Door.addSwitchDoorTransitions). */
    protected addSwitchDoorTransitions(layers: TiledLayer[], targets: DoorTargets): Map<string, Phaser.GameObjects.Zone> {
        return Door.addSwitchDoorTransitions(this, this.player.sprite, layers, targets, (key, data) => this.startSceneTransition(key, data));
    }

    /** Pour une sortie vérifiée à chaque image : change de salle si la zone est active et que le joueur est dessus. */
    protected checkExitZone(zone: Phaser.GameObjects.Zone | null | undefined, sceneKey: string, data: Record<string, unknown> = {}): void {
        if (zone?.active && this.physics.overlap(this.player.sprite, zone))
            this.startSceneTransition(sceneKey, data);
    }

    /**
     * Point d'entrée unique pour changer de salle (porte, levier de sortie, cinématique...) : le serveur vérifie que le
     * joueur est bien sur une porte ouverte et diffuse le changement à la party ; on fait alors le fondu puis
     * scene.start(). `fromNetwork` : on reproduit la transition d'un AUTRE client, déjà validée par le serveur.
     */
    protected startSceneTransition(key: string, data: Record<string, unknown> = {}, fromNetwork = false, fadeMs = 300): void {
        if (this.transitioning)
            return;
        this.transitioning = true;

        // Refusé, on reste dans la scène (plus de client seul dans une autre salle que la party). La porte étant testée
        // à chaque image, on attend avant de redemander, sinon le client enverrait une demande par image.
        if (!fromNetwork && this.multiplayerSync) {
            this.multiplayerSync.requestSceneChange(key, data).then(ok => {
                if (ok)
                    this.runTransition(key, fadeMs, data);
                else
                    this.time.delayedCall(REFUSED_DOOR_RETRY_MS, () => { this.transitioning = false; });
            });
            return;
        }

        this.runTransition(key, fadeMs, data);
    }

    private runTransition(key: string, fadeMs: number, data: Record<string, unknown>): void {
        // Joueur à terre emmené dans la scène suivante avec la party : il y reste SPECTATEUR (le serveur ne le relève pas,
        // voir 'scene_change'), avec le temps de respawn qui lui reste (voir 'carriedDown' dans init).
        if (this.isDown)
            this.game.registry.set("carriedDown", Math.max(0, (this.spectateDeadlineAt ?? this.time.now) - this.time.now));

        this.cameras.main.fadeOut(fadeMs, 0, 0, 0,
            (_cam: Phaser.Cameras.Scene2D.Camera, p: number) => {
                if (p !== 1)
                    return;
                // Sans ça, un joueur à 0 PV arriverait dans la salle suivante à 0 PV et debout : les coups étant
                // ignorés à 0 PV, il resterait invulnérable. Testé ICI, avant le reset d'isDown par la scène suivante.
                if (!this.isDown && playerState.hp <= 0)
                    playerState.hp = playerState.maxHp;
                //change de scene
                this.scene.start(key, data);
            },
        );
    }


    // ── 8. Mort, spectateur, respawn et game over ────────────────────────────

    /**
     * Point d'entrée unique quand CE joueur tombe à 0 PV, ou (fromNetwork) quand le serveur confirme que plus personne
     * n'est en vie. En solo, ou sur confirmation du serveur : game over. En multi, sur une mort locale : spectateur, en
     * attendant la réponse du serveur ('player_respawn' ou 'game_over_all').
     */
    private triggerGameOver(fromNetwork = false): void {
        // On n'affiche pas 2x le game over
        if (this.isGameOver)
            return;

        // Ordre local + coéquipiers encore en vie
        if (!fromNetwork && this.shouldGoDown()) {
            this.enterDownState();
            return;
        }

        // Ordre du serveur dictateur: plus personne en vie
        this.showGameOverScreen();
    }

    /** Une mort locale met-elle CE joueur « à terre » (spectateur) plutôt qu'en game over ? Voir triggerGameOver. */
    protected shouldGoDown(): boolean { return !this.isSoloParty(); }

    /** Passe CE joueur en spectateur (mort, coéquipier(s) encore en vie), voir triggerGameOver. */
    private enterDownState(): void {
        if (this.isDown)
            return;
        this.isDown = true;
        // Rechargé alors qu'on était à terre : il ne reste que le temps de respawn RESTANT (donné par le serveur).
        this.spectateDeadlineAt = this.time.now + (this.rejoinRespawnMs ?? RESPAWN_DELAY_MS);
        this.rejoinRespawnMs = undefined;
        // Le corps disparaît complètement : il ne doit plus gêner ni un ennemi ni un coéquipier tant qu'on attend.
        const body = this.player.sprite.body as Phaser.Physics.Arcade.Body;
        body.setVelocity(0, 0);
        body.setEnable(false);
        this.player.sprite.setVisible(false);

        // Caméra : on suit un coéquipier vivant s'il y en a un, sinon on cadre toute la map. Le zoom est instantané, car
        // un zoom animé pourrait écraser le setZoom(1) de la fin du mode spectateur.
        this.cameras.main.stopFollow();
        const target = this.multiplayerSync?.getSpectateTarget();
        // Math.max et pas Math.min : on remplit tout l'écran, quitte à rogner les bords, pour éviter les bandes noires.
        const zoom = target ? 1 : Math.max(this.cameras.main.width / this.worldW, this.cameras.main.height / this.worldH);
        this.cameras.main.setZoom(zoom);

        if (target)
            this.cameras.main.startFollow(target.sprite, true, 1, 1);
        else
            this.cameras.main.centerOn(this.worldW / 2, this.worldH / 2);

        // Les PV et pièces n'ont pas d'intérêt en spectateur : on cache le HUD jusqu'au respawn.
        this.hud.setVisible(false);

        // Texte vide ici : updateDownHud y écrit le compte à rebours dès l'image suivante.
        this.spectateText = this.add.text(
            this.cameras.main.width / 2, 30, "",
            { fontSize: "18px", color: "#ffffff", fontStyle: "bold", stroke: "#000000", strokeThickness: 4 },
        ).setOrigin(0.5).setScrollFactor(0).setDepth(200).setScale(1 / zoom);
    }

    /**
     * À chaque image (voir update) : PV/HUD d'un joueur debout, ou compte à rebours d'un joueur à terre. C'est ce
     * rafraîchissement qui affiche les clés, pièces et cœurs gagnés : pas besoin de redessiner le HUD à chaque message.
     */
    private updateDownHud(): void {
        if (!this.isDown) {
            playerState.hp = this.player.hp;
            this.hud.update(this.player.hp);
        } else if (this.spectateText && this.spectateDeadlineAt !== undefined) {
            // Secondes restantes avant le respawn : ms restantes / 1000, arrondi au-dessus (pas de "0s" trop tôt),
            // et jamais négatif si l'échéance est déjà passée.
            const respawnTime = Math.max(0, Math.ceil((this.spectateDeadlineAt - this.time.now) / 1000));
            this.spectateText.setText(`You are down, respawn in ${respawnTime}s`);
        }
    }

    /**
     * Fin du délai de spectateur (voir GameSync/onPlayerRespawn). Le serveur envoie aussi cet event à un joueur relevé
     * par un changement de salle : isDown est alors déjà à false, et le garde évite de le téléporter sur un coéquipier.
     */
    protected respawnLocalPlayer(x: number, y: number, allyMounted = false): void {
        if (!this.isDown)
            return;
        // Coéquipier sur un Lapras = coéquipier dans l'eau : on revient au point de spawn, toujours sur la terre ferme.
        if (allyMounted || this.shouldRespawnAtSpawn()) {
            x = this.spawnX;
            y = this.spawnY;
        }
        // Relevé pendant le fondu d'une porte : la scène suivante ne doit pas le remettre à terre (voir init).
        this.game.registry.set("carriedDown", undefined);
        this.clearDownState();

        this.player.hp = playerState.maxHp;
        playerState.hp = this.player.hp;
        this.hud.update(this.player.hp);

        const body = this.player.sprite.body as Phaser.Physics.Arcade.Body;
        body.setEnable(true);
        body.reset(x, y);
        this.player.sprite.setVisible(true).setAlpha(1);

        // Un joueur mort en selle réapparaîtrait encore en Lapras sur la terre ferme (voir Dungeon7Scene).
        this.onForceRespawnCleanup();
    }

    /** Une scène peut forcer le respawn au point de spawn plutôt que sur un coéquipier, voir Dungeon7Scene. */
    protected shouldRespawnAtSpawn(): boolean { return false; }

    /** Nettoyage spécifique à une scène quand un joueur revient d'un respawn, voir Dungeon7Scene. */
    protected onForceRespawnCleanup(): void { /* no-op par défaut */ }

    /** Sort de l'état « à terre » et défait ce que enterDownState a mis en place (texte spectateur, dézoom, HUD caché). */
    protected clearDownState(): void {
        this.isDown = false;
        this.spectateText?.destroy();
        this.spectateText       = undefined;
        this.spectateDeadlineAt = undefined;
        this.cameras.main.stopFollow();
        this.cameras.main.setZoom(1);
        this.cameras.main.startFollow(this.player.sprite, true, 1, 1);
        this.hud.setVisible(true);
    }

    /** Fin réelle de la partie (solo, ou plus personne en vie dans la party), voir triggerGameOver. */
    private showGameOverScreen(): void {
        this.isGameOver = true;
        this.clearDownState();

        this.physics.pause();
        this.player.sprite.setVisible(true).setAlpha(0.4);

        this.resetStateOnGameOver();

        // Rien à enregistrer ici : Retry relance la salle pour toute la party, Give up passe par leaveParty
        // et c'est le serveur qui enregistre la défaite (voir recordLeaver / closeParty).
        GameOverScreen.show(this, {
            onRetry:  () => this.restartAfterGameOver(),
            onGiveUp: () => leaveParty(),
            endsRunForEveryone: !this.isSoloParty() && this.game.registry.get("isHost") === true,
        });
    }

    /**
     * Reset ICI et pas au clic sur Restart, sinon l'autre joueur repartirait avec les PV/clés de la run précédente.
     * Les pièces sont conservées (un wipe n'est pas la fin de la run). Redéfinissable (voir MainScene).
     */
    protected resetStateOnGameOver(): void {
        const keptCoins = playerState.coins;
        playerState.reset();
        playerState.coins = keptCoins;
    }

    /** Clic sur Restart de l'écran GAME OVER. Redéfinissable (voir MainScene). */
    protected restartAfterGameOver(): void {
        this.startSceneTransition(this.scene.key, {});
    }


    // ── 9. Messages à l'écran ────────────────────────────────────────────────

    /** Petit message temporaire fixé à la caméra, en haut de l'écran (ex: "Attendez votre coéquipier"). */
    protected flashHint(msg: string): void {
        this.hintText?.destroy();
        this.hintText = this.add.text(this.cameras.main.width / 2, 24, msg, {
            fontSize: "9px", color: "#ffffff", fontFamily: "'Press Start 2P', monospace",
            stroke: "#000000", strokeThickness: 3, align: "center",
        }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(400);
        this.tweens.add({
            targets: this.hintText, alpha: 0, delay: 1400, duration: 500,
            onComplete: () => { this.hintText?.destroy(); this.hintText = undefined; },
        });
    }
}

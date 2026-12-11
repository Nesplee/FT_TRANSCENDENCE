/**
 * File: MainScene.ts
 * Role: le village. Hérite de BaseScene (réseau, transitions, mort, game over) et n'ajoute que ce qui lui est propre.
 * « À trancher » : le village se comporte encore autrement que les donjons, en attente de décision.
 */

import Phaser from "phaser";
import mapData      from "../../maps/village.json";
import { Player }             from "../../entities/players/Player";
import { NPC }                from "../../entities/npcs/NPC";
import { HUD }                from "../../ui/HUD";
import { MatchStatsScreen }   from "../../ui/MatchStatsScreen";
import { playerState }        from "../../PlayerState";
import type { GameSyncOptions } from "../../network/syncTypes";
import { BaseScene }          from "../BaseScene";
import { fetchMe, markWelcomeDone } from "../../../lib/me";
import type { MatchStatsPayload } from "../../network/types";
import {
    type TiledLayer,
    getObjects, getTileData,
    SCALE_X as DUNGEON_SCALE,
} from "../../maps/mapUtils";
import { minimapInit } from "../../ui/MinimapData";

import mapImg       from "../../assets/maps/village.png";
import heartImg     from "../../assets/items/heart.png";
import coinImg      from "../../assets/items/coin.png";
import objectsImg   from "../../assets/objects.png";

// Dimensions lues depuis le JSON Tiled, rien à changer si tu modifies la map
const V_TILE  = mapData.tilewidth;
const V_COLS  = mapData.width;
const V_ROWS  = mapData.height;
const V_SCALE = DUNGEON_SCALE; // même densité visuelle que le donjon (800 / (30 × 16))
const V_MAP_W = Math.round(V_COLS * V_TILE * V_SCALE);
const V_MAP_H = Math.round(V_ROWS * V_TILE * V_SCALE);

let welcomeChecked = false;

async function needsWelcome(): Promise<boolean> {
    const me = await fetchMe();
    return me?.welcomeDone === false;
}

export default class MainScene extends BaseScene {
    private npcs: NPC[] = [];

    // Panneau de stats (touche H), son rafraîchissement, et « ouvert ? » pour ignorer une réponse tardive.
    private matchStatsPanel?: Phaser.GameObjects.Container;
    private matchStatsPoll?: Phaser.Time.TimerEvent;
    private matchStatsOpen = false;

    constructor() {
        super("MainScene");
        this.syncServerWorld = false;             // pas de 'story_state' à demander (aucun monde simulé au village)
    }

    init(data: { fromDungeon?: boolean; fromDungeon6?: boolean; fromHouse?: boolean } = {}) {
        super.init();   // reset commun (game over, à terre, réseau...)
        this.npcs = [];
        this.matchStatsPanel = undefined;
        this.matchStatsPoll  = undefined;
        this.matchStatsOpen  = false;

        // Retour au village = run abandonnée : PV max, pièces, clé et donjon 10 remis à zéro, comme le serveur.
        playerState.hp = playerState.maxHp;
        playerState.coins = 0;
        playerState.keys = 0;
        playerState.dungeon10Cleared = false;

        const doors = getObjects(mapData.layers as TiledLayer[], "Interactive")
            .filter(o => o.type === "door");
        const door  = data.fromDungeon6 ? doors.find(o => o.name === "door_4")
            : data.fromHouse            ? doors.find(o => o.name === "door_3")
            : doors.find(o => o.name === "door_1");

        if ((data.fromDungeon || data.fromDungeon6 || data.fromHouse) && door) {
            this.spawnX = (door.x + door.width  / 2) * V_SCALE;
            // 2 tuiles : sinon un grand skin (Finn) reste dans la porte et repart aussitôt.
            this.spawnY = (door.y + door.height + V_TILE * 2) * V_SCALE;
        } else {
            const spawn = getObjects(mapData.layers as TiledLayer[], "PlayerSpawn")
                .find(o => o.type === "player");
            this.spawnX = spawn ? spawn.x * V_SCALE : V_MAP_W / 2;
            this.spawnY = spawn ? spawn.y * V_SCALE : V_MAP_H / 2;
        }
    }

    // Mêmes textures que BaseScene.preloadCommon, chargées ici via les imports Vite.
    preload() {
        this.load.image("map",        mapImg);
        this.load.spritesheet("drop-heart", heartImg,     { frameWidth: 16, frameHeight: 12 });
        this.load.spritesheet("heart-hud",  "src/game/assets/hud/heart_hud.png", { frameWidth: 16, frameHeight: 16 });
        this.load.spritesheet("drop-coin",  coinImg,      { frameWidth: 15, frameHeight: 13 });
        this.load.spritesheet("objects",    objectsImg,   { frameWidth: 16, frameHeight: 16 });
        Player.preload(this);
        NPC.preload(this);
    }

    create() {
        this.createBackground("map", V_MAP_W, V_MAP_H);

        this.physics.world.setBounds(0, 0, V_MAP_W, V_MAP_H);

        this.player    = new Player(this, this.spawnX, this.spawnY);
        this.player.hp = playerState.hp;

        const walls = this.buildVillageWalls();
        this.spawnNPCs();
        this.setupColliders(walls);
        this.setupDoorTransition();

        this.hud = new HUD(this);
        this.hud.update(this.player.hp);

        minimapInit(
            V_MAP_W, V_MAP_H,
            V_COLS, V_ROWS,
            getTileData(mapData.layers as TiledLayer[], "Collision"),
        );

        this.setupCamera();
        this.setupInput();

        if (!welcomeChecked) {
            welcomeChecked = true;
            void this.showWelcomeIfNeeded();
        }
    }

    private async showWelcomeIfNeeded(): Promise<void> {
        if (!await needsWelcome() || !this.sys.isActive())
            return;
        this.showTutorial();
        markWelcomeDone();
    }

    // Rien à faire à chaque image : le serveur fait errer les PNJ (voir WorldSnapshots.placeServerNpcs).
    protected onUpdate(): void {}

    // ── Réseau ───────────────────────────────────────────────────────────────

    protected extraSyncOptions(): Partial<GameSyncOptions> {
        return {
            npcs: this.npcs,   // le serveur les fait errer, le client affiche leurs positions
            // Pas de monde simulé au village : on coupe ce que BaseScene branche pour les donjons.
            onPlayerHurt:  undefined,
            onPlayerHealed: undefined,
            onEnemySpawn:  undefined,
            onStoryState:  undefined,
            onRunCoins:    undefined,
            onCutscene:    undefined,
            onPlayerRespawn: (x, y) => this.respawnLocalPlayer(x, y),   // sans allyMounted (Lapras du donjon 7)
        };
    }

    // ── Mort et game over (à trancher) ───────────────────────────────────────

    // « À terre » même en solo (donjons : game over direct en solo).
    protected shouldGoDown(): boolean {
        return !!this.multiplayerSync;
    }

    // Remet tout à zéro, pièces comprises (donjons : pièces gardées).
    protected resetStateOnGameOver(): void {
        playerState.reset();
    }

    // En solo, Restart relance la scène localement (donjons : toujours via le serveur).
    protected restartAfterGameOver(): void {
        if (this.multiplayerSync)
            this.startSceneTransition(this.scene.key, {});
        else
            this.scene.restart();
    }

    // ── Caméra ───────────────────────────────────────────────────────────────

    protected setupCamera(): void {
        // Taille du village (aussi pour le cadrage spectateur), puis suivi plus doux que dans les donjons.
        super.setupCamera(V_MAP_W, V_MAP_H);
        this.cameras.main.setLerp(0.1, 0.1);
        this.cameras.main.startFollow(this.player.sprite, true);
    }

    // ── Stats du match, touche H (à trancher) ────────────────────────────────
    // Copie de MatchStatsScreen sans la garde « solo + WIPED » : supprimer ces 3 méthodes pour l'utiliser.

    /** Ouvre le récap si fermé, le ferme sinon, multijoueur uniquement (compteurs côté serveur). */
    protected toggleMatchStats(): void {
        // .active passe à false dès destroy(), false aussi si fermé via "×"
        const wasOpen = this.matchStatsPanel?.active ?? false;
        this.closeMatchStats();
        if (wasOpen || !this.multiplayerSync)
            return;

        this.matchStatsOpen = true;
        this.multiplayerSync.requestMatchStats();
        // Rafraîchissement tant que le panneau est ouvert : il suit les kills/butin en direct.
        this.matchStatsPoll = this.time.addEvent({
            delay: 1000,
            loop:  true,
            callback: () => this.multiplayerSync?.requestMatchStats(),
        });
    }

    /** Ferme le panneau et coupe le rafraîchissement, idempotent. */
    private closeMatchStats(): void {
        this.matchStatsOpen = false;
        this.matchStatsPanel?.destroy();
        this.matchStatsPanel = undefined;
        this.matchStatsPoll?.remove();
        this.matchStatsPoll = undefined;
    }

    /** Affiche (ou remplace) le panneau, appelé à la demande ('h') ET en fin de match. */
    protected showMatchStats(stats: MatchStatsPayload): void {
        const isFinal = stats.result !== "IN_PROGRESS";
        // Réponse tardive à un poll (panneau fermé / match terminé) : on n'ouvre ni n'écrase rien.
        if (!isFinal && !this.matchStatsOpen)
            return;

        this.matchStatsPanel?.destroy();
        this.matchStatsPanel = MatchStatsScreen.show(this, stats, () => this.closeMatchStats());

        if (isFinal) {
            this.matchStatsOpen = false;
            this.matchStatsPoll?.remove();
            this.matchStatsPoll = undefined;
        }
    }

    // ── Murs ─────────────────────────────────────────────────────────────────

    private buildVillageWalls(): Phaser.Physics.Arcade.StaticGroup {
        const walls = this.physics.add.staticGroup();

        const tileW = V_TILE * V_SCALE;
        getTileData(mapData.layers as TiledLayer[], "Collision").forEach((tile, idx) => {
            if (tile === 0)
                return;
            const col = idx % V_COLS;
            const row = Math.floor(idx / V_COLS);
            const x   = col * tileW + tileW / 2;
            const y   = row * tileW + tileW / 2;
            const s   = walls.create(x, y, "pixel") as Phaser.Physics.Arcade.Sprite;
            s.setVisible(false).setDisplaySize(tileW, tileW);
            (s.body as Phaser.Physics.Arcade.StaticBody).setSize(tileW, tileW);
            s.refreshBody();
        });

        return walls;
    }

    // ── PNJ ──────────────────────────────────────────────────────────────────

    private spawnNPCs() {
        getObjects(mapData.layers as TiledLayer[], "NpcSpawn").forEach(obj => {   // le serveur décide s'ils errent ou non
            const npc = new NPC(this, obj.x * V_SCALE, obj.y * V_SCALE);
            npc.id = `MainScene-npc-${this.npcs.length}`;   // clé réseau, identique chez tous les clients (ordre de la carte)
            this.npcs.push(npc);
        });
    }

    // ── Collisions ───────────────────────────────────────────────────────────

    private setupColliders(walls: Phaser.Physics.Arcade.StaticGroup) {
        this.physics.add.collider(this.player.sprite, walls);
        this.npcs.forEach(npc => {
            this.physics.add.collider(this.player.sprite, npc.sprite);
        });
    }

    // ── Portes ───────────────────────────────────────────────────────────────

    // door_2 est décorative (pas encore de scène).
    private static readonly DOOR_TARGETS: Record<string, string> = {
        door_1: "DungeonScene",
        door_3: "HouseScene",
        door_4: "Dungeon6Scene",
    };

    private setupDoorTransition() {
        getObjects(mapData.layers as TiledLayer[], "Interactive")
            .filter(o => o.type === "door")
            .forEach(door => {
                const target = MainScene.DOOR_TARGETS[door.name];
                if (!target)
                    return;

                const cx   = (door.x + door.width  / 2) * V_SCALE;
                const cy   = (door.y + door.height / 2) * V_SCALE;
                const zone = this.add.zone(cx, cy, door.width * V_SCALE, door.height * V_SCALE);
                this.physics.world.enable(zone);
                (zone.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);

                this.physics.add.overlap(this.player.sprite, zone, () => {
                    this.startSceneTransition(target, {});
                });
            });
    }
}

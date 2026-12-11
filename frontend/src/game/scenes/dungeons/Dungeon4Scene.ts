/**
 * File: Dungeon4Scene.ts
 *
 * Role: Boss dungeon, the dragon's lair. All content driven by dungeon4.json.
 *
 * Mechanics:
 *   - Dragon boss (simulé par le serveur : poursuite, dash, souffle de feu ; le client l'affiche, avec sa barre de vie)
 *   - door_1 (bottom, back to Dungeon2) stays sealed FOREVER, even after the
 *     dragon dies, once the boss is beaten the player must move forward
 *     (same one-way rule as Dungeon11Scene)
 *   - door_2 (top) is sealed while the dragon is alive
 *   - On dragon death: drops items, opens door_2 (exit forward to Dungeon5)
 *   - Boss health bar displayed at bottom of viewport
 *   - Neither door has a physics collider (see spawnDoors), "sealed" only
 *     means its exit zone stays inactive, never that it physically blocks the
 *     player; a solid door could trap them against it mid-fight.
 */

import Phaser from "phaser";
import dungeon4Data from "../../maps/dungeon4.json";
import { Dragon }        from "../../entities/bosses/Dragon";
import { Door }          from "../../interactive/Door";
import { BossHealthBar } from "../../ui/BossHealthBar";
import {
    type TiledLayer,
    readBossSpawn,
} from "../../maps/mapUtils";
import { BaseScene } from "../BaseScene";

// ─────────────────────────────────────────────────────────────────────────────

export default class Dungeon4Scene extends BaseScene {

    private walls!:     Phaser.Physics.Arcade.StaticGroup;
    private dragon!:    Dragon;

    private door2Zone: Phaser.GameObjects.Zone        | null = null;

    private bossBar!:     BossHealthBar;
    private bossMaxHp     = 20;
    private bossDefeated  = false;
    private bossDropType:  "coin" | "heart" = "coin";
    private bossDropCount  = 6;

    constructor() { super("Dungeon4Scene"); }

    // ── Phaser lifecycle ──────────────────────────────────────────────────────

    init(): void {
        super.init();
        this.bossDefeated = false;
        this.door2Zone    = null;
        this.deriveSpawn();
    }

    preload(): void {
        this.load.image("dungeon4",     "src/game/assets/maps/dungeon4.png");
        this.load.spritesheet("dragon", "src/game/assets/enemies/dragon.png",
            { frameWidth: 95, frameHeight: 95 });
        this.load.spritesheet("fire",   "src/game/assets/objects/fire.png",
            { frameWidth: 16, frameHeight: 17 });
        this.preloadCommon();
    }

    create(): void {
        this.createBackground("dungeon4");

        this.walls = this.buildWalls(dungeon4Data.layers as TiledLayer[]);

        this.createPlayerAndHud();

        this.spawnDragon();
        this.spawnDoors();
        this.bossBar = new BossHealthBar(this, "DRAGON");

        this.physics.add.collider(this.player.sprite, this.walls);
        this.addBoxColliders(this.walls);

        this.setupCamera();
        this.setupInput();
        this.hud.update(this.player.hp);
    }

    protected onUpdate(): void {
        if (!this.bossDefeated) {
            this.syncBossDeath();
            this.bossBar.update(this.dragon.hp, this.bossMaxHp);
        }
        this.checkDoor2Exit();
    }

    /** Le dragon est le boss de cette salle : le serveur suit ses PV, sa position et ses attaques spéciales. */
    protected syncBoss() {
        return this.dragon;
    }

    // ── Spawn position ────────────────────────────────────────────────────────

    // Une seule entrée : depuis Dungeon2 (Dungeon5 n'a plus de porte retour).
    private deriveSpawn(): void {
        this.spawnAtMapObject(dungeon4Data.layers as TiledLayer[]);
    }

    // ── Dragon ────────────────────────────────────────────────────────────────

    private spawnDragon(): void {
        const { pos, hp, dropType, dropCount } = readBossSpawn(dungeon4Data.layers as TiledLayer[], "dragon");
        this.bossMaxHp     = hp;
        this.bossDropType  = dropType;
        this.bossDropCount = dropCount;

        this.dragon = new Dragon(
            this, pos.x, pos.y,
            (dx, dy) => this.onDragonDeath(dx, dy),
            hp,
        );
        this.dragon.id = "Dungeon4Scene-dragon";
    }

    // ── Doors ─────────────────────────────────────────────────────────────────

    private spawnDoors(): void {
        this.door2Zone = Door.spawnBossExitZone(this, dungeon4Data.layers as TiledLayer[]);
    }

    // ── Dragon death ──────────────────────────────────────────────────────────

    /** Un boss déjà mort quand on arrive (reconnexion) : le serveur l'a annoncé, on rejoue sa mort. */
    private syncBossDeath(): void {
        if (this.dragon.sprite.active && this.multiplayerSync?.getRemoteState(`${this.dragon.id}-dead`))
            this.dragon.forceDie();
    }

    private onDragonDeath(dx: number, dy: number): void {
        this.bossDefeated = true;

        this.spawnBossLoot(dx, dy, this.bossDropType, this.bossDropCount, this.dragon.id);

        this.bossBar.hide();

        // Seule la porte vers la suite (door_2) s'ouvre : door_1 (retour vers Dungeon2) reste scellée,
        // le joueur doit avancer une fois le boss vaincu (même règle que Dungeon11Scene).
        if (this.door2Zone)
            this.door2Zone.setActive(true);
    }

    // ── Door-2 exit (top → Dungeon5) ─────────────────────────────────────────

    private checkDoor2Exit(): void {
        this.checkExitZone(this.door2Zone, "Dungeon5Scene");
    }
}

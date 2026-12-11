/**
 * File: Dungeon11Scene.ts
 *
 * Role: donjon du boss Ange (dungeon11.json), structuré comme Dungeon4Scene (repaire du dragon).
 *
 *   - Angel simulé par le serveur (le client l'affiche, avec sa barre de vie en bas de l'écran).
 *   - door_1 (entrée depuis Dungeon9) reste scellée pour toujours : sens unique 9 → 11 → 12.
 *   - door_2 (haut) est scellée tant que l'ange vit ; à sa mort elle ouvre la sortie vers Dungeon12.
 *   - Aucune porte n'a de collider (arène ouverte) : « scellée » veut dire que sa zone de sortie est inactive.
 *   - Pas de calque Collision dans dungeon11.json : buildWalls() ne crée aucun mur pour l'instant.
 */

import Phaser from "phaser";
import dungeon11Data from "../../maps/dungeon11.json";
import { Angel } from "../../entities/bosses/Angel";
import { Door }          from "../../interactive/Door";
import { BossHealthBar } from "../../ui/BossHealthBar";
import {
    type TiledLayer,
    readBossSpawn,
} from "../../maps/mapUtils";
import { BaseScene } from "../BaseScene";

export default class Dungeon11Scene extends BaseScene {

    private walls!:   Phaser.Physics.Arcade.StaticGroup;
    private angel!:   Angel;

    private door2Zone: Phaser.GameObjects.Zone        | null = null;

    private bossBar!:     BossHealthBar;
    private bossMaxHp     = 20;
    private bossDefeated  = false;
    private bossDropType:  "coin" | "heart" = "coin";
    private bossDropCount  = 6;

    constructor() { super("Dungeon11Scene"); }

    // ── Phaser lifecycle ──────────────────────────────────────────────────────

    init(): void {
        super.init();
        this.bossDefeated = false;
        this.door2Zone    = null;
        this.deriveSpawn();
    }

    preload(): void {
        this.load.image("dungeon11", "src/game/assets/maps/dungeon11.png");
        // 320×255 px en 4×4 : 255 n'est pas divisible par 4, frameHeight 63 donne 4 rangées entières
        // en ne coupant que 3px inutilisés en bas de la feuille (voir Angel.ts).
        this.load.spritesheet("angel", "src/game/assets/enemies/angel.png",
            { frameWidth: 80, frameHeight: 63 });
        // 96×26 px, 4 frames, voir Angel.ts en tête de fichier.
        this.load.spritesheet("tornado", "src/game/assets/effects/tornado.png",
            { frameWidth: 24, frameHeight: 26 });
        this.preloadCommon();
    }

    create(): void {
        this.createBackground("dungeon11");

        this.walls = this.buildWalls(dungeon11Data.layers as TiledLayer[]);

        this.createPlayerAndHud();

        this.spawnAngel();
        this.spawnDoors();
        this.bossBar = new BossHealthBar(this, "ANGEL");

        this.physics.add.collider(this.player.sprite, this.walls);
        this.addBoxColliders(this.walls);

        this.setupCamera();
        this.setupInput();
        this.hud.update(this.player.hp);
    }

    protected onUpdate(): void {
        if (!this.bossDefeated) {
            this.syncBossDeath();
            // Annoncés par le serveur (object_state) : fondu du téléport (`-vanish`), teinte bleue des tornades (`-flash`).
            this.angel.setRemoteVanishFx(this.multiplayerSync?.getRemoteState(`${this.angel.id}-vanish`) ?? false);
            this.angel.setRemoteFlash(this.multiplayerSync?.getRemoteState(`${this.angel.id}-flash`) ?? false);
            this.bossBar.update(this.angel.hp, this.bossMaxHp);
        }
        this.checkDoor2Exit();
    }

    /** L'ange est le boss de cette salle : le serveur suit ses PV, sa position et ses attaques spéciales. */
    protected syncBoss() {
        return this.angel;
    }

    // ── Spawn position ────────────────────────────────────────────────────────

    // Une seule entrée réelle pour l'instant (door_1, depuis Dungeon9 via
    // door_key_1), le PlayerSpawn du Tiled est déjà placé juste devant, pas
    // besoin de la logique à deux entrées de Dungeon4Scene.deriveSpawn.
    private deriveSpawn(): void {
        this.spawnAtMapObject(dungeon11Data.layers as TiledLayer[]);
    }

    // ── Angel ─────────────────────────────────────────────────────────────────

    private spawnAngel(): void {
        const { pos, hp, dropType, dropCount } = readBossSpawn(dungeon11Data.layers as TiledLayer[], "angel");
        this.bossMaxHp     = hp;
        this.bossDropType  = dropType;
        this.bossDropCount = dropCount;

        this.angel = new Angel(this, pos.x, pos.y, (dx, dy) => this.onAngelDeath(dx, dy), hp);
        this.angel.id = "Dungeon11Scene-angel";
    }

    // ── Doors ─────────────────────────────────────────────────────────────────

    private spawnDoors(): void {
        this.door2Zone = Door.spawnBossExitZone(this, dungeon11Data.layers as TiledLayer[]);
    }

    // ── Angel death ───────────────────────────────────────────────────────────

    /** Un boss déjà mort quand on arrive (reconnexion) : le serveur l'a annoncé, on rejoue sa mort. */
    private syncBossDeath(): void {
        if (this.angel.sprite.active && this.multiplayerSync?.getRemoteState(`${this.angel.id}-dead`))
            this.angel.forceDie();
    }

    private onAngelDeath(dx: number, dy: number): void {
        this.bossDefeated = true;

        this.spawnBossLoot(dx, dy, this.bossDropType, this.bossDropCount, this.angel.id);

        this.bossBar.hide();

        // door_2 seule s'ouvre (voir spawnDoors) ; door_1 reste scellée pour
        // toujours, pas de retour possible vers Dungeon9 après le combat.
        if (this.door2Zone)
            this.door2Zone.setActive(true);
    }

    // ── Door-2 exit (top → Dungeon12) ────────────────────────────────────────

    private checkDoor2Exit(): void {
        this.checkExitZone(this.door2Zone, "Dungeon12Scene", { fromDungeon11: true });
    }
}

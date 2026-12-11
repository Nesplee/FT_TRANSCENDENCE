/**
 * File: Dungeon3Scene.ts
 *
 * Role: Third dungeon. All content driven by dungeon3.json (Tiled export).
 *
 * Mechanics specific to this scene:
 *   - chest_1 always present, press E to open and collect items
 *   - switch_1 triggers once: spawns enemy group + reveals chest_2
 *   - chest_2 appears after switch → press E to open
 *   - Transition back to Dungeon2Scene (exit door with target="dungeon2")
 *
 * Shared logic (walls, drops, camera, input, game-over) lives in BaseScene.
 * Chests/switches are built from reusable entities, see Chest, FloorSwitch.
 */

import Phaser from "phaser";
import dungeon3Data from "../../maps/dungeon3.json";
import { Chest }       from "../../interactive/Chest";
import { FloorSwitch, type ChestSwitchEntry } from "../../interactive/FloorSwitch";
import {
    type TiledLayer,
} from "../../maps/mapUtils";
import { BaseScene, type DoorTargets } from "../BaseScene";

// ─────────────────────────────────────────────────────────────────────────────

export default class Dungeon3Scene extends BaseScene {

    private walls!: Phaser.Physics.Arcade.StaticGroup;

    private switchEntries:   ChestSwitchEntry[]          = [];

    constructor() { super("Dungeon3Scene"); }

    // ── Phaser lifecycle ──────────────────────────────────────────────────────

    init(): void {
        super.init();
        this.switchEntries   = [];
        this.deriveSpawn();
    }

    preload(): void {
        this.load.image("dungeon3",         "src/game/assets/maps/dungeon3.png");
        this.preloadCommon();
        this.load.spritesheet("bat",        "src/game/assets/enemies/bat.png",    { frameWidth: 32, frameHeight: 32 });
        FloorSwitch.preload(this);
        Chest.preload(this);
    }

    create(): void {
        this.createBackground("dungeon3");

        this.walls = this.buildWalls(dungeon3Data.layers as TiledLayer[]);

        this.createPlayerAndHud();

        this.addChests(dungeon3Data.layers as TiledLayer[]);
        FloorSwitch.addChestSwitches(this, this.switchEntries, dungeon3Data.layers as TiledLayer[]);

        this.physics.add.collider(this.player.sprite, this.walls);
        this.addBoxColliders(this.walls);

        this.setupTransition();
        this.setupCamera();
        this.setupInput();
        this.hud.update(this.player.hp);
    }

    protected onUpdate(): void {
        this.updateSwitches();
        this.checkChestInteraction(Phaser.Input.Keyboard.JustDown(this.actionKey));
    }

    // ── Spawn position ────────────────────────────────────────────────────────

    private deriveSpawn(): void {
        this.spawnAtMapObject(dungeon3Data.layers as TiledLayer[]);
    }

    // ── Switches ──────────────────────────────────────────────────────────────

    /** Quand le serveur annonce l'interrupteur enfoncé, le coffre caché apparaît ici (les ennemis, eux, viennent du serveur). */
    private updateSwitches(): void {
        FloorSwitch.updateChestSwitches(this.switchEntries, id => this.onObjectState(id),
            name => this.addChestByName(dungeon3Data.layers as TiledLayer[], name));
    }

    // ── Transition back to Dungeon 2 ──────────────────────────────────────────

    private static readonly DOOR_TARGETS: DoorTargets = {
        door_1: { scene: "Dungeon2Scene", data: { fromDungeon3: true } },
    };

    private setupTransition(): void {
        this.addDoorTransitions(dungeon3Data.layers as TiledLayer[], Dungeon3Scene.DOOR_TARGETS);
    }
}

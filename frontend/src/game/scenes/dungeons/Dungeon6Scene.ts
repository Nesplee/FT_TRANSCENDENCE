/**
 * File: Dungeon6Scene.ts
 *
 * Role: Sixth dungeon. All content driven by dungeon6.json (Tiled export).
 *
 * Mechanics specific to this scene:
 *   - chest_1 and chest_2 always present, press E to open and collect items
 *   - Arbok enemies (ground snake, sprite identique à Bat), patrouille simulée par
 *     le serveur (horizontale ou verticale selon la propriété "behaviour")
 *   - Transition to MainScene (door_1 → village door_4), to Dungeon8Scene
 *     (door_2 → dungeon8 door_1), and to Dungeon7Scene (door_3 → dungeon7 door_1).
 *
 * Shared logic (walls, drops, camera, input, game-over) lives in BaseScene.
 * Chests are built from the reusable Chest entity.
 */

import Phaser from "phaser";
import dungeon6Data from "../../maps/dungeon6.json";
import { Chest }       from "../../interactive/Chest";
import {
    
    type TiledLayer,
    
} from "../../maps/mapUtils";
import { BaseScene, type DoorTargets } from "../BaseScene";

export default class Dungeon6Scene extends BaseScene {

    private walls!: Phaser.Physics.Arcade.StaticGroup;

    constructor() { super("Dungeon6Scene"); }

    // ── Phaser lifecycle ──────────────────────────────────────────────────────

    init(data?: { fromDungeon8?: boolean; fromDungeon7?: boolean }): void {
        super.init();
        this.deriveSpawn(data?.fromDungeon8 ?? false, data?.fromDungeon7 ?? false);
    }

    preload(): void {
        this.load.image("dungeon6",         "src/game/assets/maps/dungeon6.png");
        this.preloadCommon();
        this.load.spritesheet("arbok",      "src/game/assets/enemies/arbok.png",  { frameWidth: 32, frameHeight: 32 });
        Chest.preload(this);
    }

    create(): void {
        this.createBackground("dungeon6");

        this.walls = this.buildWalls(dungeon6Data.layers as TiledLayer[]);

        this.createPlayerAndHud();

        this.addChests(dungeon6Data.layers as TiledLayer[]);

        this.physics.add.collider(this.player.sprite, this.walls);
        this.addBoxColliders(this.walls);

        this.setupTransition();
        this.setupCamera();
        this.setupInput();
        this.hud.update(this.player.hp);
    }

    protected onUpdate(): void {
        this.checkChestInteraction(Phaser.Input.Keyboard.JustDown(this.actionKey));
    }

    // ── Spawn position ────────────────────────────────────────────────────────

    // Arrivée par une porte : une tuile à côté, sinon l'overlap de sa zone renverrait aussitôt dans la salle d'avant.
    private deriveSpawn(fromDungeon8: boolean, fromDungeon7: boolean): void {
        if (fromDungeon8 && this.spawnBesideDoor(dungeon6Data.layers as TiledLayer[], "door_2", "left"))   // door_2 : mur est
            return;
        if (fromDungeon7 && this.spawnBesideDoor(dungeon6Data.layers as TiledLayer[], "door_3", "up"))     // door_3 : mur sud
            return;
        this.spawnAtMapObject(dungeon6Data.layers as TiledLayer[]);
    }

    // ── Transitions (door_1 → village, door_2 → Dungeon8) ────────────────────

    private static readonly DOOR_TARGETS: DoorTargets = {
        door_1: { scene: "MainScene",     data: { fromDungeon6: true } },
        door_2: { scene: "Dungeon8Scene", data: {} },
        door_3: { scene: "Dungeon7Scene", data: {} },
    };

    private setupTransition(): void {
        this.addDoorTransitions(dungeon6Data.layers as TiledLayer[], Dungeon6Scene.DOOR_TARGETS);
    }
}

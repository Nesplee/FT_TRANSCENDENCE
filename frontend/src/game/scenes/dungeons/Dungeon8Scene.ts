/**
 * File: Dungeon8Scene.ts
 *
 * Role: huitième donjon (dungeon8.json).
 *
 *   - Arbok (voir Dungeon6Scene) et Electrode (télégraphe puis auto-destruction), simulés par le serveur ; vase_1 cassable.
 *   - lever_1 et lever_2 ouvrent définitivement barred_door_1 ; switch_1 révèle chest_1 ; chest_2 toujours présent.
 *   - Retour vers Dungeon6Scene (door_1 → door_2).
 *
 * Logique commune (murs, butin, caméra, clavier, game over) : BaseScene.
 */

import Phaser from "phaser";
import dungeon8Data from "../../maps/dungeon8.json";
import { Vase }         from "../../interactive/Vase";
import { Door }         from "../../interactive/Door";
import { Lever }        from "../../interactive/Lever";
import { FloorSwitch, type ChestSwitchEntry } from "../../interactive/FloorSwitch";
import { Chest }        from "../../interactive/Chest";
import {
    
    type TiledLayer,
    
} from "../../maps/mapUtils";
import { BaseScene, type DoorTargets } from "../BaseScene";

export default class Dungeon8Scene extends BaseScene {

    private walls!: Phaser.Physics.Arcade.StaticGroup;

    private vases:          Vase[]                 = [];
    private barredDoors:    Map<string, Door>       = new Map();
    private levers:         Lever[]                 = [];
    private switchEntries:  ChestSwitchEntry[]      = [];

    constructor() { super("Dungeon8Scene"); }

    // ── Phaser lifecycle ──────────────────────────────────────────────────────

    init(data?: { fromDungeon9?: boolean }): void {
        super.init();
        this.vases           = [];
        this.barredDoors     = new Map();
        this.levers          = [];
        this.switchEntries   = [];
        this.deriveSpawn(data?.fromDungeon9 ?? false);
    }

    preload(): void {
        this.load.image("dungeon8",         "src/game/assets/maps/dungeon8.png");
        this.preloadCommon();
        this.load.spritesheet("arbok",      "src/game/assets/enemies/arbok.png",   { frameWidth: 32, frameHeight: 32 });
        this.load.spritesheet("electrode",  "src/game/assets/enemies/electrode.png", { frameWidth: 32, frameHeight: 32 });
        this.load.spritesheet("explosion",  "src/game/assets/effects/explosion.png", { frameWidth: 37, frameHeight: 51 });
        Vase.preload(this);
        FloorSwitch.preload(this);
        Lever.preload(this);
        Chest.preload(this);
    }

    create(): void {
        this.createBackground("dungeon8");

        this.walls = this.buildWalls(dungeon8Data.layers as TiledLayer[]);

        this.createPlayerAndHud();

        Door.addBarredDoors(this, this.barredDoors, dungeon8Data.layers as TiledLayer[]);
        Lever.addLevers(this, this.levers, dungeon8Data.layers as TiledLayer[]);
        this.addChests(dungeon8Data.layers as TiledLayer[]);
        FloorSwitch.addChestSwitches(this, this.switchEntries, dungeon8Data.layers as TiledLayer[]);
        Vase.addVases(this, this.vases, dungeon8Data.layers as TiledLayer[], this.player.sprite);

        this.physics.add.collider(this.player.sprite, this.walls);
        this.barredDoors.forEach(door => this.physics.add.collider(this.player.sprite, door.group));
        this.addBoxColliders(this.walls);

        this.setupTransition();
        this.setupCamera();
        this.setupInput();
        this.hud.update(this.player.hp);
    }

    protected onUpdate(): void {
        this.checkVaseInteraction();
        this.updateSwitches();
        const actionPressed = Phaser.Input.Keyboard.JustDown(this.actionKey);
        this.checkLeverInteraction(actionPressed);
        this.checkChestInteraction(actionPressed);
    }

    // ── Spawn position ────────────────────────────────────────────────────────

    // Arrivée par door_2 (mur est) : une tuile à côté, sinon l'overlap de sa zone renverrait aussitôt vers Dungeon9.
    private deriveSpawn(fromDungeon9: boolean): void {
        if (fromDungeon9 && this.spawnBesideDoor(dungeon8Data.layers as TiledLayer[], "door_2", "left"))
            return;
        this.spawnAtMapObject(dungeon8Data.layers as TiledLayer[]);
    }

    // ── Barred door + levers ─────────────────────────────────────────────────

    /**
     * Press E near a lever to permanently open the matching barred door.
     * Un levier activé par un AUTRE joueur de la party doit s'activer ici aussi
     * (porte ouverte pour tout le monde), voir Dungeon2Scene.checkLeverInteraction.
     */
    private checkLeverInteraction(actionPressed: boolean): void {
        Lever.checkLeverInteraction(this, this.levers, actionPressed, this.player.sprite, this.multiplayerSync, lever => {
            this.barredDoors.get(lever.targetName)?.openWithImage("barred-door-opened");
        });
    }

    // ── Switches ──────────────────────────────────────────────────────────────

    /** Un interrupteur déclenché par un AUTRE joueur doit aussi révéler le coffre ici. */
    private updateSwitches(): void {
        FloorSwitch.updateChestSwitches(this.switchEntries, id => this.onObjectState(id),
            name => this.addChestByName(dungeon8Data.layers as TiledLayer[], name));
    }

    /** Un vase brisé (par n'importe quel joueur, moi compris) doit se briser ici aussi. */
    private checkVaseInteraction(): void {
        Vase.checkVaseInteraction(this.vases, this.multiplayerSync, (x, y, type, dropId) => this.spawnSpecificDrop(x, y, type, dropId));
    }

    // ── Transitions (door_1 → Dungeon6, door_2 → Dungeon9) ───────────────────

    private static readonly DOOR_TARGETS: DoorTargets = {
        door_1: { scene: "Dungeon6Scene", data: { fromDungeon8: true } },
        door_2: { scene: "Dungeon9Scene", data: {} },
    };

    private setupTransition(): void {
        this.addDoorTransitions(dungeon8Data.layers as TiledLayer[], Dungeon8Scene.DOOR_TARGETS);
    }
}

/**
 * File: Dungeon2Scene.ts
 *
 * Role: Second dungeon. All content driven by dungeon2.json (Tiled export).
 *
 * Mechanics specific to this scene:
 *   - Barred doors (lever-activated, permanent)
 *   - Pressure-plate doors (floor switch, closes when stepped off)
 *   - Floor switches: open a pressure-plate door, or (spawn mode) let the SERVER spawn an enemy group
 *   - Woodman and Bat enemies, simulated by the server (the client only displays them)
 *   - Transition back to DungeonScene (door_1)
 *
 * Shared logic (walls, boxes, drops, camera, input, game-over) lives in BaseScene.
 * Map objects (doors, switches, levers, chests) are built from small reusable
 * entities in entities/, see Door, FloorSwitch, Lever, Chest.
 */

import Phaser from "phaser";
import dungeon2Data from "../../maps/dungeon2.json";
import { Door }        from "../../interactive/Door";
import { FloorSwitch } from "../../interactive/FloorSwitch";
import { Lever }       from "../../interactive/Lever";
import { Chest }       from "../../interactive/Chest";
import {
    MAP_W, MAP_H, COLS, ROWS,
    type TiledLayer,
    getObjects, getProp, objCenter, objScreenSize,
} from "../../maps/mapUtils";
import { BaseScene, type DoorTargets } from "../BaseScene";

/** Floor switch, opens/closes a door. (Un interrupteur qui fait apparaître des ennemis n'a plus de logique ici : le serveur les crée.) */
interface D2SwitchEntry {
    sw:         FloorSwitch;
    targetDoor: string;
}

// ─────────────────────────────────────────────────────────────────────────────

export default class Dungeon2Scene extends BaseScene {

    private walls!: Phaser.Physics.Arcade.StaticGroup;

    private levers:            Lever[]                 = [];
    private barredDoors:       Map<string, Door>        = new Map();
    private doorSwitchEntries: Map<string, Door>        = new Map();
    private switchEntries:     D2SwitchEntry[]          = [];

    // Zone de sortie de chaque porte à interrupteur, active seulement quand la porte est ouverte.
    private transitionZones: Map<string, Phaser.GameObjects.Zone> = new Map();

    constructor() { super("Dungeon2Scene"); }

    // ── Phaser lifecycle ──────────────────────────────────────────────────────

    init(data?: { fromDungeon3?: boolean; fromDungeon4?: boolean }): void {
        super.init();
        this.levers               = [];
        this.barredDoors          = new Map();
        this.doorSwitchEntries    = new Map();
        this.switchEntries        = [];
        this.transitionZones      = new Map();
        this.deriveSpawn(data?.fromDungeon3 ?? false, data?.fromDungeon4 ?? false);
    }

    preload(): void {
        this.load.image("dungeon2",           "src/game/assets/maps/dungeon2.png");
        this.preloadCommon();
        this.load.spritesheet("woodman",      "src/game/assets/enemies/woodman.png", { frameWidth: 32, frameHeight: 32 });
        this.load.spritesheet("bat",          "src/game/assets/enemies/bat.png",     { frameWidth: 32, frameHeight: 32 });
        this.load.image("box-sprite",         "src/game/assets/objects/box.png");
        FloorSwitch.preload(this);
        Lever.preload(this);
        this.load.image("barred-door-closed", "src/game/assets/objects/switch_door_closed.png");
        this.load.image("switch-door-opened", "src/game/assets/objects/switch_door_opened.png");
        Chest.preload(this);
    }

    create(): void {
        this.createBackground("dungeon2");

        this.walls = this.buildWalls(dungeon2Data.layers as TiledLayer[]);

        this.createPlayerAndHud();

        Door.addBarredDoors(this, this.barredDoors, dungeon2Data.layers as TiledLayer[]);
        this.addDoorSwitches();
        Lever.addLevers(this, this.levers, dungeon2Data.layers as TiledLayer[]);
        this.addSwitches();
        this.addChests(dungeon2Data.layers as TiledLayer[]);
        this.addBoxes(dungeon2Data.layers as TiledLayer[]);

        // ── Colliders ────────────────────────────────────────────────────────
        this.physics.add.collider(this.player.sprite, this.walls);

        this.barredDoors.forEach(door => {
            this.physics.add.collider(this.player.sprite, door.group);
        });

        this.doorSwitchEntries.forEach(door => {
            this.physics.add.collider(this.player.sprite, door.group);
        });

        this.addBoxColliders(this.walls, [
            ...Array.from(this.barredDoors.values()).map(d => d.group),
            ...Array.from(this.doorSwitchEntries.values()).map(d => d.group),
        ]);
        this.setupTransition();
        this.transitionZones = this.addSwitchDoorTransitions(dungeon2Data.layers as TiledLayer[], Dungeon2Scene.SWITCH_DOOR_TARGETS);
        this.setupCamera();
        this.setupInput();
        this.hud.update(this.player.hp);
    }

    /**
     * Synchronise l'état des interactifs et envoie une demande touche 'E'
     */
    protected onUpdate(): void {
        this.updateSwitches();
        const actionPressed = Phaser.Input.Keyboard.JustDown(this.actionKey);
        this.checkLeverInteraction(actionPressed);
        this.checkChestInteraction(actionPressed);
    }

    // ── Spawn position ────────────────────────────────────────────────────────

    private deriveSpawn(fromDungeon3 = false, fromDungeon4 = false): void {
        const tileW = MAP_W / COLS;
        const tileH = MAP_H / ROWS;

        if (fromDungeon3 && this.spawnBesideDoor(dungeon2Data.layers as TiledLayer[], "door_2", "right", 2, "center"))
            return;
        if (fromDungeon4 && this.spawnBesideDoor(dungeon2Data.layers as TiledLayer[], "door_switch_1", "down", 2, "center"))
            return;
        if (this.spawnAtMapObject(dungeon2Data.layers as TiledLayer[]))
            return;

        this.spawnX = 10 * tileW + tileW / 2;
        this.spawnY = 17 * tileH + tileH / 2;
    }

    // ── Map objects ───────────────────────────────────────────────────────────

    /** Pressure-plate door, opened by a floor switch, closes when stepped off. */
    private addDoorSwitches(): void {
        getObjects(dungeon2Data.layers as TiledLayer[], "Interactive")
            .filter(o => o.type === "door_switch")
            .forEach(obj => {
                const c = objCenter(obj);
                const s = objScreenSize(obj);
                this.doorSwitchEntries.set(obj.name, new Door(this, c.x, c.y, s.w, s.h, {
                    closedTexture: "barred-door-closed",
                    openTexture:   "switch-door-opened",
                }));
            });
    }

    /**
     * Floor switches, two behaviours based on their target property:
     *  - target matches a door_switch name → pressure-plate door
     *  - anything else                     → spawn mode: the server spawns the enemies, the switch opens no door
     */
    private addSwitches(): void {
        getObjects(dungeon2Data.layers as TiledLayer[], "Interactive")
            .filter(o => o.type === "switch")
            .forEach((obj, i) => {
                const c      = objCenter(obj);
                const s      = objScreenSize(obj);
                const target = getProp<string>(obj, "target") ?? "";
                // Index de spawn = même ordre chez tous les clients (même JSON Tiled) ⇒ même id sans coordination réseau.
                const sw = new FloorSwitch(this, c.x, c.y, s.w, s.h, `Dungeon2Scene-switch-${i}`);

                // Spawn mode (le serveur fait apparaître le groupe) : l'interrupteur n'ouvre aucune porte.
                this.switchEntries.push({ sw, targetDoor: this.doorSwitchEntries.has(target) ? target : "" });
            });
    }

    // ── Per-frame switch update ───────────────────────────────────────────────

    private updateSwitches(): void {
        this.switchEntries.forEach(entry => {
            const isOn = entry.sw.poll(id => this.onObjectState(id));
            if (isOn === undefined)
                return;

            if (!entry.targetDoor)
                return;
            const door = this.doorSwitchEntries.get(entry.targetDoor);
            if (!door)
                return;
            if (isOn)
                door.open();
            else
                door.close();
            this.transitionZones.get(entry.targetDoor)?.setActive(isOn);
        });
    }

    // ── Lever interaction ─────────────────────────────────────────────────────

    /**
     * Press E near a lever to permanently open the matching barred door.
     * Un levier activé par un AUTRE joueur de la party doit s'activer ici aussi
     * (porte ouverte pour tout le monde), d'où la vérification à chaque frame,
     * pas seulement quand CE joueur appuie sur E.
     */
    private checkLeverInteraction(actionPressed: boolean): void {
        Lever.checkLeverInteraction(this, this.levers, actionPressed, this.player.sprite, this.multiplayerSync, lever => {
            this.barredDoors.forEach((door, name) => {
                if (name.startsWith(lever.targetName))   // couvre aussi le nom exact
                    door.openWithImage("barred-door-opened");
            });
        });
    }

    // ── Transitions (door_1 → Dungeon1, door_2 → Dungeon3) ───────────────────

    private static readonly DOOR_TARGETS: DoorTargets = {
        door_1: { scene: "DungeonScene", data: { fromDungeon2: true } },
        door_2: { scene: "Dungeon3Scene", data: {} },
    };

    private static readonly SWITCH_DOOR_TARGETS: DoorTargets = {
        door_switch_1: { scene: "Dungeon4Scene", data: {} },
    };

    private setupTransition(): void {
        this.addDoorTransitions(dungeon2Data.layers as TiledLayer[], Dungeon2Scene.DOOR_TARGETS);
    }
}

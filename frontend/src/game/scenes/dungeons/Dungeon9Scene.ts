/**
 * File: Dungeon9Scene.ts
 *
 * Role: neuvième donjon (dungeon9.json). Carte 40×30 tuiles (monde et caméra plus grands, tuiles à la taille standard).
 *
 * Spécifique à cette scène :
 *   - Arbok, Electrode, Machamp (patrouille puis poursuite + dash) et Gengar (téléport + frappe), simulés par le serveur ;
 *     vase_1 cassable.
 *   - switch_1 révèle chest_2 et fait apparaître le Machamp d'embuscade (spawn_enemy_4) ; chest_1 toujours présent.
 *   - door_key_1 (touche E) s'ouvre définitivement et mène à la salle du boss (Dungeon11Scene).
 *   - Portes : door_1 ↔ Dungeon8Scene, door_2 ↔ Dungeon10Scene (voir DOOR_TARGETS / deriveSpawn).
 *
 * Logique commune (murs, butin, caméra, clavier, game over) : BaseScene.
 */

import Phaser from "phaser";
import dungeon9Data from "../../maps/dungeon9.json";
import { Gengar }       from "../../entities/enemies/Gengar";
import { Vase }         from "../../interactive/Vase";
import { Door }         from "../../interactive/Door";
import { FloorSwitch, type ChestSwitchEntry } from "../../interactive/FloorSwitch";
import { Chest }        from "../../interactive/Chest";
import { playerState }  from "../../PlayerState";
import {
    SRC_TILE, SCALE_X, SCALE_Y,
    type TiledLayer,
    addObjectZone, getObjects, objCenter, objScreenSize,
} from "../../maps/mapUtils";
import { BaseScene, type DoorTargets } from "../BaseScene";
import { checkNetworkedTrigger } from "../../network/GameSync";

const COLS9 = dungeon9Data.width;
const ROWS9 = dungeon9Data.height;

// Taille réelle du monde : mêmes tuiles qu'ailleurs (SCALE_X/Y) mais plus nombreuses (40×30 au lieu de 30×20),
// donc monde et caméra grandissent, contrairement au MAP_W/MAP_H fixe des autres donjons.
const WORLD_W = SCALE_X * SRC_TILE * COLS9;
const WORLD_H = SCALE_Y * SRC_TILE * ROWS9;

export default class Dungeon9Scene extends BaseScene {

    private walls!: Phaser.Physics.Arcade.StaticGroup;

    private vases:         Vase[]                    = [];
    private doorKeys:      Map<string, Door>          = new Map();
    private doorKeyZones:  Map<string, Phaser.GameObjects.Zone> = new Map();
    private doorKeyOpened: Set<string>                = new Set();
    // Zone de passage une fois la porte ouverte, distincte de doorKeyZones (ouverture avec E, par proximité) ;
    // inactive tant que la porte est fermée (voir addDoorKeys/checkDoorKeyInteraction).
    private doorKeyExitZones: Map<string, Phaser.GameObjects.Zone> = new Map();
    private switchEntries: ChestSwitchEntry[]         = [];

    constructor() { super("Dungeon9Scene"); }

    // ── Phaser lifecycle ──────────────────────────────────────────────────────

    init(data?: { fromDungeon10?: boolean }): void {
        super.init();
        this.vases           = [];
        this.doorKeys        = new Map();
        this.doorKeyZones    = new Map();
        this.doorKeyOpened   = new Set();
        this.doorKeyExitZones = new Map();
        this.switchEntries   = [];
        this.deriveSpawn(data?.fromDungeon10 ?? false);
    }

    preload(): void {
        this.load.image("dungeon9",         "src/game/assets/maps/dungeon9.png");
        this.preloadCommon();
        this.load.spritesheet("arbok",      "src/game/assets/enemies/arbok.png",   { frameWidth: 32, frameHeight: 32 });
        this.load.spritesheet("electrode",  "src/game/assets/enemies/electrode.png", { frameWidth: 32, frameHeight: 32 });
        this.load.spritesheet("machamp",    "src/game/assets/enemies/machamp.png", { frameWidth: 32, frameHeight: 32 });
        this.load.spritesheet("gengar",     "src/game/assets/enemies/gengar.png",  { frameWidth: 32, frameHeight: 32 });
        this.load.spritesheet("explosion",  "src/game/assets/effects/explosion.png", { frameWidth: 37, frameHeight: 51 });
        Vase.preload(this);
        FloorSwitch.preload(this);
        this.load.image("door-key-opened",   "src/game/assets/objects/door_key_opened.png");
        Chest.preload(this);
    }

    create(): void {
        this.createBackground("dungeon9", WORLD_W, WORLD_H);

        this.walls = this.buildWalls(dungeon9Data.layers as TiledLayer[], COLS9, ROWS9);

        this.createPlayerAndHud();

        this.addDoorKeys();
        this.addChests(dungeon9Data.layers as TiledLayer[]);
        FloorSwitch.addChestSwitches(this, this.switchEntries, dungeon9Data.layers as TiledLayer[]);
        Vase.addVases(this, this.vases, dungeon9Data.layers as TiledLayer[], this.player.sprite);

        this.physics.add.collider(this.player.sprite, this.walls);
        this.doorKeys.forEach(door => this.physics.add.collider(this.player.sprite, door.group));
        this.addBoxColliders(this.walls);

        this.setupTransition();
        this.setupCamera(WORLD_W, WORLD_H);
        this.setupInput();
        this.hud.update(this.player.hp);
    }

    protected onUpdate(): void {
        this.checkVaseInteraction();
        this.updateSwitches();
        const actionPressed = Phaser.Input.Keyboard.JustDown(this.actionKey);
        this.checkDoorKeyInteraction(actionPressed);
        this.checkDoorKeyExits();
        this.checkChestInteraction(actionPressed);

        // Disparition / réapparition du Gengar : le serveur annonce le fondu (object_state `<id>-vanish`).
        this.enemies.forEach(e => {
            if (e instanceof Gengar)
                e.setRemoteVanishFx(this.multiplayerSync?.getRemoteState(`${e.id}-vanish`) ?? false);
        });
    }

    // ── Spawn position ────────────────────────────────────────────────────────

    // Pas de layer PlayerSpawn ici : on apparaît à une tuile de la porte empruntée (door_1 depuis Dungeon8, door_2 depuis
    // Dungeon10). door_key_1 n'a pas de retour : Dungeon11 est à sens unique.
    private deriveSpawn(fromDungeon10: boolean): void {
        if (fromDungeon10 && this.spawnBesideDoor(dungeon9Data.layers as TiledLayer[], "door_2", "up"))   // door_2 : mur sud
            return;
        this.spawnBesideDoor(dungeon9Data.layers as TiledLayer[], "door_1", "right");                     // door_1 : mur ouest
    }

    // ── Vases (dans le layer EnemySpawn sur cette map) ───────────────────────

    /** Un vase brisé (par n'importe quel joueur, moi compris) doit se briser ici aussi. */
    private checkVaseInteraction(): void {
        Vase.checkVaseInteraction(this.vases, this.multiplayerSync, (x, y, type, dropId) => this.spawnSpecificDrop(x, y, type, dropId));
    }

    // ── Door key (porte à ouvrir directement avec E, pas de levier séparé) ──

    private addDoorKeys(): void {
        getObjects(dungeon9Data.layers as TiledLayer[], "Interactive")
            .filter(o => o.type === "door_key")
            .forEach(obj => {
                const c    = objCenter(obj);
                const s    = objScreenSize(obj);
                this.doorKeys.set(obj.name, new Door(this, c.x, c.y, s.w, s.h));

                const zone = this.add.zone(c.x, c.y, s.w * 1.5, s.h * 1.5);
                this.physics.world.enable(zone);
                (zone.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
                this.doorKeyZones.set(obj.name, zone);

                // Zone de sortie vers Dungeon11 (voir DOOR_KEY_TARGETS) : taille exacte de la porte, comme setupTransition,
                // inactive tant que la porte n'est pas ouverte (voir checkDoorKeyInteraction).
                if (Dungeon9Scene.DOOR_KEY_TARGETS[obj.name]) {
                    this.doorKeyExitZones.set(obj.name, addObjectZone(this, obj).setActive(false));
                }
            });
    }

    /**
     * E près d'une porte à clé l'ouvre pour toute la party, à condition d'avoir la clé du coffre doré de Dungeon10 (sinon E
     * ne fait rien). La clé est partagée par la party (voir game-main.tsx 'key_state'), et c'est le serveur qui la consomme.
     */
    private checkDoorKeyInteraction(actionPressed: boolean): void {
        this.doorKeys.forEach((door, name) => {
            if (this.doorKeyOpened.has(name))
                return;

            const zone = this.doorKeyZones.get(name);
            const hasKey = playerState.keys > 0;
            const pressedHere = actionPressed && hasKey && !!zone && this.physics.overlap(this.player.sprite, zone);
            if (!checkNetworkedTrigger(pressedHere, `Dungeon9Scene-${name}`, this.multiplayerSync))
                return;

            this.doorKeyOpened.add(name);
            door.openWithImage("door-key-opened");
            this.doorKeyExitZones.get(name)?.setActive(true);
        });
    }

    // ── Sortie via une porte à clé ouverte (door_key_1 → Dungeon11) ──────────

    private static readonly DOOR_KEY_TARGETS: DoorTargets = {
        door_key_1: { scene: "Dungeon11Scene", data: { fromDungeon9: true } },
    };

    private checkDoorKeyExits(): void {
        this.doorKeyExitZones.forEach((zone, name) => {
            const target = Dungeon9Scene.DOOR_KEY_TARGETS[name];
            if (target)
                this.checkExitZone(zone, target.scene, target.data);
        });
    }

    // ── Switch (révèle chest_2 + embuscade spawn_enemy_4) ────────────────────

    /** Quand le serveur annonce l'interrupteur enfoncé, le coffre caché apparaît ici (l'embuscade vient du serveur). */
    private updateSwitches(): void {
        FloorSwitch.updateChestSwitches(this.switchEntries, id => this.onObjectState(id),
            name => this.addChestByName(dungeon9Data.layers as TiledLayer[], name));
    }

    // ── Transitions (door_1 → Dungeon8, door_2 → Dungeon10) ──────────────────

    private static readonly DOOR_TARGETS: DoorTargets = {
        door_1: { scene: "Dungeon8Scene",  data: { fromDungeon9: true } },
        door_2: { scene: "Dungeon10Scene", data: { fromDungeon9: true } },
    };

    private setupTransition(): void {
        this.addDoorTransitions(dungeon9Data.layers as TiledLayer[], Dungeon9Scene.DOOR_TARGETS);
    }
}

/**
 * File: DungeonScene.ts
 *
 * Role: First dungeon level. All content driven by dungeon.json (Tiled export).
 *
 * Mechanics specific to this scene:
 *   - Floor switches (pressure plates) that open door_switch doors
 *   - Transition → Village (door_1) and → Dungeon2 (door_switch_1 when open)
 *   - Spawn position derived from entry point (Village or Dungeon2)
 *
 * Les ennemis ne sont PAS créés ici : le serveur les simule et les annonce (voir BaseScene.createServerEnemy).
 * Shared logic (walls, boxes, drops, camera, input, game-over) lives in BaseScene.
 * Doors/switches are built from reusable entities, see Door, FloorSwitch.
 */

import Phaser from "phaser";
import dungeonData from "../../maps/dungeon.json";
import { Door }        from "../../interactive/Door";
import { FloorSwitch } from "../../interactive/FloorSwitch";
import {
    MAP_W, MAP_H, COLS, ROWS, 
    type TiledLayer,
    getObjects, getProp, objCenter, objScreenSize,
} from "../../maps/mapUtils";
import { BaseScene, type DoorTargets } from "../BaseScene";

/** Un interrupteur au sol lié à la porte qu'il ouvre/ferme. */
interface SwitchEntry {
    sw:         FloorSwitch;
    targetDoor: string;
}

// ─────────────────────────────────────────────────────────────────────────────

export default class DungeonScene extends BaseScene {

    private switchEntries:   SwitchEntry[]      = [];
    private doorEntries:     Map<string, Door>  = new Map();
    private transitionZones: Map<string, Phaser.GameObjects.Zone> = new Map();

    constructor() { super("DungeonScene"); }

    // ── Phaser lifecycle ──────────────────────────────────────────────────────

    init(data?: { fromDungeon2?: boolean }): void {
        super.init();
        this.switchEntries   = [];
        this.doorEntries     = new Map();
        this.transitionZones = new Map();
        this.deriveSpawn(data?.fromDungeon2 ?? false);
    }
    
    preload(): void {
        this.load.image("dungeon",            "src/game/assets/maps/dungeon.png");
        this.preloadCommon();
        this.load.spritesheet("woodman",      "src/game/assets/enemies/woodman.png", { frameWidth: 32, frameHeight: 32 });
        this.load.image("box-sprite",         "src/game/assets/objects/box.png");
        FloorSwitch.preload(this);
        this.load.image("switch-door-closed", "src/game/assets/objects/switch_door_closed.png");
        this.load.image("switch-door-opened", "src/game/assets/objects/switch_door_opened.png");
    }

    // créer la scène du donjon quand elle démarre 
    // fonds, murs, players, HUD, caisses, portes, interrupteurs, collisions, transitions, caméra et contrôles
    create(): void {
        // ajoute l'image de fond défini par dungeon
        this.createBackground("dungeon");

        const walls = this.buildWalls(dungeonData.layers as TiledLayer[]);

        this.createPlayerAndHud();

        this.addBoxes(dungeonData.layers as TiledLayer[]);
        this.addDoors();
        this.addSwitches();

        // ── Colliders ────────────────────────────────────────────────────────
        this.physics.add.collider(this.player.sprite, walls);

        this.doorEntries.forEach(door => {
            this.physics.add.collider(this.player.sprite, door.group);
        });

        this.addBoxColliders(walls, Array.from(this.doorEntries.values()).map(d => d.group));
        this.setupTransitions();
        this.setupCamera();
        this.setupInput(); 

        this.hud.update(this.player.hp);
    }

    protected onUpdate(): void {
        this.updateSwitches();
    }

    // ── Spawn position ────────────────────────────────────────────────────────

    /*Détermine la position oû le joueur doit apparaitre dans la map*/
    private deriveSpawn(fromDungeon2: boolean): void {
        const tileW = MAP_W / COLS;
        const tileH = MAP_H / ROWS;

        // Le joueur vient du donjon 2 : il apparaît juste sous la porte à interrupteur.
        if (fromDungeon2 && this.spawnBesideDoor(dungeonData.layers as TiledLayer[], "door_switch_1", "down"))
            return;

        // Sinon, au point PlayerSpawn de la carte.
        if (this.spawnAtMapObject(dungeonData.layers as TiledLayer[]))
            return;

        this.spawnX = 17 * tileW + tileW / 2;
        this.spawnY = 17 * tileH + tileH / 2;
    }

    // ── Map objects ───────────────────────────────────────────────────────────

    /*Cette fonction sert à créer toutes les portes de type door_switch présentes dans le layer "Interactive", puis à les stocker dans this.doorEntries*/
    private addDoors(): void {
        //va chercher le layer Interactive et get tous les objets qu'il contient, puis filter pour get seulement les door_switch
        getObjects(dungeonData.layers as TiledLayer[], "Interactive")
            .filter(o => o.type === "door_switch")
            .forEach(obj => {
                //calcule le centre d'un objet, clacule la taille de l'objet pour adapter sur l'écran
                const c = objCenter(obj);
                const s = objScreenSize(obj);
                //stocke chaque door_switch dans un tableau par pair clé value(door_switch_1->l'objet réel)
                //dernier param optionel car des portes peuvent resté ouverte par défaut
                this.doorEntries.set(obj.name, new Door(this, c.x, c.y, s.w, s.h, {
                    closedTexture: "switch-door-closed",
                    openTexture:   "switch-door-opened",
                }));
            });
    }

    //cette fonction sert à créer tous les switches ainsi que leur cible dans le layer Interactive
    //puis à les stocker dans switchEntries
    private addSwitches(): void {
        getObjects(dungeonData.layers as TiledLayer[], "Interactive")
            .filter(o => o.type === "switch")
            .forEach(obj => {
                const c          = objCenter(obj);
                const s          = objScreenSize(obj);
                // getProp renvoie la valeur de la propriété (<string> = type attendu) ;
                // `?? ""` prend "" si elle est absente (null ou undefined).
                const targetDoor = getProp<string>(obj, "target") ?? "";
                const sw = new FloorSwitch(this, c.x, c.y, s.w, s.h, obj.name);
                // push dans le tableau d'interface de type Switch
                this.switchEntries.push({ sw, targetDoor });
            });
    }

    // ── Transitions ───────────────────────────────────────────────────────────
    private static readonly DOOR_TARGETS: DoorTargets = {
        door_1: { scene: "MainScene", data: { fromDungeon: true } },
    };

    private static readonly SWITCH_DOOR_TARGETS: DoorTargets = {
        door_switch_1: { scene: "Dungeon2Scene", data: {} },
    };

    // prépare les zones de transitions entre les scènes,
    // crée la zone de transition autour de la porte 
    private setupTransitions(): void {
        // door_1 → always open, leads back to Village
        this.addDoorTransitions(dungeonData.layers as TiledLayer[], DungeonScene.DOOR_TARGETS);

        // door_switch_1 → locked until switch opens it, then leads to Dungeon2
        this.transitionZones = this.addSwitchDoorTransitions(dungeonData.layers as TiledLayer[], DungeonScene.SWITCH_DOOR_TARGETS);
    }

    // ── Switch logic (per frame) ──────────────────────────────────────────────
    // met à jour l'état des switch puis ouvre et ouvre/ferme la porte lié
    private updateSwitches(): void {
        //parcours tous les switchs
        this.switchEntries.forEach(entry => {
            const isOn = entry.sw.poll(id => this.onObjectState(id));
            if (isOn === undefined)
                return;

            const door = this.doorEntries.get(entry.targetDoor);
            if (!door)
                return;

            if (isOn)
                door.open();
            else
                door.close();
            this.transitionZones.get(entry.targetDoor)?.setActive(isOn);
        });
    }
}

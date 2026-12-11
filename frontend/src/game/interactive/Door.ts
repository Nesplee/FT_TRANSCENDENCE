/**
 * Role: bloqueur physique invisible, avec un visuel optionnel (texture fermée/ouverte). Couvre les portes à plaque
 * (open()/close()) et les portes à barreaux (open() seul). Contient aussi les zones de sortie (passer la porte =
 * changer de salle), dont celle des salles de boss (spawnBossExitZone).
 */

import Phaser from "phaser";
import { type TiledLayer, addObjectZone, getObjects, objCenter, objScreenSize } from "../maps/mapUtils";

/** Où mène chaque porte d'une salle : nom de la porte → scène et données à lui passer. */
export type DoorTargets = Record<string, { scene: string; data: Record<string, unknown> }>;

/** Ce que la salle fait quand le joueur passe une porte (BaseScene.startSceneTransition). */
type ChangeScene = (sceneKey: string, data: Record<string, unknown>) => void;

export class Door {
    readonly bodySprite: Phaser.Physics.Arcade.Sprite;
    readonly group:      Phaser.Physics.Arcade.StaticGroup;
    readonly x: number; readonly y: number; readonly w: number; readonly h: number;

    private img?:           Phaser.GameObjects.Image;
    private closedTexture?: string;
    private openTexture?:   string;

    constructor(
        scene: Phaser.Scene,
        x: number, y: number, w: number, h: number,
        opts?: { closedTexture?: string; openTexture?: string },
    ) {
        this.x = x; this.y = y; this.w = w; this.h = h;

        this.group      = scene.physics.add.staticGroup();
        this.bodySprite = this.group.create(x, y, "pixel") as Phaser.Physics.Arcade.Sprite;
        this.bodySprite.setVisible(false).setDisplaySize(w, h);
        (this.bodySprite.body as Phaser.Physics.Arcade.StaticBody).setSize(w, h);
        this.bodySprite.refreshBody();

        if (opts?.closedTexture) {
            this.closedTexture = opts.closedTexture;
            this.openTexture   = opts.openTexture;
            this.img = scene.add.image(x, y, opts.closedTexture).setDisplaySize(w, h).setDepth(1);
        }
    }

    open(): void {
        (this.bodySprite.body as Phaser.Physics.Arcade.StaticBody).enable = false;
        if (this.img && this.openTexture)
            this.img.setTexture(this.openTexture);
    }

    /** Porte ouverte pour de bon (levier, clé) : le passage se libère et l'image de la porte ouverte apparaît. */
    openWithImage(texture: string): void {
        this.open();
        this.bodySprite.scene.add.image(this.x, this.y, texture).setDisplaySize(this.w, this.h).setDepth(1);
    }

    /** Portes réversibles (pressure-plate) uniquement, recompose le corps physique. */
    close(): void {
        const sb = this.bodySprite.body as Phaser.Physics.Arcade.StaticBody;
        sb.enable = true;
        this.bodySprite.refreshBody();
        sb.setSize(this.bodySprite.displayWidth, this.bodySprite.displayHeight);
        if (this.img && this.closedTexture)
            this.img.setTexture(this.closedTexture);
    }

    /** Crée les portes barrées de la carte, rangées par nom : un levier les retrouve grâce à sa cible. */
    static addBarredDoors(scene: Phaser.Scene, doors: Map<string, Door>, layers: TiledLayer[]): void {
        getObjects(layers, "Interactive")
            .filter(o => o.type === "barred_door")
            .forEach(obj => {
                const c = objCenter(obj);
                const s = objScreenSize(obj);
                doors.set(obj.name, new Door(scene, c.x, c.y, s.w, s.h));
            });
    }

    /**
     * Sortie d'une salle de boss. Les portes n'y ont aucun corps physique : une porte solide coincerait le joueur en plein
     * combat, donc "scellée" veut seulement dire que la zone de sortie est inactive. door_1 n'a pas de zone (pas de retour
     * en arrière) ; seule door_2 mène à la suite, et la scène active sa zone à la mort du boss.
     */
    static spawnBossExitZone(scene: Phaser.Scene, layers: TiledLayer[]): Phaser.GameObjects.Zone | null {
        const door2 = getObjects(layers, "Interactive").find(obj => obj.name === "door_2");
        return door2 ? addObjectZone(scene, door2).setActive(false) : null;
    }

    /** Branche les portes de la carte listées dans targets : le joueur qui entre dans leur zone change de salle. */
    static addDoorTransitions(
        scene:        Phaser.Scene,
        playerSprite: Phaser.Physics.Arcade.Sprite,
        layers:       TiledLayer[],
        targets:      DoorTargets,
        changeScene:  ChangeScene,
    ): void {
        getObjects(layers, "Interactive")
            .filter(o => o.type === "door" && targets[o.name])
            .forEach(door => {
                const target = targets[door.name];
                scene.physics.add.overlap(playerSprite, addObjectZone(scene, door), () => changeScene(target.scene, target.data));
            });
    }

    /**
     * Portes à interrupteur listées dans targets : leur zone de sortie reste inactive tant que la porte est fermée. La salle
     * l'active ou la désactive quand son interrupteur change d'état (voir updateSwitches de DungeonScene et Dungeon2Scene).
     */
    static addSwitchDoorTransitions(
        scene:        Phaser.Scene,
        playerSprite: Phaser.Physics.Arcade.Sprite,
        layers:       TiledLayer[],
        targets:      DoorTargets,
        changeScene:  ChangeScene,
    ): Map<string, Phaser.GameObjects.Zone> {
        const zones = new Map<string, Phaser.GameObjects.Zone>();
        getObjects(layers, "Interactive")
            .filter(o => o.type === "door_switch" && targets[o.name])
            .forEach(obj => {
                const zone   = addObjectZone(scene, obj).setActive(false);
                const target = targets[obj.name];
                zones.set(obj.name, zone);
                scene.physics.add.overlap(playerSprite, zone, () => {
                    if (zone.active)
                        changeScene(target.scene, target.data);
                });
            });
        return zones;
    }
}

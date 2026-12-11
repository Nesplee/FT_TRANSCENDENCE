import Phaser from "phaser";
import { checkNetworkedTrigger, type GameSync } from "../network/GameSync";
import { type TiledLayer, getObjects, getProp, objCenter, objScreenSize } from "../maps/mapUtils";
import { INTERACT_SCALE } from "../constants";

/**
 * File: Lever.ts
 *
 * Role: levier activé définitivement par E à proximité. Gère sa zone et son visuel ; la scène décide quoi ouvrir
 * (Dungeon2/8 comparent `targetName` à leurs portes à barreaux).
 */
export class Lever {
    readonly id:         string;
    readonly zone:       Phaser.GameObjects.Zone;
    readonly targetName: string;
    activated = false;

    private scene: Phaser.Scene;
    private cx: number; private cy: number; private sw: number; private sh: number;

    constructor(scene: Phaser.Scene, x: number, y: number, w: number, h: number, id: string, targetName: string) {
        this.scene      = scene;
        this.id         = id;
        this.targetName = targetName;
        this.cx = x; this.cy = y; this.sw = w; this.sh = h;

        this.zone = scene.add.zone(x, y, w * INTERACT_SCALE, h * INTERACT_SCALE);
        scene.physics.world.enable(this.zone);
        (this.zone.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
    }

    /** Marque le levier comme actionné et affiche son visuel, la scène ouvre les portes ciblées. */
    activate(): void {
        this.activated = true;
        this.scene.add.image(this.cx, this.cy, "lever-activated").setDisplaySize(this.sw, this.sh).setDepth(1);
    }

    /** Les images du levier et de la porte barrée qu'il ouvre. */
    static preload(scene: Phaser.Scene): void {
        scene.load.image("lever-activated",    "src/game/assets/objects/lever_activated.png");
        scene.load.image("barred-door-opened", "src/game/assets/objects/barred_door_opened.png");
    }

    /** Crée les leviers de la carte. Id = index de création : même ordre chez tous les clients (même JSON Tiled), donc même id. */
    static addLevers(scene: Phaser.Scene, levers: Lever[], layers: TiledLayer[]): void {
        getObjects(layers, "Interactive")
            .filter(o => o.type === "lever")
            .forEach((obj, i) => {
                const c          = objCenter(obj);
                const s          = objScreenSize(obj);
                const targetName = getProp<string>(obj, "target") ?? "";
                levers.push(new Lever(scene, c.x, c.y, s.w, s.h, `${scene.scene.key}-lever-${i}`, targetName));
            });
    }

    /** E près d'un levier envoie une intention au serveur ; un levier activé par un AUTRE joueur s'active aussi ici. */
    static checkLeverInteraction(
        scene:         Phaser.Scene,
        levers:        Lever[],
        actionPressed: boolean,
        playerSprite:  Phaser.Physics.Arcade.Sprite,
        sync:          GameSync | undefined,
        onActivated:   (lever: Lever) => void,
    ): void {
        levers.forEach(lever => {
            if (lever.activated)
                return;

            const pressedHere = actionPressed && scene.physics.overlap(playerSprite, lever.zone);
            if (!checkNetworkedTrigger(pressedHere, lever.id, sync))
                return;

            lever.activate();
            onActivated(lever);
        });
    }
}

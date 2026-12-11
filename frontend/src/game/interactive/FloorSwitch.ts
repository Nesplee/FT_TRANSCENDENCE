import Phaser from "phaser";
import { type TiledLayer, type TiledObject, getObjects, getProp, objCenter, objScreenSize } from "../maps/mapUtils";

/**
 * File: FloorSwitch.ts
 *
 * Role: plaque de pression, active tant qu'un joueur ou une caisse est dessus. Le SERVEUR voit qui est dessus
 * (voir sim/story/level.ts) : le client affiche l'état annoncé (texture). L'effet (porte, ennemis, coffre...) est
 * décidé par la scène ; le cas « révèle un coffre », commun à plusieurs salles, est ici.
 */

/** Interrupteur déclenché une seule fois, qui révèle un coffre (les ennemis éventuels, eux, viennent du serveur). */
export interface ChestSwitchEntry {
    sw:          FloorSwitch;
    triggered:   boolean;
    targetChest: string;
}

/**
 * Le coffre qu'un interrupteur révèle, "" s'il n'en révèle aucun. Même règle que le serveur (voir sim/story/level.ts) :
 * le nom d'un coffre dans "target" (liste séparée par des virgules), sinon "target_2".
 */
export function switchChestTarget(switchObj: TiledObject, layers: TiledLayer[]): string {
    const isChest = (name: string) => getObjects(layers, "Interactive").some(o => o.type === "chest" && o.name === name);
    const targets = (getProp<string>(switchObj, "target") ?? "").split(",").map(name => name.trim());
    return targets.find(isChest) ?? getProp<string>(switchObj, "target_2") ?? "";
}

export class FloorSwitch {
    readonly id:   string;

    private img:   Phaser.GameObjects.Image;
    private wasOn = false;

    constructor(scene: Phaser.Scene, x: number, y: number, w: number, h: number, id: string) {
        this.id  = id;
        this.img = scene.add.image(x, y, "switch-normal").setDisplaySize(w, h).setDepth(1);
    }

    /**
     * À appeler chaque frame. Lit l'état de l'interrupteur annoncé par le serveur (`onObjectState`)
     * et met à jour la texture. Renvoie le nouvel état seulement quand il vient de changer
     * (undefined sinon), pour que l'appelant ne réagisse qu'aux transitions, pas à chaque frame.
     */
    poll(onObjectState: (id: string) => boolean): boolean | undefined {
        const isOn = onObjectState(this.id);

        if (isOn === this.wasOn)
            return undefined;
        this.wasOn = isOn;
        this.img.setTexture(isOn ? "switch-pressed" : "switch-normal");
        return isOn;
    }

    /** Les images de l'interrupteur. */
    static preload(scene: Phaser.Scene): void {
        scene.load.image("switch-normal",  "src/game/assets/objects/switch_normal.png");
        scene.load.image("switch-pressed", "src/game/assets/objects/switch_pressed.png");
    }

    /** Crée les interrupteurs qui révèlent un coffre. */
    static addChestSwitches(scene: Phaser.Scene, entries: ChestSwitchEntry[], layers: TiledLayer[]): void {
        getObjects(layers, "Interactive")
            .filter(o => o.type === "switch")
            .forEach((obj, i) => {
                const c           = objCenter(obj);
                const s           = objScreenSize(obj);
                const targetChest = switchChestTarget(obj, layers);
                // Index de spawn = même ordre chez tous les clients (même JSON Tiled) ⇒ même id sans coordination réseau.
                const sw = new FloorSwitch(scene, c.x, c.y, s.w, s.h, `${scene.scene.key}-switch-${i}`);
                entries.push({ sw, triggered: false, targetChest });
            });
    }

    /** Quand le serveur annonce l'interrupteur enfoncé, le coffre caché apparaît, une seule fois. */
    static updateChestSwitches(
        entries:     ChestSwitchEntry[],
        onObjectState:    (id: string) => boolean,
        revealChest: (name: string) => void,
    ): void {
        entries.forEach(entry => {
            if (entry.triggered)
                return;

            const isOn = entry.sw.poll(onObjectState);
            if (!isOn)
                return;

            entry.triggered = true;
            if (entry.targetChest)
                revealChest(entry.targetChest);
        });
    }
}

import Phaser from "phaser";
import type { GameSync } from "../network/GameSync";
import { type TiledLayer, getObjects, getProp, objCenter, objScreenSize } from "../maps/mapUtils";

/**
 * File: Vase.ts
 *
 * Role: vase cassable à l'épée (texture "vase", puis anim "vase-break" jouée une fois avant de disparaître).
 */
export class Vase {
    readonly id:     string;
    readonly sprite: Phaser.Physics.Arcade.Sprite; // invisible collider body, blocks movement until broken
    broken = false;

    private scene:    Phaser.Scene;
    private img:      Phaser.GameObjects.Image;
    private dropType: "coin" | "heart";
    private count:    number;
    private cx:       number;
    private cy:       number;

    constructor(
        scene:    Phaser.Scene,
        x:        number,
        y:        number,
        w:        number,
        h:        number,
        dropType: "coin" | "heart",
        count:    number,
        id:       string,
    ) {
        this.scene    = scene;
        this.id       = id;
        this.dropType = dropType;
        this.count    = count;
        this.cx       = x;
        this.cy       = y;

        this.img = scene.add.image(x, y, "vase").setDisplaySize(w, h).setDepth(2);

        const group = scene.physics.add.staticGroup();
        this.sprite = group.create(x, y, "pixel") as Phaser.Physics.Arcade.Sprite;
        this.sprite.setVisible(false).setDisplaySize(w, h);
        (this.sprite.body as Phaser.Physics.Arcade.StaticBody).setSize(w, h);
        this.sprite.refreshBody();

        this.registerAnim(scene);
    }

    private registerAnim(scene: Phaser.Scene): void {
        if (scene.anims.exists("vase-break"))
            return;
        scene.anims.create({
            key:       "vase-break",
            frames:    scene.anims.generateFrameNumbers("vase-broken", { start: 0, end: 3 }),
            frameRate: 10,
            repeat:    0,
        });
    }

    // index passé à onSpawnDrop pour que l'appelant construise un id de drop
    // stable (ex: `${vase.id}-drop-${index}`), voir Chest.open pour le même besoin.
    break(onSpawnDrop: (x: number, y: number, type: "coin" | "heart", index: number) => void): void {
        if (this.broken)
            return;
        this.broken = true;

        this.img.destroy();
        // Désactive le corps statique (même pattern que Door.open) : le joueur passe à travers.
        // Le sprite (déjà invisible) est gardé pour que le collider de la scène ne référence pas un objet détruit.
        (this.sprite.body as Phaser.Physics.Arcade.StaticBody).enable = false;

        const debris = this.scene.add.sprite(this.cx, this.cy, "vase-broken").setDepth(2);
        debris.play("vase-break");
        debris.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => debris.destroy());

        for (let i = 0; i < this.count; i++) {
            onSpawnDrop(this.cx, this.cy, this.dropType, i);
        }
    }

    /** Les images du vase et de ses débris. */
    static preload(scene: Phaser.Scene): void {
        scene.load.image("vase", "src/game/assets/objects/vase.png");
        scene.load.spritesheet("vase-broken", "src/game/assets/objects/vase_broken.png", { frameWidth: 32, frameHeight: 26 });
    }

    /** Crée les vases de la carte. Ils bloquent le joueur tant qu'ils ne sont pas brisés. */
    static addVases(scene: Phaser.Scene, vases: Vase[], layers: TiledLayer[], playerSprite: Phaser.Physics.Arcade.Sprite): void {
        getObjects(layers, "Interactive")
            .filter(o => o.type === "vase")
            .forEach(obj => {
                const c        = objCenter(obj);
                const s        = objScreenSize(obj);
                const rawType  = getProp<string>(obj, "dropType") ?? "heart";
                const dropType = rawType === "coin" ? "coin" : "heart";
                const count    = getProp<number>(obj, "numberItem") ?? 1;

                const vase = new Vase(scene, c.x, c.y, s.w, s.h, dropType, count, `${scene.scene.key}-${obj.name}`);
                scene.physics.add.collider(playerSprite, vase.sprite);
                vases.push(vase);
            });
    }

    /** Le serveur brise le vase quand la zone d'un coup le touche, puis l'annonce ('object_state') : il se brise alors ici. */
    static checkVaseInteraction(
        vases:     Vase[],
        sync:      GameSync | undefined,
        spawnDrop: (x: number, y: number, type: "coin" | "heart", dropId: string) => void,
    ): void {
        vases.forEach(vase => {
            if (vase.broken)
                return;

            if (!sync?.getRemoteState(vase.id))
                return;

            vase.break((x, y, type, index) => spawnDrop(x, y, type, `${vase.id}-drop-${index}`));
        });
    }
}

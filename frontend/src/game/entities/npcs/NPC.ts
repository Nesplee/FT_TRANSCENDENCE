/**
 * File: NPC.ts
 *
 * Role: Generic village NPC using vendor.png spritesheet.
 */

import Phaser from "phaser";
import { CHAR_SCALE } from "../../constants";
import { setPositionByNetwork } from "../networkBody";

type NPCFacing    = "front" | "back" | "left" | "right";

const DIR_ROW: Record<NPCFacing, number> = {
    front: 0, right: 1, back: 2, left: 3,
};

export class NPC {
    // Clé réseau (voir syncTypes.SyncableNpc), posée par la scène.
    id = "";
    readonly sprite: Phaser.Physics.Arcade.Sprite;

    private scene:        Phaser.Scene;
    private facing:       NPCFacing;
    private idleFacing?:  NPCFacing;

    constructor(
        scene:        Phaser.Scene,
        x:            number,
        y:            number,
        facing:       NPCFacing    = "front",
    ) {
        this.scene        = scene;
        this.facing       = facing;

        this.sprite = scene.physics.add.sprite(x, y, "vendor");
        this.sprite.setScale(CHAR_SCALE).setDepth(2).setCollideWorldBounds(true);
        const body = this.sprite.body as Phaser.Physics.Arcade.Body;
        body.setSize(10, 18).setOffset(3, 10);
        body.setImmovable(true);
        body.setAllowGravity(false);

        this.registerAnimations();
        this.showIdle();
    }

    static preload(scene: Phaser.Scene): void {
        scene.load.spritesheet("vendor", "src/game/assets/npc/vendor/vendor.png",
            { frameWidth: 16, frameHeight: 32 });
    }

    // ── Private helpers ───────────────────────────────────────────────────────

    // Le serveur fait errer le PNJ et envoie sa position, sa marche et sa direction :
    // aucune IA locale, on l'affiche seulement.
    applyServerState(x: number, y: number, walking: boolean, facing: NPCFacing): void {
        setPositionByNetwork(this.sprite, x, y);
        this.facing = facing;
        if (walking) {
            const key = `npc-walk-${facing}`;
            if (this.sprite.anims.currentAnim?.key !== key || !this.sprite.anims.isPlaying)
                this.sprite.play(key, true);
        } else if (this.sprite.anims.isPlaying || this.idleFacing !== facing) {
            this.showIdle();
        }
    }

    private showIdle(): void {
        this.idleFacing = this.facing;
        this.sprite.anims.stop();
        this.sprite.setFrame(DIR_ROW[this.facing] * 4);
    }

    private registerAnimations(): void {
        (Object.keys(DIR_ROW) as NPCFacing[]).forEach(dir => {
            const key = `npc-walk-${dir}`;
            if (this.scene.anims.exists(key))
                return;
            const row   = DIR_ROW[dir];
            // Frames 1-3 in the row are the walk frames (frame 0 is idle)
            const start = row * 4 + 1;
            this.scene.anims.create({
                key,
                frames:    this.scene.anims.generateFrameNumbers("vendor", {
                    frames: [start, start + 1, start + 2],
                }),
                frameRate: 6,
                repeat:    -1,
            });
        });
    }
}

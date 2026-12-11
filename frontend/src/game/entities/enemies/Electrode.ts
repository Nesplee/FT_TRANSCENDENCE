/**
 * File: Electrode.ts
 *
 * Role: l'AFFICHAGE de l'Electrode (monstre kamikaze). Le serveur simule tout : l'errance, l'alerte (le "!" rouge
 * pendant ~700 ms), l'explosion de rayon 80 qui blesse les joueurs dans la zone, la mort (au contact d'un coup d'épée
 * comme à l'issue de l'alerte). Ici : le "!" quand le serveur annonce l'alerte ('enemy_alert'), et l'explosion à la
 * place de la mort habituelle (voir BaseEnemy pour le reste).
 *
 * Spritesheet: electrode.png, 64×128 px, 32×32 par frame, 2 colonnes × 4 rangées (mapping de bat.png).
 * Explosion  : explosion.png, 296×51 px, 37×51 par frame, 8 frames.
 */

import Phaser from "phaser";
import { BaseEnemy, type EnemyDeathCallback, type EnemyLook } from "./BaseEnemy";

// body × scale ↔ serveur ENEMY_DEFINITIONS.electrode (sim/entities/enemies/constants.ts).
const ELECTRODE_LOOK: EnemyLook = {
    texture:   "electrode",
    scale:     1.8,
    body:      { w: 18, h: 20, offX: 7, offY: 9 },
    anims:     [["electrode-up", [0, 2], 8], ["electrode-down", [4, 6], 8], ["electrode-left", [1, 3], 8], ["electrode-right", [5, 7], 8]],
    firstAnim: "electrode-down",
};

export class Electrode extends BaseEnemy {
    private alertMark?: Phaser.GameObjects.Text;

    constructor(scene: Phaser.Scene, x: number, y: number, onDeath: EnemyDeathCallback, hp: number) {
        super(scene, x, y, ELECTRODE_LOOK, onDeath, hp);
        if (!scene.anims.exists("electrode-explosion")) {
            scene.anims.create({
                key:       "electrode-explosion",
                frames:    scene.anims.generateFrameNumbers("explosion", { start: 0, end: 7 }),
                frameRate: 14,
                repeat:    0,
            });
        }
    }

    /** Le serveur annonce l'alerte : le télégraphe visuel avant l'explosion. L'explosion, elle, viendra par forceDie(). */
    remoteAlert(): void {
        if (!this.sprite.active || this.alertMark)
            return;
        this.alertMark = this.scene.add.text(this.sprite.x, this.sprite.y - 22, "!", {
            fontFamily: "monospace",
            fontSize:   "18px",
            color:      "#ff1a1a",
            fontStyle:  "bold",
        }).setOrigin(0.5).setDepth(6);
    }

    /** Il explose toujours en mourant : le sprite disparaît, l'explosion joue, puis le butin tombe (dégâts : serveur). */
    protected die(): void {
        this.alertMark?.destroy();
        this.alertMark = undefined;

        const x = this.sprite.x;
        const y = this.sprite.y;

        this.sprite.setActive(false).setVisible(false);
        const body = this.sprite.body as Phaser.Physics.Arcade.Body;
        body.setEnable(false);
        body.debugShowBody     = false;
        body.debugShowVelocity = false;

        const boom = this.scene.add.sprite(x, y, "explosion").setDepth(3).setScale(2.3);
        boom.play("electrode-explosion");
        boom.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
            boom.destroy();
            this.reportDeath(this.networkDropPos?.x ?? x, this.networkDropPos?.y ?? y);
        });
    }
}

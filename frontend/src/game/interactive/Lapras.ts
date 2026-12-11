import Phaser from "phaser";

/**
 * File: Lapras.ts
 *
 * Role: monture au repos dans l'eau jusqu'à ce que le joueur la prenne (voir Dungeon7Scene.checkMountInteraction).
 * Pas un ennemi : ni PV ni combat.
 */

export const LAPRAS_TEXTURE = "lapras";

function registerLaprasAnims(scene: Phaser.Scene): void {
    const defs: Array<[string, number[]]> = [
        ["lapras-up",    [0, 3]],
        ["lapras-right", [1, 6]],
        ["lapras-left",  [2, 4]],
        ["lapras-down",  [5, 7]],
    ];
    defs.forEach(([key, frames]) => {
        if (!scene.anims.exists(key)) {
            scene.anims.create({
                key,
                frames:    scene.anims.generateFrameNumbers(LAPRAS_TEXTURE, { frames }),
                frameRate: 4,
                repeat:    -1,
            });
        }
    });
}

export class Lapras {
    readonly sprite: Phaser.Physics.Arcade.Sprite;
    id = "";
    readonly speed: number;
    ridden = false;

    // Position d'origine (dans l'eau, MountSpawn), distincte de la position courante : un démontage forcé
    // (voir Dungeon7Scene.onForceRespawnCleanup) renvoie le lapras ICI, pas là où le joueur respawn.
    readonly spawnX: number;
    readonly spawnY: number;

    constructor(scene: Phaser.Scene, x: number, y: number, speed = 120) {
        this.speed  = speed;
        this.spawnX = x;
        this.spawnY = y;

        registerLaprasAnims(scene);

        this.sprite = scene.physics.add.sprite(x, y, LAPRAS_TEXTURE);
        this.sprite.setScale(1.6).setDepth(2);
        const body = this.sprite.body as Phaser.Physics.Arcade.Body;
        body.setSize(24, 20).setOffset(4, 10);
        body.setAllowGravity(false);
        body.setImmovable(true);

        this.sprite.anims.play("lapras-down");
    }

    /** Le joueur vient de le monter, se cache le temps de la balade. */
    hide(): void {
        this.ridden = true;
        this.sprite.setActive(false).setVisible(false);
        (this.sprite.body as Phaser.Physics.Arcade.Body).setEnable(false);
    }

    /** Le joueur descend, réapparaît là où il a mis pied à terre. */
    showAt(x: number, y: number): void {
        this.ridden = false;
        this.sprite.setPosition(x, y).setActive(true).setVisible(true);
        (this.sprite.body as Phaser.Physics.Arcade.Body).setEnable(true);
    }

    /**
     * Masqué/réaffiché parce qu'un AUTRE joueur de la party le chevauche (voir
     * Dungeon7Scene.updateMountSync). Ne touche PAS à `ridden`, ce flag ne
     * concerne que la monture du joueur LOCAL, pour ne pas casser la logique
     * "montures disponibles" de checkMountInteraction.
     */
    setRemoteRidden(hidden: boolean): void {
        if (this.ridden || this.sprite.visible === !hidden)
            return;
        this.sprite.setActive(!hidden).setVisible(!hidden);
        (this.sprite.body as Phaser.Physics.Arcade.Body).setEnable(!hidden);
    }

    /**
     * Un AUTRE joueur vient de descendre de ce Lapras, à cette position (voir GameSync.onMountDismount) : on le replace là,
     * et pas à son spawn. setRemoteRidden reste seul responsable de l'afficher ou de le cacher.
     */
    setRemoteDismountPos(x: number, y: number): void {
        this.sprite.setPosition(x, y);
    }
}

import Phaser from "phaser";

// "key" ne vient QUE du chest_gold du Dungeon10, jamais du butin d'un ennemi (tiré par le serveur).
// Elle reste dans ItemType pour réutiliser DropItem/Chest/spawnSpecificDrop tels quels.
export type ItemType = "heart" | "coin" | "key";

/**
 * DropItem : affiche l'objet lâché (flottement par tween). Le SERVEUR décide qui le ramasse :
 * GameSync appelle drop.collect() chez tous les joueurs (voir 'drop_collected'). Simple image, sans corps physique :
 * aucun overlap n'est testé côté client.
 */
export class DropItem {
    readonly sprite: Phaser.GameObjects.Sprite;
    readonly type: ItemType;
    collected = false;

    // Assigné par la scène juste après la construction (voir BaseScene.spawnSpecificDrop) : un id identique chez tous
    // les clients, par lequel le serveur annonce le ramassage ('drop_collected').
    id = "";

    private bobTween:  Phaser.Tweens.Tween;
    private spinTween?: Phaser.Tweens.Tween;

    constructor(scene: Phaser.Scene, x: number, y: number, type: ItemType) {
        this.type = type;
        const key = type === "heart" ? "drop-heart" : type === "coin" ? "drop-coin" : "drop-key";

        // Create the looping animation once per scene (guard avoids duplicate creation)
        if (!scene.anims.exists("heart-spin")) {
            scene.anims.create({
                key:       "heart-spin",
                frames:    scene.anims.generateFrameNumbers("drop-heart", { start: 0, end: 3 }),
                frameRate: 8,
                repeat:    -1,
            });
        }
        if (!scene.anims.exists("coin-spin")) {
            scene.anims.create({
                key:       "coin-spin",
                frames:    scene.anims.generateFrameNumbers("drop-coin", { start: 0, end: 3 }),
                frameRate: 8,
                repeat:    -1,
            });
        }

        this.sprite = scene.add.sprite(x, y, key)
            .setScale(1.8)
            .setDepth(3);

        if (type === "key") {
            // key.png n'a qu'une frame (pas de spritesheet 4-frames) : on simule le spin en aplatissant
            // le sprite sur son axe X (faux 3D pixel-art).
            this.sprite.setFrame(0);
            this.spinTween = scene.tweens.add({
                targets:  this.sprite,
                scaleX:   -1.8,
                duration: 500,
                yoyo:     true,
                repeat:   -1,
                ease:     "Linear",
            });
        } else {
            this.sprite.play(type === "heart" ? "heart-spin" : "coin-spin");
        }

        // Flottement Zelda-like
        this.bobTween = scene.tweens.add({
            targets:  this.sprite,
            y:        y - 5,
            duration: 700,
            yoyo:     true,
            repeat:   -1,
            ease:     "Sine.easeInOut",
        });
    }

    /**
     * Appelé par GameSync quand le serveur annonce le ramassage ('drop_collected') : joue l'animation de ramassage.
     * Retourne `true` la première fois seulement (un deuxième appel ne fait rien).
     */
    collect(): boolean {
        if (this.collected)
            return false;
        this.collected = true;

        this.bobTween.stop();
        this.spinTween?.stop();

        // Animation de ramassage : monte + disparaît
        this.sprite.scene.tweens.add({
            targets:  this.sprite,
            y:        this.sprite.y - 14,
            alpha:    0,
            duration: 220,
            ease:     "Quad.easeOut",
            onComplete: () => this.sprite.destroy(),
        });

        return true;
    }
}

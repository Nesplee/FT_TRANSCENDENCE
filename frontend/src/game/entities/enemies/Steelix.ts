/**
 * File: Steelix.ts
 *
 * Role: l'AFFICHAGE du Steelix (monstre blindé qui garde le coffre de la clé du donjon 10). Le serveur simule tout :
 * patrouille, poursuite, charges, et l'ARMURE (invincible ~4 s, répétée) qu'il annonce par `object_state <id>-armor`.
 * Ici : le halo doré pulsant pendant l'armure (voir setArmored) ; le reste est dans BaseEnemy.
 *
 * Spritesheet: steelix.png, 259×131 px ⇒ 4 colonnes × 2 rangées d'environ 64×65 px (Phaser ignore les pixels en trop).
 * Ici les COLONNES sont les directions (col 0 haut, 1 bas, 2 gauche, 3 droite) et les rangées les pas de marche :
 * chaque direction a donc les images [col, col + 4].
 */

import Phaser from "phaser";
import { BaseEnemy, type EnemyDeathCallback, type EnemyLook } from "./BaseEnemy";

// Armure, halo doré pulsant (la durée de l'invincibilité, elle, est décidée par le serveur).
const ARMOR_GLOW_COLOR  = 0xffe066;
const ARMOR_TINT_COLOR  = 0xfff2a8;

// body × scale ↔ serveur ENEMY_DEFINITIONS.steelix (sim/entities/enemies/constants.ts).
const STEELIX_LOOK: EnemyLook = {
    texture:   "steelix",
    scale:     2.9,
    // 22×30 : plus petit que le dessin (comme côté serveur, voir enemy.ts).
    body:      { w: 22, h: 30, offX: 21, offY: 28 },
    anims:     [["steelix-up", [0, 4], 6], ["steelix-down", [1, 5], 6], ["steelix-left", [2, 6], 6], ["steelix-right", [3, 7], 6]],
    firstAnim: "steelix-down",
};

export class Steelix extends BaseEnemy {
    private armored  = false;
    private dead     = false;
    // Halo affiché uniquement pendant l'armure.
    private armorGlow:  Phaser.GameObjects.Image;
    private armorTween?: Phaser.Tweens.Tween;

    constructor(scene: Phaser.Scene, x: number, y: number, onDeath: EnemyDeathCallback, hp: number) {
        super(scene, x, y, STEELIX_LOOK, onDeath, hp);

        // Halo doré (texture "pixel", créée par la scène), invisible tant que l'armure n'est pas active.
        this.armorGlow = scene.add.image(x, y, "pixel")
            .setDisplaySize(46, 46)
            .setTint(ARMOR_GLOW_COLOR)
            .setAlpha(0)
            .setDepth(1)
            .setBlendMode(Phaser.BlendModes.ADD);
    }

    /** Position décidée par le serveur ; le halo doré suit le sprite. */
    setPositionFromServer(x: number, y: number, anim: string | null, flipX: boolean): void {
        if (!this.sprite.active)
            return;
        super.setPositionFromServer(x, y, anim, flipX);
        this.armorGlow.setPosition(x, y);
    }

    /** L'armure annoncée par le serveur (voir Dungeon10Scene.onUpdate) : le halo doré s'allume et s'éteint avec elle. */
    setArmored(active: boolean): void {
        if (this.dead || !this.sprite.active || active === this.armored)
            return;
        if (active)
            this.startArmorVisual();
        else
            this.stopArmorVisual();
    }

    private startArmorVisual(): void {
        this.armored = true;
        this.sprite.setTint(ARMOR_TINT_COLOR);
        this.armorGlow.setAlpha(0.45);
        this.armorTween = this.scene.tweens.add({
            targets:  this.armorGlow,
            alpha:    { from: 0.3, to: 0.7 },
            scale:    { from: 1, to: 1.2 },
            duration: 260,
            yoyo:     true,
            repeat:   -1,
        });
    }

    private stopArmorVisual(): void {
        this.armored = false;
        // glow déjà détruit par die()
        if (this.dead)
            return;
        this.armorTween?.stop();
        this.armorTween = undefined;
        this.armorGlow.setAlpha(0).setScale(1);
        this.sprite.clearTint();
    }

    /** L'armure disparaît avec le Steelix (le halo est détruit), puis la mort habituelle. */
    protected die(fromX?: number, fromY?: number): void {
        this.armored = false;
        this.dead    = true;
        this.armorTween?.stop();
        this.armorGlow.destroy();
        super.die(fromX, fromY);
    }
}

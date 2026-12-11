/**
 * File: Angel.ts
 *
 * Role: l'AFFICHAGE du boss Ange (donjon 11). Le serveur simule tout ; il annonce :
 *   - `object_state <id>-vanish` : le fondu du téléport (setRemoteVanishFx) ;
 *   - `object_state <id>-flash`  : l'invincibilité pendant les tornades (setRemoteFlash) ;
 *   - 'boss_fire'                : les tornades posées au sol (applyRemoteSpecialAttack).
 * Ici : ces effets ; le reste est dans BaseBoss.
 *
 * angel.png : 320×255, frames 80×63, une rangée par direction (bas, gauche, droite, haut). tornado.png : 4 frames 24×26.
 */

import type Phaser from "phaser";
import { BaseBoss, type BossDeathCallback, type BossLook } from "./BaseBoss";

const BASE_SCALE          = 1.3;
// Teinte de l'Ange invincible (pendant ses tornades).
const SHIELD_TINT         = 0x6fa8ff;
const FADE_MS             = 400;   // durée du fondu du téléport (↔ serveur FADE_MS, sim/entities/enemies/constants.ts)
// Tornade : échelle et durée au sol. ↔ serveur SPECIAL_ATTACK_SPEC.tornado (sim/world/constants.ts).
const TORNADO_SCALE       = 2.2;
const TORNADO_LIFE_MS     = 18000;

// body × scale ↔ serveur ENEMY_DEFINITIONS.angel (sim/entities/enemies/constants.ts).
const ANGEL_LOOK: BossLook = {
    texture: "angel",
    scale:   BASE_SCALE,
    body:    { w: 32, h: 42, offX: 24, offY: 16 },
    invulMs: 800,
};

interface TornadoPatch { x: number; y: number; angleDeg: number }

export class Angel extends BaseBoss {
    // Tornades au sol : simple affichage, sans corps physique (c'est le serveur qui blesse les joueurs).
    private tornadoGroup: Phaser.GameObjects.Group;

    private vanishEffectOn = false;
    private shielded = false;

    constructor(scene: Phaser.Scene, x: number, y: number, onDeath: BossDeathCallback, hp: number) {
        super(scene, x, y, ANGEL_LOOK, onDeath, hp);
        this.tornadoGroup = scene.add.group();
    }

    /** Le fondu du téléport, annoncé par le serveur sur son canal dédié. */
    setRemoteVanishFx(vanishing: boolean): void {
        if (this.vanishEffectOn === vanishing || !this.sprite.active)
            return;
        this.vanishEffectOn = vanishing;
        this.sprite.setData("intangible", vanishing); // le joueur peut le traverser (voir collidePlayerWithEnemies)
        this.scene.tweens.killTweensOf(this.sprite);
        this.scene.tweens.add({
            targets:  this.sprite,
            alpha:    vanishing ? 0 : 1,
            scale:    vanishing ? BASE_SCALE * 0.7 : BASE_SCALE,
            duration: FADE_MS,
            ease:     vanishing ? "Sine.easeIn" : "Sine.easeOut",
        });
    }

    /** Invincibilité pendant les tornades (`<id>-flash`) : une teinte bleutée montre au joueur que ses coups ne servent à rien. */
    setRemoteFlash(on: boolean): void {
        if (on === this.shielded || !this.sprite.active)
            return;
        this.shielded = on;
        if (on)
            this.sprite.setTint(SHIELD_TINT);
        else
            this.sprite.clearTint();
    }

    /**
     * Position décidée par le serveur. L'animation est recopiée telle quelle : la déduire du déplacement affiché la faisait
     * alterner gauche/droite dès que le joueur marchait (sa position affichée bouge de ±1 px), et l'Ange « vibrait sur place ».
     */
    setPositionFromServer(x: number, y: number, anim?: string | null): void {
        if (anim?.startsWith("angel-"))
            this.playAnim(anim);
        this.snapTo(x, y);
    }

    /** Les tornades décidées par le serveur : dessinées aux positions qu'il donne. */
    applyRemoteSpecialAttack(patches: TornadoPatch[]): void {
        patches.forEach(p => this.createTornadoPatch(p.x, p.y));
    }

    protected clearSpecialAttacks(): void {
        this.shielded = false;
        this.sprite.clearTint();
        this.tornadoGroup.clear(true, true);
    }

    /** Crée UNE tornade. */
    private createTornadoPatch(x: number, y: number): void {
        // Boss mort : plus aucune tornade, même si un 'boss_fire' arrive APRÈS sa mort (voir Dragon.createFirePatch).
        if (this.dying)
            return;
        this.ensureTornadoAnim();

        const t = this.scene.add.sprite(x, y, "tornado");
        t.setScale(TORNADO_SCALE).setDepth(2);
        t.anims.play("tornado-spin", true);
        this.tornadoGroup.add(t);

        // Détruite à l'expiration (voir Dragon.createFirePatch).
        this.scene.time.delayedCall(TORNADO_LIFE_MS, () => t.destroy());
    }

    private ensureTornadoAnim(): void {
        if (this.scene.anims.exists("tornado-spin"))
            return;
        this.scene.anims.create({
            key:       "tornado-spin",
            frames:    this.scene.anims.generateFrameNumbers("tornado", { start: 0, end: 3 }),
            frameRate: 10,
            repeat:    -1,
        });
    }
}

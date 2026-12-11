/**
 * File: Dragon.ts
 *
 * Role: l'AFFICHAGE du boss Dragon. Le serveur simule tout (réveil, poursuite, charges, souffle de feu : 3 flammes
 * posées au sol qui blessent les joueurs, invulnérabilité entre deux coups, mort). Ici : les flammes que le serveur
 * annonce ('boss_fire' → applyRemoteSpecialAttack) et le choix de l'animation ; le reste est dans BaseBoss.
 */

import type Phaser from "phaser";
import { BaseBoss, type BossDeathCallback, type BossLook } from "./BaseBoss";

// Flamme : échelle et durée au sol. ↔ serveur SPECIAL_ATTACK_SPEC.fire (sim/world/constants.ts).
const FIRE_SCALE   = 2.5;
const FIRE_LIFE_MS = 20000;

// body × scale ↔ serveur ENEMY_DEFINITIONS.dragon (sim/entities/enemies/constants.ts).
const DRAGON_LOOK: BossLook = {
    texture: "dragon",
    scale:   1.2,
    // 60×70 une fois à l'échelle 1,2, comme le corps du serveur (voir enemy.ts).
    body:    { w: 50, h: 58, offX: 22, offY: 26 },
    invulMs: 650,
};

interface FirePatch { x: number; y: number; angleDeg: number }

export class Dragon extends BaseBoss {
    // Flammes au sol : simple affichage, sans corps physique (c'est le serveur qui blesse les joueurs).
    private fireGroup: Phaser.GameObjects.Group;

    constructor(scene: Phaser.Scene, x: number, y: number, onDeath: BossDeathCallback, hp: number) {
        super(scene, x, y, DRAGON_LOOK, onDeath, hp);
        this.fireGroup = scene.add.group();
    }

    /**
     * Position et orientation décidées par le serveur. L'animation est recopiée telle quelle (le serveur l'envoie
     * toujours) : la déduire du déplacement retournait le dragon pendant un recul.
     */
    setPositionFromServer(x: number, y: number, anim?: string | null): void {
        if (anim?.startsWith("dragon-"))
            this.playAnim(anim);
        this.snapTo(x, y);
    }

    /** Le souffle de feu décidé par le serveur : les flammes sont dessinées aux positions qu'il donne. */
    applyRemoteSpecialAttack(patches: FirePatch[]): void {
        patches.forEach(p => this.createFirePatch(p.x, p.y, p.angleDeg));
    }

    protected clearSpecialAttacks(): void {
        this.fireGroup.clear(true, true);
    }

    private ensureFireAnim(): void {
        if (this.scene.anims.exists("fire-anim"))
            return;
        this.scene.anims.create({
            key:       "fire-anim",
            frames:    this.scene.anims.generateFrameNumbers("fire", { start: 0, end: 6 }),
            frameRate: 12,
            repeat:    -1,
        });
    }

    /** Crée UNE flamme à une position et un angle donnés. */
    private createFirePatch(x: number, y: number, angleDeg: number): void {
        // Boss mort : plus aucune flamme, même si un 'boss_fire' arrive APRÈS sa mort ('boss_fire' et 'enemy_dead' sont deux
        // messages indépendants). Le serveur a déjà retiré les flammes dangereuses : dessiner celles-ci les ferait traîner 20 s.
        if (this.dying)
            return;
        this.ensureFireAnim();

        const fb = this.scene.add.sprite(x, y, "fire");
        fb.setScale(FIRE_SCALE).setDepth(2).setAngle(angleDeg);
        fb.anims.play("fire-anim", true);
        this.fireGroup.add(fb);

        // Détruite (et pas seulement cachée) : sinon chaque souffle laissait 3 flammes de plus dans le groupe jusqu'à la
        // mort du boss. Une flamme détruite sort toute seule du groupe.
        this.scene.time.delayedCall(FIRE_LIFE_MS, () => fb.destroy());
    }
}

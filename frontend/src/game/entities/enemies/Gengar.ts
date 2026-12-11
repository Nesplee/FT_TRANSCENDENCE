/**
 * File: Gengar.ts
 *
 * Rôle : l'AFFICHAGE du Gengar (fantôme d'embuscade). Le serveur simule tout le cycle
 *   patrol ──► vanishing ──► hidden ──► appearing ──► chase
 * (il disparaît quand un joueur s'approche, se téléporte dans son dos, frappe à la réapparition, puis le poursuit),
 * ainsi que les dégâts. Ici : le fondu qu'il annonce (setRemoteVanishFx) ; le reste est dans BaseEnemy.
 *
 * Spritesheet : gengar.png, 64×128 px, grille de 2 colonnes × 4 lignes (cases de 32×32), même découpage que bat.png.
 */

import type Phaser from "phaser";
import { BaseEnemy, type EnemyDeathCallback, type EnemyLook } from "./BaseEnemy";

// Durée du fondu (disparition ET réapparition).
const FADE_MS          = 400;   // ↔ serveur FADE_MS (sim/entities/enemies/constants.ts)
const BASE_SCALE       = 1.9;

// body × scale ↔ serveur ENEMY_DEFINITIONS.gengar (sim/entities/enemies/constants.ts).
const GENGAR_LOOK: EnemyLook = {
    texture:   "gengar",
    scale:     BASE_SCALE,
    // La hitbox colle au corps dessiné, pas au carré transparent autour.
    body:      { w: 18, h: 18, offX: 7, offY: 10 },
    anims:     [["gengar-up", [0, 2], 8], ["gengar-down", [4, 6], 8], ["gengar-left", [1, 3], 8], ["gengar-right", [5, 7], 8]],
    firstAnim: "gengar-down",
};

export class Gengar extends BaseEnemy {
    // Vrai du début de la disparition au début de la réapparition (annoncé par le serveur).
    private vanishEffectOn = false;

    constructor(scene: Phaser.Scene, x: number, y: number, onDeath: EnemyDeathCallback, hp: number) {
        super(scene, x, y, GENGAR_LOOK, onDeath, hp);
    }

    /**
     * Le fondu annoncé par le serveur (`object_state <id>-vanish`) : le fantôme s'estompe, puis réapparaît. Le retour est
     * annoncé au DÉBUT de sa réapparition, pour qu'il soit visible quand il redevient dangereux.
     */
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

    protected die(fromX?: number, fromY?: number): void {
        this.vanishEffectOn = false;
        super.die(fromX, fromY);
    }
}

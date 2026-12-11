/**
 * File: Arbok.ts
 *
 * Role: l'AFFICHAGE de l'Arbok (serpent terrestre, mêmes feuilles que la chauve-souris). Le serveur simule tout ; ici, seulement son apparence (voir BaseEnemy).
 *
 * Spritesheet: arbok.png, 64×128 px, 32×32 par frame, 2 colonnes × 4 rangées
 *   up: [0,2]  down: [4,6]  left: [1,3]  right: [5,7]
 */

import type Phaser from "phaser";
import { BaseEnemy, type EnemyDeathCallback, type EnemyLook } from "./BaseEnemy";

// body × scale ↔ serveur ENEMY_DEFINITIONS.arbok (sim/entities/enemies/constants.ts).
const ARBOK_LOOK: EnemyLook = {
    texture:   "arbok",
    scale:     1.8,
    body:      { w: 18, h: 19, offX: 7, offY: 9 },
    anims:     [["arbok-up", [0, 2], 8], ["arbok-down", [4, 6], 8], ["arbok-left", [1, 3], 8], ["arbok-right", [5, 7], 8]],
    firstAnim: "arbok-down",
};

export class Arbok extends BaseEnemy {
    constructor(scene: Phaser.Scene, x: number, y: number, onDeath: EnemyDeathCallback, hp: number) {
        super(scene, x, y, ARBOK_LOOK, onDeath, hp);
    }
}

/**
 * File: Machamp.ts
 *
 * Role: l'AFFICHAGE de Machamp (monstre de mêlée agressif : poursuite et charges côté serveur). Le serveur simule tout ; ici, seulement son apparence (voir BaseEnemy).
 */

import type Phaser from "phaser";
import { BaseEnemy, type EnemyDeathCallback, type EnemyLook } from "./BaseEnemy";

// body × scale ↔ serveur ENEMY_DEFINITIONS.machamp (sim/entities/enemies/constants.ts).
const MACHAMP_LOOK: EnemyLook = {
    texture:   "machamp",
    scale:     2,
    body:      { w: 20, h: 22, offX: 6, offY: 8 },
    anims:     [["machamp-up", [0, 2], 8], ["machamp-down", [4, 6], 8], ["machamp-left", [1, 3], 8], ["machamp-right", [5, 7], 8]],
    firstAnim: "machamp-down",
};

export class Machamp extends BaseEnemy {
    constructor(scene: Phaser.Scene, x: number, y: number, onDeath: EnemyDeathCallback, hp: number) {
        super(scene, x, y, MACHAMP_LOOK, onDeath, hp);
    }
}

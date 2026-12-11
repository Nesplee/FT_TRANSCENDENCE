/**
 * File: Woodman.ts
 *
 * Role: l'AFFICHAGE du woodman (monstre terrestre à la hache). Le serveur simule tout (sommeil, poursuite, recul, dégâts) ; ici, seulement son apparence (voir BaseEnemy).
 */

import type Phaser from "phaser";
import { BaseEnemy, type EnemyDeathCallback, type EnemyLook } from "./BaseEnemy";

// body × scale ↔ serveur ENEMY_DEFINITIONS.woodman (sim/entities/enemies/constants.ts).
const WOODMAN_LOOK: EnemyLook = {
    texture:     "woodman",
    scale:       1.8,
    body:        { w: 16, h: 20, offX: 8, offY: 9 },
    anims:       [["woodman-sleep", [4, 10, 16, 22], 3], ["woodman-walk", [0, 1, 2, 3], 6]],
    firstAnim:   "woodman-sleep",
};

export class Woodman extends BaseEnemy {
    constructor(scene: Phaser.Scene, x: number, y: number, onDeath: EnemyDeathCallback, hp: number) {
        super(scene, x, y, WOODMAN_LOOK, onDeath, hp);
    }
}

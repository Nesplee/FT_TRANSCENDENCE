/**
 * File: Gyarados.ts
 *
 * Role: l'AFFICHAGE de Gyarados (monstre aquatique, confiné à l'eau côté serveur). Le serveur simule tout ; ici, seulement son apparence (voir BaseEnemy).
 */

import type Phaser from "phaser";
import { BaseEnemy, type EnemyDeathCallback, type EnemyLook } from "./BaseEnemy";

// body × scale ↔ serveur ENEMY_DEFINITIONS.gyarados (sim/entities/enemies/constants.ts).
const GYARADOS_LOOK: EnemyLook = {
    texture:   "gyarados",
    scale:     1.8,
    body:      { w: 22, h: 20, offX: 6, offY: 9 },
    anims:     [["gyarados-up", [0, 3], 8], ["gyarados-right", [1, 6], 8], ["gyarados-left", [2, 4], 8], ["gyarados-down", [5, 7], 8]],
    firstAnim: "gyarados-down",
};

export class Gyarados extends BaseEnemy {
    constructor(scene: Phaser.Scene, x: number, y: number, onDeath: EnemyDeathCallback, hp: number) {
        super(scene, x, y, GYARADOS_LOOK, onDeath, hp);
    }
}

/**
 * File: Bat.ts
 *
 * Role: l'AFFICHAGE de la chauve-souris (monstre volant). Le serveur simule tout (patrouille, poursuite, recul, dégâts) ; ici, seulement son apparence (voir BaseEnemy).
 *
 * Spritesheet: bat.png, 64×128 px, 32×32 par frame, 2 colonnes × 4 rangées
 *   up: [0,2]  down: [4,6]  left: [1,3]  right: [5,7]
 */

import type Phaser from "phaser";
import { BaseEnemy, type EnemyDeathCallback, type EnemyLook } from "./BaseEnemy";

// body × scale ↔ serveur ENEMY_DEFINITIONS.bat (sim/entities/enemies/constants.ts).
const BAT_LOOK: EnemyLook = {
    texture:   "bat",
    scale:     1.4,
    body:      { w: 18, h: 14, offX: 7, offY: 9 },
    anims:     [["bat-up", [0, 2], 8], ["bat-down", [4, 6], 8], ["bat-left", [1, 3], 8], ["bat-right", [5, 7], 8]],
    firstAnim: "bat-down",
};

export class Bat extends BaseEnemy {
    constructor(scene: Phaser.Scene, x: number, y: number, onDeath: EnemyDeathCallback, hp: number) {
        super(scene, x, y, BAT_LOOK, onDeath, hp);
    }
}

/**
 * Role: maths du déplacement du joueur local (voir Player). Fonctions « pures » : des nombres en entrée, une vitesse en
 * sortie, sans toucher au sprite. Player lit les touches et applique le résultat.
 */

import Phaser from "phaser";

/** Vitesse de marche, en px/s. */
export const WALK_SPEED = 150;   // ↔ serveur MOVE_REFILL_PX_S = 200 (sim/world/constants.ts) : ne pas dépasser

/** Arrondi de la vitesse sur chaque axe à un multiple de 30 px/s
 *  (ex. diagonale : 150 ÷ √2 = 106 px/s, arrondi à 120). */
const AXIS_STEP = 30;
/** Vitesse du recul quand le joueur est touché, en px/s. */
const KNOCKBACK_SPEED = 180;

interface Velocity { vx: number; vy: number }

/**
 * Touches enfoncées → vitesse du joueur sur chaque axe.
 * Exemple à 150 px/s : droite seule → (150, 0) ; droite + bas → (120, 120).
 */
export function inputToVelocity(left: boolean, right: boolean, up: boolean, down: boolean, speed: number): Velocity {
    // Direction sur chaque axe : -1, 0 ou +1 (gauche + droite ensemble s'annulent).
    const dirX = Number(right) - Number(left);
    const dirY = Number(down)  - Number(up);

    // En diagonale avec 150 de chaque côté, il parcourrait 150 × 1,414 = 212 : trop vite. On fait donc l'inverse : on divise par 1,414.
    const isDiagonal = dirX !== 0 && dirY !== 0;

    // Pythagore : √(1² + 1²) = √2), on divise par √2, la diagonale revient à 150px
    const axisSpeed = isDiagonal ? speed / Math.SQRT2 : speed;

    // Arrondi au multiple de 30 px/s le plus proche (106 → 120) : sinon l'image vibre en diagonale.
    const roundedSpeed = Math.round(axisSpeed / AXIS_STEP) * AXIS_STEP;

    return { vx: dirX * roundedSpeed, vy: dirY * roundedSpeed };
}

/**
 * Vitesse du recul : on s'éloigne de la source du coup (from) à KNOCKBACK_SPEED. Un axe bloqué par un mur dans le sens
 * du recul est annulé, sinon le joueur serait poussé dans le mur.
 */
export function knockbackVelocity(
    player: { x: number; y: number },
    from:   { x: number; y: number },
    blocked: { left: boolean; right: boolean; up: boolean; down: boolean },
): Velocity {
    const dir = new Phaser.Math.Vector2(player.x - from.x, player.y - from.y).normalize().scale(KNOCKBACK_SPEED);
    let vx = dir.x;
    let vy = dir.y;
    if ((blocked.left && vx < 0) || (blocked.right && vx > 0))
        vx = 0;
    if ((blocked.up && vy < 0) || (blocked.down && vy > 0))
        vy = 0;
    return { vx, vy };
}

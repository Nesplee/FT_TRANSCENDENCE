/**
 * Role: gabarit et apparence d'un joueur sur sa monture (Lapras, voir Dungeon7Scene). Partagé par Player (joueur local)
 * et RemotePlayer (coéquipier), pour qu'un joueur en selle soit dessiné pareil chez tout le monde.
 */

import Phaser from "phaser";
import { CHAR_SCALE } from "../../constants";

// Hitbox du Lapras (bien plus large que le joueur à pied), mêmes proportions que Lapras.ts.
export const BODY_SIZE_MOUNT   = { w: 24, h: 20 };
export const BODY_OFFSET_MOUNT = { x: 4,  y: 10 };

/** La monture est dessinée pour CHAR_SCALE avec une origine centrée, quel que soit le skin du joueur. */
export function applyMountLook(sprite: Phaser.GameObjects.Sprite): void {
    sprite.setScale(CHAR_SCALE).setOrigin(0.5, 0.5);
}

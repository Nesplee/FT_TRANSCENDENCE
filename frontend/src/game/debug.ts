/**
 * debug.ts, outils de dessin du mode debug (zone d'attaque).
 *
 * L'interrupteur DEBUG lui-même est dans constants.ts.
 */
import Phaser from "phaser";

// Zone d'attaque du serveur : côté (px), distance devant le joueur (px), durée d'un coup (ms), puis sa forme.
// ↔ serveur mêmes noms (backend/src/sim/world/constants.ts).
const STORY_COMBAT     = { zoneSize: 25, zoneOffset: 29, attackMs: 400 };
const ZONE_SLACK       = 1.25;
const ZONE_WIDTH_RATIO = 0.8;
const ZONE_REACH_CUT   = 3;

/** Mode debug : dessine la zone d'attaque telle que le serveur la calcule, le temps du coup. */
export function drawAttackZone(scene: Phaser.Scene, body: Phaser.Physics.Arcade.Body, dx: number, dy: number): void {
    // Direction du coup, de longueur 1 ; vers le bas si elle est nulle (même repli que le serveur).
    const dir = new Phaser.Math.Vector2(dx, dy).normalize();
    if (dir.lengthSq() === 0)
        dir.set(0, 1);

    // Même rectangle que resolveAttacks (backend/src/sim/world/combat/combat.ts).
    const zoneSide = STORY_COMBAT.zoneSize * ZONE_SLACK;
    const length = zoneSide - ZONE_REACH_CUT;
    const width = zoneSide * ZONE_WIDTH_RATIO;
    const distanceToZoneCenter = STORY_COMBAT.zoneOffset - ZONE_REACH_CUT / 2;

    // Le dessin est posé au centre de la zone et tourné dans la direction du coup.
    const graphics = scene.add.graphics({
        x: body.center.x + dir.x * distanceToZoneCenter,
        y: body.center.y + dir.y * distanceToZoneCenter,
    });
    graphics.setDepth(9_999);
    graphics.setRotation(dir.angle());
    graphics.lineStyle(1, 0xff3b3b, 1);
    graphics.strokeRect(-length / 2, -width / 2, length, width);
    scene.time.delayedCall(STORY_COMBAT.attackMs, () => graphics.destroy());
}

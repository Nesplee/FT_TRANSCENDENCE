/**
 * Role: pastille de couleur fixée au bord de l'écran quand un coéquipier est hors champ, placée de son côté (voir
 * RemotePlayer). Chaque joueur a toujours la même couleur, tirée de son pseudo.
 */

import Phaser from "phaser";

// Marge (px) autour de l'écran avant d'afficher l'indicateur de bord : évite qu'il clignote pile au bord.
const OFFSCREEN_MARGIN = 32;
const INDICATOR_RADIUS = 4;
const INDICATOR_PADDING = 18; // distance (px) entre l'indicateur et le bord de l'écran

// Une couleur d'indicateur stable par joueur (dérivée de son pseudo, voir colorForUsername).
const INDICATOR_COLORS = [0xff5252, 0x448aff, 0x69f0ae, 0xffd740, 0xe040fb, 0x40c4ff, 0xff8a65];

// Pseudo → nombre (hash « × 31 + code de la lettre », >>> 0 le garde entier positif) → une des 7 couleurs.
function colorForUsername(username: string): number {
    let hash = 0;
    for (let i = 0; i < username.length; i++)
        hash = (hash * 31 + username.charCodeAt(i)) >>> 0;
    return INDICATOR_COLORS[hash % INDICATOR_COLORS.length];
}

export class OffscreenIndicator {
    private readonly scene: Phaser.Scene;
    private readonly dot: Phaser.GameObjects.Arc;

    constructor(scene: Phaser.Scene, username: string) {
        this.scene = scene;
        // scrollFactor 0 : fixée à l'écran, pas au monde. Cachée tant que le coéquipier est à l'écran.
        this.dot = scene.add.circle(0, 0, INDICATOR_RADIUS, colorForUsername(username))
            .setStrokeStyle(2, 0x000000)
            .setScrollFactor(0)
            .setDepth(999)
            .setVisible(false);
    }

    /** À chaque image : cachée si `target` (position monde du coéquipier) est à l'écran, sinon posée au bord, de son côté. */
    update(target: { x: number; y: number }): void {
        const cam = this.scene.cameras.main;
        // Zone visible agrandie de la marge (copie : on ne doit pas modifier worldView de la caméra).
        const visibleArea = Phaser.Geom.Rectangle.Inflate(Phaser.Geom.Rectangle.Clone(cam.worldView), OFFSCREEN_MARGIN, OFFSCREEN_MARGIN);
        const onScreen = visibleArea.contains(target.x, target.y);

        this.dot.setVisible(!onScreen);
        if (onScreen)
            return;

        // Position à l'écran (× zoom : worldView est en unités monde, la pastille en pixels écran).
        const targetScreenX = (target.x - cam.worldView.x) * cam.zoom;
        const targetScreenY = (target.y - cam.worldView.y) * cam.zoom;

        // Même position, mais bloquée à INDICATOR_PADDING px du bord : la pastille reste à l'écran, côté coéquipier.
        this.dot.setPosition(
            Phaser.Math.Clamp(targetScreenX, INDICATOR_PADDING, cam.width  - INDICATOR_PADDING),
            Phaser.Math.Clamp(targetScreenY, INDICATOR_PADDING, cam.height - INDICATOR_PADDING),
        );
    }

    hide(): void {
        this.dot.setVisible(false);
    }

    destroy(): void {
        this.dot.destroy();
    }
}

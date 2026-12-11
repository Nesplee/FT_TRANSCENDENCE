import Phaser from "phaser";
import { FAMILY_LABEL, ICON_SIZE, iconRects, tierColor, TIERS, type UnlockedTier } from "../../lib/achievementIcons";

const FONT       = "'Press Start 2P', monospace";
const WIDTH      = 230;   // taille fixe, quel que soit le texte
const HEIGHT     = 44;
const MARGIN     = 10;
const GAP        = 6;
const PIXEL      = 3;     // 1 pixel du dessin = 3 px écran (8 x 3 = 24 px)
const DURATION   = 4000;  // ms, disparaît seule, sans clic

/** Pastilles "succès débloqué" en bas à droite : une par famille, empilées vers le haut. */
export class AchievementToast {
    static show(scene: Phaser.Scene, unlocked: UnlockedTier[]): void {
        const cam = scene.cameras.main;
        const width = Math.min(WIDTH, cam.width - MARGIN * 2);
        unlocked.slice(0, 2).forEach((u, i) => {
            const x = cam.width - width - MARGIN;
            const y = cam.height - MARGIN - HEIGHT - i * (HEIGHT + GAP);
            const box = scene.add.container(x, y).setScrollFactor(0).setDepth(310);

            box.add(scene.add.rectangle(0, 0, width, HEIGHT, 0x0a0a18, 0.92).setOrigin(0).setStrokeStyle(2, 0xc8aa50));

            const tiers = TIERS[u.family];
            const tier  = tierColor(Math.max(0, tiers.indexOf(u.tier)), tiers.length);
            const iconX = 8, iconY = (HEIGHT - ICON_SIZE * PIXEL) / 2;
            iconRects(u.family, tier).forEach(r =>
                box.add(scene.add.rectangle(iconX + r.x * PIXEL, iconY + r.y * PIXEL, PIXEL, PIXEL,
                    Phaser.Display.Color.HexStringToColor(r.color).color).setOrigin(0)));

            const textX = iconX + ICON_SIZE * PIXEL + 8;
            box.add(scene.add.text(textX, 8, "ACHIEVEMENT UNLOCKED", { fontFamily: FONT, fontSize: "6px", color: "#a89040" }));
            box.add(scene.add.text(textX, 24, `${FAMILY_LABEL[u.family]}: ${u.tier}`, { fontFamily: FONT, fontSize: "8px", color: "#f0e2a0" }));

            scene.time.delayedCall(DURATION, () => box.destroy());
        });
    }
}

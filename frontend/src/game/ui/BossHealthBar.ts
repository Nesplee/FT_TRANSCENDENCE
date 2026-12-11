import Phaser from "phaser";

/**
 * File: BossHealthBar.ts
 *
 * Role: fixed-to-viewport health bar shown during a boss fight (Dungeon4Scene).
 */
export class BossHealthBar {
    private bg:    Phaser.GameObjects.Rectangle;
    private fill:  Phaser.GameObjects.Rectangle;
    private label: Phaser.GameObjects.Text;

    private readonly barW = 140;
    private readonly barH = 10;

    constructor(scene: Phaser.Scene, name: string) {
        // Fixed to camera viewport (400×300), placed at bottom-center
        const cx = 200;
        const cy = 285;

        this.label = scene.add.text(cx, cy - 12, name, {
            fontSize:        "8px",
            color:           "#FF4444",
            fontFamily:      "monospace",
            stroke:          "#000000",
            strokeThickness: 2,
        }).setScrollFactor(0).setOrigin(0.5, 1).setDepth(200);

        this.bg = scene.add.rectangle(cx, cy, this.barW, this.barH, 0x220000)
            .setScrollFactor(0).setOrigin(0.5, 0.5).setDepth(200);

        this.fill = scene.add.rectangle(
            cx - this.barW / 2, cy, this.barW, this.barH, 0xFF2222,
        ).setScrollFactor(0).setOrigin(0, 0.5).setDepth(201);
    }

    update(hp: number, maxHp: number): void {
        const ratio = Math.max(0, hp / maxHp);
        this.fill.setSize(this.barW * ratio, this.barH);
    }

    hide(): void {
        this.bg.setVisible(false);
        this.fill.setVisible(false);
        this.label.setVisible(false);
    }
}

/**
 * File: HUD.ts
 *
 * Role: Heads-up display, hearts (HP), coin counter and key counter, fixed to the camera.
 *
 * Hearts use heart_hud.png (80×16, 5 frames at 16×16):
 *   frame 0 → full, frame 2 → half, frame 4 → empty
 *
 * The key icon only shows up once the player owns at least one key (currently
 * only Dungeon10's chest_gold drops one), no point cluttering the HUD with a
 * "0" key counter in every other dungeon.
 */

import Phaser from "phaser";
import { playerState } from "../PlayerState";

const HUD_X         = 10;
const HUD_Y         = 10;
const HEART_SPACING = 18;
// Nombre de coeurs AU DÉPART : la barre suit ensuite playerState.maxHp.
const HEARTS_COUNT  = 3;
const COIN_Y        = HUD_Y + 20;
const KEY_Y         = COIN_Y + 14;
const ICON_SCALE    = 0.9; // échelle de base des icônes pièce/clé (hors compensation de zoom, voir setUiScale)

export class HUD {
    private scene:    Phaser.Scene;
    private hearts:   Phaser.GameObjects.Sprite[] = [];
    private coinIcon: Phaser.GameObjects.Sprite;
    private coinText!: Phaser.GameObjects.Text;
    private keyIcon?:  Phaser.GameObjects.Image;
    private keyText?:  Phaser.GameObjects.Text;

    constructor(scene: Phaser.Scene) {
        this.scene = scene;

        // ── Hearts ───────────────────────────────────────────────────────────
        this.ensureHearts(HEARTS_COUNT);

        // ── Coin counter ─────────────────────────────────────────────────────
        this.coinIcon = scene.add.sprite(HUD_X, COIN_Y, "drop-coin", 0)
            .setScrollFactor(0)
            .setScale(ICON_SCALE)
            .setDepth(100);

        this.coinText = scene.add.text(HUD_X + 12, COIN_Y, "0", {
            fontSize:        "8px",
            color:           "#FFD700",
            fontFamily:      "'Press Start 2P', monospace",
            stroke:          "#000000",
            strokeThickness: 2,
        })
            .setScrollFactor(0)
            .setOrigin(0, 0.5)
            .setDepth(101);
    }

    update(hp: number): void {
        // Un coeur = 2 demi-coeurs. La barre se redimensionne toute seule si
        // maxHp a bouge depuis la derniere frame.
        this.ensureHearts(Math.ceil(playerState.maxHp / 2));

        for (let i = 0; i < this.hearts.length; i++) {
            const remaining = hp - i * 2;
            const frame = remaining >= 2 ? 0 : remaining === 1 ? 2 : 4;
            this.hearts[i].setFrame(frame);
        }
        this.coinText.setText(String(playerState.coins));

        // Une fois créée (voir showKeyCounter), l'icône est mise à jour même à 0,
        // sinon consommer la clé (voir Dungeon9Scene.door_key_1) laisserait un compteur figé.
        if (this.keyIcon || playerState.keys > 0)
            this.showKeyCounter();
    }

    // Ajuste le nombre de coeurs affichés (crée ceux qui manquent, détruit ceux en trop).
    // Appelé à chaque frame, ne fait rien si le nombre n'a pas changé.
    private ensureHearts(count: number): void {
        const wanted = Math.max(1, count);

        while (this.hearts.length < wanted) {
            const i = this.hearts.length;
            this.hearts.push(
                this.scene.add.sprite(HUD_X + i * HEART_SPACING, HUD_Y, "heart-hud", 0)
                    .setScrollFactor(0)
                    .setDepth(100),
            );
        }
        while (this.hearts.length > wanted)
            this.hearts.pop()!.destroy();
    }

    // Créé à la demande, seulement la première fois que le joueur possède une
    // clé, évite de charger/afficher l'icône "drop-key" dans les donjons qui
    // ne la préchargent pas (seul Dungeon10Scene en a besoin pour l'instant).
    private showKeyCounter(): void {
        if (!this.keyIcon) {
            this.keyIcon = this.scene.add.image(HUD_X, KEY_Y, "drop-key")
                .setScrollFactor(0)
                .setScale(ICON_SCALE)
                .setDepth(100);

            this.keyText = this.scene.add.text(HUD_X + 12, KEY_Y, "0", {
                fontSize:        "10px",
                color:           "#e8e8e8",
                fontFamily:      "monospace",
                stroke:          "#000000",
                strokeThickness: 2,
            })
                .setScrollFactor(0)
                .setOrigin(0, 0.5)
                .setDepth(101);
        }
        this.keyText!.setText(String(playerState.keys));
    }

    /**
     * Cache/affiche le HUD pendant l'état spectateur (BaseScene.enterDownState) : il montrerait les PV du corps
     * immobile, et la caméra dézoomée le faisait apparaître énorme.
     */
    setVisible(visible: boolean): void {
        this.hearts.forEach(h => h.setVisible(visible));
        this.coinIcon.setVisible(visible);
        this.coinText.setVisible(visible);
        this.keyIcon?.setVisible(visible);
        this.keyText?.setVisible(visible);
    }
}

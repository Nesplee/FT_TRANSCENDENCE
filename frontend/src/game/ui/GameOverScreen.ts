// ─────────────────────────────────────────────────────────────────────────────
// game/ui/GameOverScreen.ts
// Rôle : l'écran de défaite (toute la party est à terre). Il annonce la règle et
// propose deux choix : rejouer la salle, ou abandonner. Abandonner après une mort
// compte comme une défaite (voir backend recordLeaver / closeParty).
// ─────────────────────────────────────────────────────────────────────────────
import Phaser from "phaser";

const FONT         = "'Press Start 2P', monospace";
const DEPTH        = 200;
const BUTTON_W     = 180;
const BUTTON_H     = 28;
const CONFIRM_MS   = 3000;   // délai pour confirmer "Give up" par un 2e clic

export interface GameOverOptions {
    /** "Retry room" : relance la salle (toute la party en multi). */
    onRetry:  () => void;
    /** "Give up" : quitte la run, retour au lobby. */
    onGiveUp: () => void;
    /** Hôte d'une party à plusieurs : abandonner dissout la party pour tout le monde. */
    endsRunForEveryone: boolean;
}

export class GameOverScreen {
    /** Affiche l'écran par-dessus la scène, fixé à la caméra. */
    static show(scene: Phaser.Scene, options: GameOverOptions): void {
        const cx = scene.cameras.main.width  / 2;
        const cy = scene.cameras.main.height / 2;

        scene.add.rectangle(cx, cy, scene.cameras.main.width, scene.cameras.main.height, 0x000000, 0.72)
            .setScrollFactor(0).setDepth(DEPTH);

        GameOverScreen.addText(scene, cx, cy - 82, "DEFEAT", {
            fontSize: "40px", color: "#ff3333", fontStyle: "bold", stroke: "#000000", strokeThickness: 6,
        });
        GameOverScreen.addText(scene, cx, cy - 46, "Your party was defeated", { fontFamily: FONT, fontSize: "9px", color: "#ffffff" });
        GameOverScreen.addText(scene, cx, cy - 22, "Retry this room, or give up:\nthe run then counts as a loss.", {
            fontFamily: FONT, fontSize: "7px", color: "#e8d5a0", align: "center", lineSpacing: 5,
        });

        // Boutons en bas : en multi, le récap de la run (MatchStatsScreen, en haut) recouvre le haut de l'écran.
        GameOverScreen.addButton(scene, cx, cy + 40, "Retry room", options.onRetry);
        GameOverScreen.addGiveUpButton(scene, cx, cy + 76, options.onGiveUp);

        if (options.endsRunForEveryone)
            GameOverScreen.addText(scene, cx, cy + 102,"You are the host: giving up\nends the run for everyone.", {
                fontFamily: FONT, fontSize: "6px", color: "#ee8888", align: "center", lineSpacing: 4,
            });
    }

    /** Texte centré, fixé à la caméra, au-dessus du voile. */
    private static addText(scene: Phaser.Scene, x: number, y: number, text: string, style: Phaser.Types.GameObjects.Text.TextStyle): Phaser.GameObjects.Text {
        return scene.add.text(x, y, text, style).setOrigin(0.5).setScrollFactor(0).setDepth(DEPTH + 2);
    }

    /** Bouton blanc cliquable ; rend son libellé pour pouvoir le changer. */
    private static addButton(scene: Phaser.Scene, x: number, y: number, label: string, onClick: () => void): Phaser.GameObjects.Text {
        const button = scene.add.rectangle(x, y, BUTTON_W, BUTTON_H, 0xffffff)
            .setScrollFactor(0).setDepth(DEPTH + 1)
            .setInteractive({ useHandCursor: true });
        const text = GameOverScreen.addText(scene, x, y, label, { fontFamily: FONT, fontSize: "9px", color: "#222222" });

        button.on("pointerover",  () => button.setFillStyle(0xdddddd));
        button.on("pointerout",   () => button.setFillStyle(0xffffff));
        button.on("pointerdown",  onClick);
        return text;
    }

    /**
     * "Give up" demande un 2e clic dans les CONFIRM_MS : un clic par erreur coûterait la run
     * (et, pour l'hôte, celle de toute la party).
     */
    private static addGiveUpButton(scene: Phaser.Scene, x: number, y: number, onGiveUp: () => void): void {
        let armed = false;
        let done  = false;
        const label = GameOverScreen.addButton(scene, x, y, "Give up (loss)", () => {
            if (done)
                return;
            if (armed) {
                done = true;
                onGiveUp();
                return;
            }
            armed = true;
            label.setText("Sure? Click again").setColor("#aa0000");
            scene.time.delayedCall(CONFIRM_MS, () => {
                armed = false;
                if (!done)
                    label.setText("Give up (loss)").setColor("#222222");
            });
        });
    }
}

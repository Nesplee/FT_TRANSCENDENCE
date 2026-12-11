/**
 * File: DialogueBox.ts
 *
 * Role: Fixed-to-camera dialogue box at the bottom of the viewport.
 *
 * Usage:
 *   const box = new DialogueBox(scene, "Princesse");
 *   box.show(["Line 1", "Line 2"], {});           // manuel : avance sur E
 *   box.show(["Line 1", "Line 2"], { auto: true }); // auto : tourne tout seul
 *   // In update loop: box.update(delta)
 *   // On E press:     box.advance()   (ignoré en mode auto)
 *   // Check done:     box.isFinished()
 *
 * Le mode auto sert aux cinématiques SYNCHRONISÉES en multi (voir Dungeon5/12
 * Scene) : le texte défilant à vitesse fixe, tous les clients restent alignés
 * sans avoir à diffuser chaque appui sur E.
 */

import Phaser from "phaser";

const BOX_X = 10;
const BOX_Y = 218;
const BOX_W = 380;
const BOX_H = 74;

const CHAR_DELAY_MS = 28; // ms between characters (typewriter speed)
// Mode auto : temps d'affichage d'une page terminée avant de tourner.
const AUTO_PAGE_HOLD_MS = 1500;

export class DialogueBox {

    private bg:       Phaser.GameObjects.Rectangle;
    private border:   Phaser.GameObjects.Rectangle;
    private nameTxt:  Phaser.GameObjects.Text;
    private bodyTxt:  Phaser.GameObjects.Text;
    private arrow:    Phaser.GameObjects.Text;

    private lines:     string[] = [];
    private lineIdx:   number   = 0;
    private charIdx:   number   = 0;
    private charTimer: number   = 0;
    private pageDone:  boolean  = false;
    private finished:  boolean  = false;
    private auto:      boolean  = false;
    private holdTimer: number   = 0;

    private blinkTimer: number  = 0;

    constructor(scene: Phaser.Scene, speaker: string) {
        const cx = BOX_X + BOX_W / 2;
        const cy = BOX_Y + BOX_H / 2;

        this.bg = scene.add.rectangle(cx, cy, BOX_W, BOX_H, 0x0a0a1a, 0.88)
            .setScrollFactor(0).setDepth(500);

        this.border = scene.add.rectangle(cx, cy, BOX_W, BOX_H)
            .setStrokeStyle(1, 0xaaaacc, 1)
            .setFillStyle(0, 0)
            .setScrollFactor(0).setDepth(501);

        this.nameTxt = scene.add.text(BOX_X + 8, BOX_Y + 7, speaker, {
            fontSize:        "6px",
            color:           "#FFD700",
            fontFamily:      "'Press Start 2P', monospace",
            stroke:          "#000000",
            strokeThickness: 3,
        }).setScrollFactor(0).setDepth(502);

        this.bodyTxt = scene.add.text(BOX_X + 8, BOX_Y + 22, "", {
            fontSize:        "6px",
            color:           "#ffffff",
            fontFamily:      "'Press Start 2P', monospace",
            stroke:          "#000000",
            strokeThickness: 2,
            wordWrap:        { width: BOX_W - 20 },
            lineSpacing:     3,
        }).setScrollFactor(0).setDepth(502);

        this.arrow = scene.add.text(BOX_X + BOX_W - 14, BOX_Y + BOX_H - 13, "▼", {
            fontSize:   "6px",
            color:      "#aaaacc",
            fontFamily: "'Press Start 2P', monospace",
        }).setScrollFactor(0).setDepth(502).setVisible(false);

        this.setVisible(false);
    }

    // ── Public API ────────────────────────────────────────────────────────────

    show(lines: string[], opts: { auto?: boolean }): void {
        this.lines     = lines;
        this.lineIdx   = 0;
        this.charIdx   = 0;
        this.charTimer = 0;
        this.pageDone  = false;
        this.finished  = false;
        this.auto      = opts.auto ?? false;
        this.holdTimer = 0;
        this.blinkTimer = 0;
        this.bodyTxt.setText("");
        this.arrow.setVisible(false);
        this.setVisible(true);
    }

    hide(): void { this.setVisible(false); }

    isFinished(): boolean { return this.finished; }

    /** Call on E press, skips typewriter or advances to next line. Ignoré en mode auto (le défilement est piloté par le temps). */
    advance(): void {
        if (this.auto)
            return;
        if (!this.pageDone) {
            // Skip to end of current line
            this.charIdx  = this.lines[this.lineIdx].length;
            this.bodyTxt.setText(this.lines[this.lineIdx]);
            this.pageDone = true;
            this.arrow.setVisible(true);
        } else {
            this.nextLine();
        }
    }

    /** Call every frame with delta (ms). */
    update(delta: number): void {
        if (this.finished)
            return;

        if (!this.pageDone) {
            this.charTimer += delta;
            const add = Math.floor(this.charTimer / CHAR_DELAY_MS);
            if (add > 0) {
                this.charTimer -= add * CHAR_DELAY_MS;
                this.charIdx    = Math.min(this.charIdx + add, this.lines[this.lineIdx].length);
                this.bodyTxt.setText(this.lines[this.lineIdx].substring(0, this.charIdx));
                if (this.charIdx >= this.lines[this.lineIdx].length) {
                    this.pageDone = true;
                    this.arrow.setVisible(true);
                }
            }
        } else {
            // Blink the arrow
            this.blinkTimer += delta;
            this.arrow.setVisible((this.blinkTimer % 800) < 500);

            // Mode auto : on tourne la page tout seul après un temps de lecture.
            if (this.auto) {
                this.holdTimer += delta;
                if (this.holdTimer >= AUTO_PAGE_HOLD_MS)
                    this.nextLine();
            }
        }
    }

    // ── Private ───────────────────────────────────────────────────────────────

    private nextLine(): void {
        this.lineIdx++;
        if (this.lineIdx >= this.lines.length) {
            this.finished = true;
            this.hide();
            return;
        }
        this.charIdx   = 0;
        this.charTimer = 0;
        this.pageDone  = false;
        this.holdTimer = 0;
        this.blinkTimer = 0;
        this.bodyTxt.setText("");
        this.arrow.setVisible(false);
    }

    private setVisible(v: boolean): void {
        this.bg.setVisible(v);
        this.border.setVisible(v);
        this.nameTxt.setVisible(v);
        this.bodyTxt.setVisible(v);
        if (!v)
            this.arrow.setVisible(false);
    }
}

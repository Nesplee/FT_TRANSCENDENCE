import Phaser from "phaser";

const WINDOW_MS = 800;
const MIN_OK_RATIO = 0.9;   // sous 90 % de la fréquence annoncée par le serveur : trop lent
const MAX_OK_GAP_MS = 100;

export class DebugOverlay {
    private readonly scene: Phaser.Scene;
    private readonly text: Phaser.GameObjects.Text;
    private visible: boolean;

    private windowStart  = 0;
    private firstTick    = -1;
    private lastTick     = -1;
    private packets      = 0;
    private lastArrival  = 0;
    private maxGap       = 0;
    private tps          = 0;
    private pps          = 0;
    private shownGap     = 0;
    private hz           = 0;

    constructor(scene: Phaser.Scene, visibleAtStart: boolean) {
        this.scene   = scene;
        this.visible = visibleAtStart;
        this.text = scene.add.text(0, 0, "", {
            fontFamily: "monospace", fontSize: "9px", color: "#7CFC00",
            backgroundColor: "rgba(0,0,0,0.55)", padding: { x: 3, y: 2 },
        }).setOrigin(0, 1).setDepth(10_000).setVisible(visibleAtStart);

        scene.input.keyboard?.on("keydown-F3", this.toggle, this);
    }

    private toggle = (): void => {
        this.visible = !this.visible;
        this.text.setVisible(this.visible);
    };

    /** À chaque instantané 'world' reçu. */
    onSnapshot(tick: number, arrivalMs: number, hz: number): void {
        this.hz = hz;
        if (this.windowStart === 0) { this.windowStart = arrivalMs; this.firstTick = tick; }
        // Numéro de pas qui recule : nouveau monde, on repart de zéro.
        if (tick < this.lastTick) { this.windowStart = arrivalMs; this.firstTick = tick; this.packets = 0; this.maxGap = 0; }
        if (this.lastArrival > 0)
            this.maxGap = Math.max(this.maxGap, arrivalMs - this.lastArrival);
        this.lastArrival = arrivalMs;
        this.lastTick = tick;
        this.packets++;

        const elapsed = arrivalMs - this.windowStart;
        if (elapsed >= WINDOW_MS) {
            this.tps = (this.lastTick - this.firstTick) * 1000 / elapsed;
            this.pps = this.packets * 1000 / elapsed;
            this.shownGap = this.maxGap;
            this.windowStart = arrivalMs; this.firstTick = this.lastTick; this.packets = 0; this.maxGap = 0;
        }
    }

    /** À chaque image : met à jour le texte et le recale dans l'angle de la caméra, quel que soit son zoom. */
    update(enemyCount: number): void {
        if (!this.visible)
            return;
        const cam = this.scene.cameras.main;
        const fps = Math.round(this.scene.game.loop.actualFps);
        const bad = (this.tps > 0 && this.hz > 0 && this.tps < this.hz * MIN_OK_RATIO) || this.shownGap > MAX_OK_GAP_MS;
        this.text
            .setColor(bad ? "#ff5555" : "#7CFC00")
            .setScale(1 / cam.zoom)
            .setPosition(cam.worldView.x + 4 / cam.zoom, cam.worldView.bottom - 4 / cam.zoom)
            .setText([
                `FPS      ${fps}`,
                `SERVER   ${this.tps > 0 ? this.tps.toFixed(1) : "..."} tick/s (${this.hz || "?"})`,
                `PACKETS  ${this.pps > 0 ? this.pps.toFixed(1) : "..."}/s  gap max ${Math.round(this.shownGap)} ms`,
                `ENEMIES  ${enemyCount}  tick #${Math.max(0, this.lastTick)}`,
            ]);
    }

    destroy(): void {
        this.scene.input.keyboard?.off("keydown-F3", this.toggle, this);
        this.text.destroy();
    }
}

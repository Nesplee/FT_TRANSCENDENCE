import Phaser from "phaser";
import type { MatchStatsPayload } from "../network/types";
import type { GameSync } from "../network/GameSync";
import { rankLabel } from "../../lib/rank";
import { AchievementToast } from "./AchievementToast";

// Libellés courts : le panneau est étroit.
const COLUMNS: { key: keyof MatchStatsPayload["players"][number]; label: string }[] = [
    { key: "score",           label: "Score" },
    { key: "damageDealt",     label: "Dmg"   },
    { key: "enemiesKilled",   label: "Kills" },
    { key: "heartsCollected", label: "Hrt"   },
    { key: "coinsCollected",  label: "Coin"  },
    { key: "deaths",          label: "Died"  },
];

const RANK_RATIO      = 0.02;
const NAME_RATIO      = 0.09;
const COL_START_RATIO = 0.32;
const COL_END_RATIO   = 0.90;
const COL_GAP_RATIO   = (COL_END_RATIO - COL_START_RATIO) / (COLUMNS.length - 1);

// Plafond de largeur du panneau.
const DESIGN_WIDTH = 380;
const MARGIN       = 10;
// Au-delà, le pseudo est coupé.
const NAME_MAX_CHARS = 8;
const shortName = (name: string): string =>
    name.length > NAME_MAX_CHARS ? name.slice(0, NAME_MAX_CHARS - 1) + "." : name;
const ROW_HEIGHT   = 24;

const FONT = "'Press Start 2P', monospace";

const TITLE: Record<MatchStatsPayload["result"], string> = {
    CLEARED:     "Dungeon cleared!",
    // Un wipe n'est pas encore la fin de la run : Retry la reprend, Give up l'enregistre comme défaite.
    WIPED:       "Defeat - retry or give up",
    IN_PROGRESS: "Current run",
};

const COLUMN_PADDING = 4;

// Rétrécit un nombre trop large pour sa colonne.
function fitToWidth(text: Phaser.GameObjects.Text, maxWidth: number): Phaser.GameObjects.Text {
    if (text.width > maxWidth)
        text.setScale(maxWidth / text.width);
    return text;
}

// ms → "M:SS"
function fmtTime(ms: number): string {
    const total = Math.round(ms / 1000);
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

interface MatchStatsScreenOptions {
    getMultiplayerSync:     () => GameSync | undefined;
    isSoloParty:            () => boolean;
    setSpectateTextVisible: (visible: boolean) => void;
}

export class MatchStatsScreen {
    // Panneau de stats du match en cours, ouvert/fermé à la touche 'h'
    private matchStatsPanel?: Phaser.GameObjects.Container;
    private matchStatsPoll?: Phaser.Time.TimerEvent;
    // Ignore une réponse arrivée après la fermeture.
    private matchStatsOpen = false;

    private readonly scene: Phaser.Scene;
    private readonly options: MatchStatsScreenOptions;

    constructor(scene: Phaser.Scene, options: MatchStatsScreenOptions) {
        this.scene   = scene;
        this.options = options;
    }

    private get multiplayerSync(): GameSync | undefined {
        return this.options.getMultiplayerSync();
    }

    /**
     * Récap en haut à droite, sans pause : GAME OVER reste visible et le joueur libre.
     * Renvoie le container (fermé par la touche 'h') ; onClose : clic sur "×".
     */
    static show(
        scene: Phaser.Scene,
        stats: MatchStatsPayload,
        onClose?: () => void,
    ): Phaser.GameObjects.Container {
        const camW = scene.cameras.main.width;
        // Jamais plus large que l'écran.
        const panelWidth = Math.min(DESIGN_WIDTH, camW - MARGIN * 2);
        const x = Math.max(MARGIN, camW - panelWidth - MARGIN);
        const y = MARGIN;

        const rankX  = RANK_RATIO  * panelWidth;
        const nameX  = NAME_RATIO  * panelWidth;
        const colX   = (i: number) => (COL_START_RATIO + i * COL_GAP_RATIO) * panelWidth;
        const columnWidth = COL_GAP_RATIO * panelWidth - COLUMN_PADDING;

        const showTime = stats.result === "CLEARED" && stats.clearTimeMs != null;
        const height = 66 + stats.players.length * ROW_HEIGHT + (showTime ? 20 : 0);

        const container = scene.add.container(x, y).setScrollFactor(0).setDepth(300);

        container.add(
            scene.add.rectangle(0, 0, panelWidth, height, 0x000000, 0.82)
                .setOrigin(0)
                .setStrokeStyle(2, 0xffcc33),
        );

        container.add(scene.add.text(12, 10, TITLE[stats.result], {
            fontFamily: FONT,
            fontSize: "13px", color: "#ffcc33",
            stroke: "#000000", strokeThickness: 3,
        }));

        const headerY = 36;
        COLUMNS.forEach((col, i) => {
            container.add(scene.add.text(colX(i), headerY, col.label, {
                fontFamily: FONT,
                fontSize: "7px", color: col.key === "score" ? "#ffcc33" : "#aaaaaa",
            }));
        });

        const rows = [...stats.players].sort((a, b) => b.score - a.score);
        rows.forEach((p, i) => {
            const rank = i + 1;
            const rowY = 60 + i * ROW_HEIGHT;

            container.add(scene.add.text(rankX, rowY, rankLabel(rank), {
                fontFamily: FONT,
                fontSize: "9px", color: "#ffffff",
            }));
            container.add(scene.add.text(nameX, rowY, shortName(p.username), {
                fontFamily: FONT,
                fontSize: "9px", color: "#ffffff",
            }));
            COLUMNS.forEach((col, ci) => {
                const isScore = col.key === "score";
                const valueText = scene.add.text(colX(ci), rowY, String(p[col.key]), {
                    fontFamily: FONT,
                    fontSize: isScore ? "10px" : "9px",
                    color:    isScore ? "#ffcc33" : "#ffffff",
                });
                container.add(fitToWidth(valueText, columnWidth));
            });
        });

        if (showTime) {
            container.add(scene.add.text(12, 60 + rows.length * ROW_HEIGHT + 2,
                `Cleared in ${fmtTime(stats.clearTimeMs!)} ,  faster = more score`, {
                fontFamily: FONT,
                fontSize: "7px", color: "#aaaaaa",
            }));
        }

        const closeBtn = scene.add.text(panelWidth - 20, 8, "×", {
            fontFamily: FONT,
            fontSize: "14px", color: "#ffffff",
        }).setInteractive({ useHandCursor: true });
        closeBtn.on("pointerover", () => closeBtn.setColor("#ffcc33"));
        closeBtn.on("pointerout",  () => closeBtn.setColor("#ffffff"));
        closeBtn.on("pointerdown", () => { container.destroy(); onClose?.(); });
        container.add(closeBtn);

        // Succès franchis par cette run : pastilles par-dessus le récap (le serveur ne les joint qu'à un CLEARED).
        if (stats.result === "CLEARED" && stats.unlocked?.length)
            AchievementToast.show(scene, stats.unlocked);

        return container;
    }

    /** Ouvre ou ferme le récap (touche 'h') ; les compteurs vivent côté serveur. */
    toggleMatchStats(): void {
        // .active vaut false aussi après fermeture par "×".
        const wasOpen = this.matchStatsPanel?.active ?? false;
        this.closeMatchStats();
        if (wasOpen || !this.multiplayerSync)
            return;

        this.matchStatsOpen = true;
        this.multiplayerSync.requestMatchStats();
        // Redemande les stats tant que le panneau est ouvert.
        this.matchStatsPoll = this.scene.time.addEvent({
            delay: 1000,
            loop:  true,
            callback: () => this.multiplayerSync?.requestMatchStats(),
        });
    }

    /** Ferme le panneau et coupe le rafraîchissement, idempotent. */
    private closeMatchStats(): void {
        this.matchStatsOpen = false;
        this.matchStatsPanel?.destroy();
        this.matchStatsPanel = undefined;
        this.matchStatsPoll?.remove();
        this.matchStatsPoll = undefined;
        this.options.setSpectateTextVisible(true);
    }

    /** Affiche (ou remplace) le panneau, appelé à la demande ('h') ET en fin de match. */
    showMatchStats(stats: MatchStatsPayload): void {
        const isFinal = stats.result !== "IN_PROGRESS";
        // Réponse tardive ignorée ; les stats finales s'affichent toujours.
        if (!isFinal && !this.matchStatsOpen)
            return;

        // Solo + WIPED : on ne recouvre pas l'écran GAME OVER. Seule la touche 'h' l'ouvre.
        // (Un CLEARED, lui, est demandé par HouseScene via requestRunRecap() et doit s'afficher.)
        if (stats.result === "WIPED" && !this.matchStatsOpen && this.options.isSoloParty())
            return;

        this.matchStatsPanel?.destroy();
        this.matchStatsPanel = MatchStatsScreen.show(this.scene, stats, () => this.closeMatchStats());
        // Le panneau peut recouvrir "You are down, respawn in Ns" sur une caméra étroite : on masque ce texte tant qu'il est ouvert.
        this.options.setSpectateTextVisible(false);

        // Stats finales : on coupe le rafraîchissement.
        if (isFinal) {
            this.matchStatsOpen = false;
            this.matchStatsPoll?.remove();
            this.matchStatsPoll = undefined;
        }
    }
}

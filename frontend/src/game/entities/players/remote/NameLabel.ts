/**
 * File: NameLabel.ts
 *
 * Role: pseudo affiché juste au-dessus de la tête d'un coéquipier (voir RemotePlayer). La hauteur de la tête est mesurée
 * sur les pixels du skin, pour que le pseudo soit à la même distance de la tête pour tous les personnages.
 */

import Phaser from "phaser";

// Distance (px) entre le sommet de la tête (premier pixel visible) et le bas du pseudo, pour tous les skins.
const NAME_LABEL_OFFSET_Y = 2;

// Cache par frame ("texture:frame"), la mesure ne se fait qu'une fois par skin.
const emptyRowsCache = new Map<string, number>();

/** Nombre de lignes transparentes en haut de la frame (marge au-dessus de la tête). Lu une fois par skin, puis en cache. */
function emptyRowsOnTop(frame: Phaser.Textures.Frame): number {
    const key = `${frame.texture.key}:${frame.name}`;
    const cached = emptyRowsCache.get(key);
    if (cached !== undefined)
        return cached;

    let rows = 0;
    try {
        const w = frame.cutWidth;
        const h = frame.cutHeight;
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx) {
            ctx.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY, w, h, 0, 0, w, h);
            // 4 valeurs par pixel (rouge, vert, bleu, transparence) : la transparence du pixel (x, ligne) est à
            // l'index (ligne × largeur + x) × 4 + 3.
            const pixels = ctx.getImageData(0, 0, w, h).data;
            // On descend ligne par ligne jusqu'au premier pixel visible.
            search: for (rows = 0; rows < h; rows++) {
                for (let x = 0; x < w; x++) {
                    if (pixels[(rows * w + x) * 4 + 3] > 0)
                        break search;
                }
            }
            // frame entièrement vide : on ne corrige rien
            if (rows === h)
                rows = 0;
        }
    } catch {
        rows = 0; // lecture impossible : on garde l'ancien placement
    }
    emptyRowsCache.set(key, rows);
    return rows;
}

export class NameLabel {
    private readonly text: Phaser.GameObjects.Text;

    // Distance entre sprite.y et le haut de la tête, mesurée une fois sur la frame IDLE : le pseudo ne saute pas
    // pendant une attaque, dont la frame est plus haute sur certains skins.
    private readonly topOffsetPx: number;

    /** À créer quand le sprite a déjà sa frame idle, son échelle et son origine (la mesure se fait dessus). */
    constructor(scene: Phaser.Scene, sprite: Phaser.GameObjects.Sprite, username: string) {
        this.topOffsetPx = (sprite.displayOriginY - emptyRowsOnTop(sprite.frame)) * Math.abs(sprite.scaleY);

        // Depth élevée : toujours au-dessus des sprites de la scène.
        this.text = scene.add.text(sprite.x, sprite.y, username, {
            fontFamily:      "'Press Start 2P', monospace",
            fontSize:        "7px",
            color:           "#ffffff",
            stroke:          "#000000",
            strokeThickness: 3,
        }).setOrigin(0.5, 1).setDepth(50);
        this.follow(sprite);
    }

    /** Recale le pseudo au-dessus du sprite (à chaque image). */
    follow(sprite: Phaser.GameObjects.Sprite): void {
        this.text.setPosition(sprite.x, sprite.y - this.topOffsetPx - NAME_LABEL_OFFSET_Y);
    }

    setVisible(visible: boolean): void {
        this.text.setVisible(visible);
    }

    destroy(): void {
        this.text.destroy();
    }
}

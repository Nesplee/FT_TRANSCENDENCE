/**
 * Config par personnage (PRINCESS_CONFIGS) : ajouter une princesse = une entrée ici + son dossier d'assets.
 * Les feuilles sont découpées avec des rectangles EXACTS par frame (pas une grille fixe : largeur et espacement
 * varient, exportées à la main). Chaque rectangle vient d'un scan des colonnes entièrement transparentes ; voir
 * PRINCESS_CONFIGS pour re-mesurer une feuille.
 *
 * Appeler Princess.preload(scene, character) dans le preload() de la scène avant de créer la princesse.
 */

import Phaser from "phaser";
import { setPositionByNetwork } from "../networkBody";

export type PrincessCharacter = "bubblegum" | "daisy";
type Facing = "front" | "back" | "left" | "right";
type Action   = "idle" | "walk" | "crying" | "talk" | "reward";
type FrameKey = `${Action}-${Facing}`;

// "reward" joue UNE fois, lentement toutes les autres bouclent à vitesse normale comme avant.
const ANIM_PARAMS: Record<Action, { frameRate: number; repeat: number }> = {
    idle:   { frameRate: 8, repeat: -1 },
    walk:   { frameRate: 8, repeat: -1 },
    crying: { frameRate: 8, repeat: -1 },
    talk:   { frameRate: 8, repeat: -1 },
    reward: { frameRate: 4, repeat: 0 },
};

// Un rectangle par frame, x/w mesurés individuellement (voir plus haut), y
// toujours 0 et h fixe pour tout le fichier (un seul canevas par direction).
interface FrameDef { h: number; rects: { x: number; w: number }[] }

interface PrincessConfig {
    // Dossier sous assets/npc/princess/<folder>/<folder>_<action>_<face>.png
    folder: string;
    scale:  number;
    // Taille du corps physique en pixels
    bodySize: { w: number; h: number };
    // Sparse : toutes les actions/faces n'existent pas pour tous les personnages
    // (ex. daisy n'a "crying" qu'en "front", bubblegum n'en a pas).
    frames: Partial<Record<FrameKey, FrameDef>>;
}

// Rectangles des frames mesurés sur les feuilles (pas des grilles régulières) : chaque bloc de colonnes non transparentes = une frame.
// bubblegum.bodySize × scale ↔ serveur PRINCESS_BODY (sim/entities/npcs/npc.ts), pris pour les deux princesses.
const PRINCESS_CONFIGS: Record<PrincessCharacter, PrincessConfig> = {
    bubblegum: {
        folder: "bubblegum",
        scale:  0.57,
        bodySize: { w: 36, h: 90 },
        frames: {
            "idle-front": { h: 105, rects: [{ x: 3, w: 46 }, { x: 53, w: 46 }, { x: 103, w: 46 }, { x: 153, w: 46 }, { x: 203, w: 46 }, { x: 253, w: 46 }] },
            "idle-back":  { h: 104, rects: [{ x: 3, w: 42 }, { x: 49, w: 42 }, { x: 95, w: 42 }, { x: 141, w: 42 }, { x: 187, w: 42 }, { x: 233, w: 42 }] },
            "idle-left":  { h: 99,  rects: [{ x: 2, w: 40 }, { x: 46, w: 40 }, { x: 90, w: 40 }, { x: 134, w: 40 }, { x: 178, w: 40 }, { x: 222, w: 40 }] },
            "idle-right": { h: 99,  rects: [{ x: 3, w: 40 }, { x: 47, w: 40 }, { x: 91, w: 40 }, { x: 135, w: 40 }, { x: 179, w: 40 }, { x: 223, w: 40 }] },
            "walk-front": { h: 102, rects: [{ x: 3, w: 42 }, { x: 49, w: 42 }, { x: 95, w: 42 }, { x: 141, w: 42 }, { x: 187, w: 42 }, { x: 233, w: 42 }, { x: 279, w: 42 }, { x: 325, w: 42 }] },
            "walk-back":  { h: 108, rects: [{ x: 3, w: 42 }, { x: 49, w: 42 }, { x: 95, w: 42 }, { x: 141, w: 42 }, { x: 187, w: 42 }, { x: 233, w: 42 }, { x: 279, w: 42 }, { x: 325, w: 42 }] },
            "walk-left":  { h: 104, rects: [{ x: 4, w: 42 }, { x: 54, w: 38 }, { x: 100, w: 38 }, { x: 146, w: 38 }, { x: 192, w: 38 }, { x: 238, w: 38 }, { x: 282, w: 40 }, { x: 326, w: 42 }] },
            "walk-right": { h: 104, rects: [{ x: 3, w: 42 }, { x: 49, w: 40 }, { x: 95, w: 38 }, { x: 141, w: 38 }, { x: 187, w: 38 }, { x: 233, w: 38 }, { x: 279, w: 38 }, { x: 325, w: 42 }] },
            "talk-left":   { h: 108, rects: [{ x: 4, w: 38 }, { x: 46, w: 38 }, { x: 88, w: 38 }, { x: 130, w: 38 }] },
            "reward-front": { h: 108, rects: [{ x: 3, w: 48 }, { x: 55, w: 48 }, { x: 107, w: 48 }, { x: 159, w: 48 }] },
        },
    },
    daisy: {
        folder: "daisy",
        // Le canevas idle-front de bubblegum fait 105px de haut, celui de daisy 54px (même logique que characters.ts) :
        // on ramène Daisy à la même taille apparente que Bubblegum.
        scale: 0.5 * (105 / 54),
        bodySize: { w: 24, h: 46 },
        frames: {
            "idle-front":   { h: 54, rects: [{ x: 15, w: 24 }, { x: 45, w: 24 }, { x: 75, w: 24 }, { x: 105, w: 24 }, { x: 135, w: 24 }] },
            "idle-back":    { h: 54, rects: [{ x: 4,  w: 24 }, { x: 34, w: 24 }, { x: 64, w: 24 }, { x: 94,  w: 24 }, { x: 124, w: 24 }] },
            "idle-left":    { h: 54, rects: [{ x: 4,  w: 24 }, { x: 34, w: 24 }, { x: 64, w: 24 }, { x: 94,  w: 24 }, { x: 124, w: 24 }] },
            "idle-right":   { h: 57, rects: [{ x: 9,  w: 24 }, { x: 39, w: 24 }, { x: 67, w: 24 }, { x: 98,  w: 24 }, { x: 128, w: 24 }] },
            "walk-front":   { h: 54, rects: [{ x: 15, w: 24 }, { x: 45, w: 24 }, { x: 75, w: 24 }, { x: 105, w: 24 }, { x: 135, w: 24 }] },
            "walk-back":    { h: 54, rects: [{ x: 4,  w: 24 }, { x: 34, w: 24 }, { x: 64, w: 24 }, { x: 94,  w: 24 }, { x: 124, w: 24 }] },
            "walk-left":    { h: 51, rects: [{ x: 6,  w: 24 }, { x: 36, w: 24 }, { x: 66, w: 24 }, { x: 96,  w: 24 }, { x: 126, w: 24 }] },
            "walk-right":   { h: 51, rects: [{ x: 7,  w: 24 }, { x: 37, w: 24 }, { x: 67, w: 24 }, { x: 97,  w: 24 }, { x: 127, w: 24 }] },
            "crying-front": { h: 57, rects: [{ x: 9,  w: 66 }, { x: 80, w: 64 }, { x: 150, w: 64 }, { x: 220, w: 66 }, { x: 292, w: 64 }, { x: 363, w: 64 }] },
            "talk-left":   { h: 59, rects: [{ x: 8, w: 28 }, { x: 48, w: 28 }, { x: 88, w: 27 }, { x: 126, w: 28 }] },
            "reward-left": { h: 53, rects: [{ x: 9, w: 26 }, { x: 44, w: 29 }, { x: 83, w: 32 }, { x: 126, w: 33 }] },
        },
    },
};

/** Tiled utilise "up"/"down"/"left"/"right" pour les PNJ, mais Princess attend "front"/"back"/"left"/"right". */
export function tiledFacingToDir(f: string): "front" | "back" | "left" | "right" {
    if (f === "up")
        return "back";
    if (f === "left")
        return "left";
    if (f === "right")
        return "right";
    return "front";
}

export class Princess {

    readonly id = "princess";
    readonly sprite: Phaser.Physics.Arcade.Sprite;

    private readonly scene:        Phaser.Scene;
    private readonly character:    PrincessCharacter;
    private readonly config:       PrincessConfig;
    private readonly speed:        number;

    private facing:     Facing      = "front";
    private crying = false;
    // Posé par pause() : le dialogue (puis la marche vers la sortie) est rejoué en local chez chaque client.
    private localDriven = false;

    constructor(
        scene:         Phaser.Scene,
        x:             number,
        y:             number,
        character:     PrincessCharacter,
        speed:         number  = 60,
        initialFacing: Facing  = "front",
    ) {
        this.scene        = scene;
        this.character    = character;
        this.config       = PRINCESS_CONFIGS[character];
        this.speed        = speed;
        this.facing       = initialFacing;

        const hasCrying = !!this.config.frames["crying-front"];
        this.crying = hasCrying;

        // Découpe les rectangles de frame sur les textures déjà chargées
        this.buildFrames();

        this.sprite = scene.physics.add.sprite(x, y, this.textureKey("idle", initialFacing), "0");
        this.sprite.setScale(this.config.scale);
        this.sprite.setDepth(2);
        (this.sprite.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);

        this.registerAnimations();
        if (hasCrying)
            this.playAnim("crying", "front");
        else
            this.playAnim("idle", this.facing);
    }

    // ── Static helpers ────────────────────────────────────────────────────────

    static preload(scene: Phaser.Scene, character: PrincessCharacter): void {
        const config = PRINCESS_CONFIGS[character];
        const BASE   = `src/game/assets/npc/princess/${config.folder}`;

        (Object.keys(config.frames) as FrameKey[]).forEach(key => {
            const [action, face] = key.split("-") as [Action, Facing];
            const textureKey = `${character}-${action}-${face}`;

            scene.load.image(textureKey, `${BASE}/${config.folder}_${action}_${face}.png`);
        });
    }

    /** Découpe chaque texture chargée en frames nommées 0..n-1 à partir des rectangles mesurés. */
    private buildFrames(): void {
        (Object.entries(this.config.frames) as [FrameKey, FrameDef][]).forEach(([frameKey, def]) => {
            const [action, face] = frameKey.split("-") as [Action, Facing];
            const texture = this.scene.textures.get(this.textureKey(action, face));
            // déjà découpée (ex. par une autre instance du même personnage)
            if (texture.has("0"))
                return;
            def.rects.forEach((r, i) => texture.add(String(i), 0, r.x, 0, r.w, def.h));
        });
    }

    // ── Per-frame update ──────────────────────────────────────────────────────

    /**
     * Simulation serveur : le serveur fait errer la princesse (position, marche ou arrêt, direction). Pas d'IA locale.
     * Daisy pleure sur place (elle ne bouge pas côté serveur non plus) : on ne touche alors pas à son animation.
     */
    applyServerState(x: number, y: number, walking: boolean, facing: Facing): void {
        setPositionByNetwork(this.sprite, x, y);
        this.facing = facing;
        if (this.crying)
            return;
        this.playAnim(walking ? "walk" : "idle", facing, true);
    }

    /** Vrai dès qu'une cinématique locale a repris la main : on ne suit plus le serveur (voir syncTypes.SyncableNpc). */
    isLocallyDriven(): boolean { return this.localDriven; }

    // ── State transitions ─────────────────────────────────────────────────────

    // ── Dialogue helpers ──────────────────────────────────────────────────────

    /** Stop wandering/crying and turn to face the player. */
    pause(playerX: number, playerY: number): void {
        (this.sprite.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
        this.localDriven = true;
        this.crying = false; // sort de "crying" pour de bon dès la première interaction
        const dx = playerX - this.sprite.x;
        const dy = playerY - this.sprite.y;
        this.changeFacing(dx, dy);
        this.playAnim("idle", this.facing, true);
    }

    /** Anim "talk" de la cinématique de HouseScene, sur la seule face qui l'a (voir findFace). Ne fait rien si elle manque. */
    playTalk(): void {
        const face = this.findFace("talk");
        if (face)
            this.playAnim("talk", face, true);
    }

    playReward(): void {
        const face = this.findFace("reward");
        if (face)
            this.playAnim("reward", face, true);
    }

    private findFace(action: Action): Facing | undefined {
        const faces: Facing[] = ["front", "back", "left", "right"];
        return faces.find(f => this.config.frames[`${action}-${f}` as FrameKey]);
    }

    /** Walk toward a world position each frame. Stops when within 8px. */
    walkToward(targetX: number, targetY: number): void {
        const dx   = targetX - this.sprite.x;
        const dy   = targetY - this.sprite.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 8) {
            (this.sprite.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
            this.playAnim("idle", this.facing, true);
            return;
        }
        const norm = 1 / dist;
        const vx   = dx * norm * this.speed;
        const vy   = dy * norm * this.speed;
        (this.sprite.body as Phaser.Physics.Arcade.Body).setVelocity(vx, vy);
        this.changeFacing(vx, vy);
        this.playAnim("walk", this.facing, true);
    }

    private changeFacing(vx: number, vy: number): void {
        const next: Facing = Math.abs(vx) >= Math.abs(vy)
            ? (vx > 0 ? "right" : "left")
            : (vy  > 0 ? "front" : "back");
        this.facing = next;
    }

    // ── Textures / animations ─────────────────────────────────────────────────

    /**
     * Seul point de passage pour changer d'animation : recentre aussi la hitbox sur la frame affichée (voir resyncBody),
     * car "crying" a un canevas bien plus large que idle/walk.
     */
    private playAnim(action: Action, face: Facing, ignoreIfPlaying = false): void {
        this.sprite.play(this.animKey(action, face), ignoreIfPlaying);
        this.resyncBody();
    }

    private resyncBody(): void {
        (this.sprite.body as Phaser.Physics.Arcade.Body)
            .setSize(this.config.bodySize.w, this.config.bodySize.h, true);
    }

    private textureKey(action: Action, face: Facing): string {
        return `${this.character}-${action}-${face}`;
    }

    private animKey(action: Action, face: Facing): string {
        return this.textureKey(action, face);
    }

    private registerAnimations(): void {
        (Object.entries(this.config.frames) as [FrameKey, FrameDef][]).forEach(([frameKey, def]) => {
            const [action, face] = frameKey.split("-") as [Action, Facing];
            const key        = this.animKey(action, face);
            const textureKey = this.textureKey(action, face);
            // déjà enregistrée (ex. par une autre instance du même personnage)
            if (this.scene.anims.exists(key))
                return;
            const { frameRate, repeat } = ANIM_PARAMS[action];
            this.scene.anims.create({
                key,
                // Frames nommées "0".."n-1" (voir buildFrames), pas
                // generateFrameNumbers, qui suppose une grille régulière.
                frames: def.rects.map((_, i) => ({ key: textureKey, frame: String(i) })),
                frameRate,
                repeat,
            });
        });
    }
}

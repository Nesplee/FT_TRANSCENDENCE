/**
 * File: characters.ts
 *
 * Role: config de TOUS les personnages jouables (un spritesheet par action et par direction). Ajouter un personnage =
 * ranger ses sprites (bake_spritesheets.py, voir assets/players/Player.md) + une entrée dans CHARACTERS, sans toucher
 * à Player.ts. Un skin inconnu devient DEFAULT_CHARACTER.
 */
import { CHARACTERS } from "./data";

export type Direction = "down" | "up" | "left" | "right";
export type Face = "front" | "back" | "left" | "right";

// Direction de déplacement → face du fichier <key>_<action>_<face>.png.
export const DIR_TO_FACE: Record<Direction, Face> = {
    down: "front", up: "back", left: "left", right: "right",
};

// Inverse : retrouve la direction depuis le nom d'une texture ("jinx-walk-left" → "left"), voir RemotePlayer.
export const FACE_TO_DIR: Record<Face, Direction> = {
    front: "down", back: "up", left: "left", right: "right",
};

export type CharacterConfig = {
    scale: number;
    // Hitbox, en pixels du canevas (Phaser applique `scale`).
    bodySize: { w: number; h: number };
    // Une position de hitbox par direction (les canevas n'ont pas la même largeur). Directions sans dessin
    // (ex. Mordecai, sans face ni dos) : copie de left/right, jamais lue (voir Player.renderDir).
    bodyOffset: Record<Direction, { x: number; y: number }>;
    // Une taille par face, partagée par idle/walk/attack. Partial : une face sans dessin est simplement omise.
    frameSize: Partial<Record<Face, { w: number; h: number }>>;
    frameRate: { idle: number; walk: number; attack: number };
    // Pixels vides sous les pieds (canevas agrandi pour un effet d'attaque qui déborde vers le bas, ex. Bubble).
    feetInset?: number;
    // true : filtrage lisse au lieu du pixel art (dessins "cartoon" comme Gumball, flous en nearest-neighbor).
    smooth?: boolean;
};

/**
 * Direction à AFFICHER pour ce skin : facingDir, sauf s'il n'a pas de dessin pour elle (Mordecai, sans face ni dos),
 * on garde alors la dernière gauche/droite. Partagé par Player et RemotePlayer.
 */
export function renderDirFor(config: CharacterConfig, facingDir: Direction, lastHorizontalDir: Direction): Direction {
    return config.frameSize[DIR_TO_FACE[facingDir]] ? facingDir : lastHorizontalDir;
}

/**
 * Origine du sprite (0 à 1 sur le canevas) posée sur la HITBOX : x au centre, y à la même hauteur au-dessus de son bas
 * que dans la direction de départ (ancrée aux pieds). Se retourner ne déplace donc pas la hitbox (avant : saut de 14 px
 * qui la faisait entrer dans les murs) ; c'est le canevas invisible qui bouge autour.
 */
export function bodyAnchorOrigin(config: CharacterConfig, dir: Direction): { x: number; y: number } {
    const frame = config.frameSize[DIR_TO_FACE[dir]];
    if (!frame)
        return { x: 0.5, y: 1 };
    const { w, h } = config.bodySize;
    const off = config.bodyOffset[dir];

    // Direction de départ du joueur : face avant, sinon profil droit (voir Player.lastHorizontalDir).
    const ref: Direction = config.frameSize.front ? "down" : config.frameSize.right ? "right" : dir;
    const refFrame = config.frameSize[DIR_TO_FACE[ref]] ?? frame;
    const feetY    = refFrame.h - (config.feetInset ?? 0);
    // Écart entre le bas de la hitbox et les pieds dans la direction de départ, reproduit partout.
    const gap = config.bodyOffset[ref].y + h - feetY;

    return {
        x: (off.x + w / 2) / frame.w,
        y: (off.y + h - gap) / frame.h,
    };
}

/** Skin utilisé quand aucun skin valide n'a été choisi. */
export const DEFAULT_CHARACTER = "finn";

/** La clé si elle désigne un personnage connu, sinon DEFAULT_CHARACTER. */
export function characterOrDefault(key: string | null | undefined): string {
    return key && CHARACTERS[key] ? key : DEFAULT_CHARACTER;
}

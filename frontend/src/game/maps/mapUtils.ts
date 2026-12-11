/**
 * mapUtils.ts, helpers pour lire les données Tiled et convertir
 * les coordonnées Tiled (px source 16×16) vers les coordonnées écran (800×600).
 */

import type Phaser from "phaser";

// ↔ serveur mêmes noms (sim/world/constants.ts).
export const MAP_W    = 800;
export const MAP_H    = 600;
export const COLS     = 30;
export const ROWS     = 20;
export const SRC_TILE = 16; // tilewidth/tileheight dans Tiled

// Facteurs d'échelle source → écran
export const  SCALE_X = MAP_W / (COLS * SRC_TILE); // 800/480 ≈ 1.667
export const SCALE_Y = MAP_H / (ROWS * SRC_TILE); // 600/320 = 1.875

// ── Types Tiled ──────────────────────────────────────────────────────────────

type TiledProp = {
    name:  string;
    type:  string;
    value: string | number | boolean;
};

export type TiledObject = {
    id:          number;
    /** Présent pour un objet-TUILE (outil « Insérer une tuile » de Tiled) : gid de la tuile à dessiner,
     *  pour afficher l'objet sans visuel codé en dur. */
    gid?:        number;
    name:        string;
    type:        string;
    x:           number;
    y:           number;
    width:       number;
    height:      number;
    properties?: TiledProp[];
    point?:      boolean;
    visible?:    boolean;
    // Objet polygone Tiled, width/height valent 0 dans ce cas, la vraie forme
    // est cette liste de points RELATIFS à (x, y). Voir mapUtils.polygonScreenPoints.
    polygon?:    { x: number; y: number }[];
};

/**
 * Points ABSOLUS d'un objet polygone Tiled, en coordonnées écran. Arcade ne gère que rectangles/cercles : l'appelant
 * fait un test point-dans-polygone (voir Dungeon7Scene.checkMountInteraction).
 */
export function polygonScreenPoints(obj: TiledObject): { x: number; y: number }[] {
    return obj.polygon!.map(p => ({
        x: (p.x + obj.x) * SCALE_X,
        y: (p.y + obj.y) * SCALE_Y,
    }));
}

export type TiledLayer = {
    id:      number;
    name:    string;
    type:    string;          // "tilelayer" | "objectgroup"
    data?:   number[];        // tilelayer
    objects?: TiledObject[];  // objectgroup
};

// ── Conversions ───────────────────────────────────────────────────────────────

/** Coordonnées Tiled (pixels source) → coordonnées écran */
export function toScreen(tx: number, ty: number) {
    return { x: tx * SCALE_X, y: ty * SCALE_Y };
}

/** Retourne le centre d'un objet */
export function objCenter(obj: TiledObject) {
    return {
        x: (obj.x + obj.width  / 2) * SCALE_X,
        y: (obj.y + obj.height / 2) * SCALE_Y,
    };
}

/** Calcule la taille réelle de l'objet pour adapter sur l'écran */
export function objScreenSize(obj: TiledObject) {
    return { w: obj.width * SCALE_X, h: obj.height * SCALE_Y };
}

// ── Accès aux layers ─────────────────────────────────────────────────────────

/** Retourne les objets visibles d'un objectgroup nommé */
export function getObjects(layers: TiledLayer[], layerName: string): TiledObject[] {
    const layer = layers.find(l => l.name === layerName && l.type === "objectgroup");
    return (layer?.objects ?? []).filter(o => o.visible !== false);
}

/** Retourne le tableau de tuiles d'un tilelayer nommé */
export function getTileData(layers: TiledLayer[], layerName: string): number[] {
    const layer = layers.find(l => l.name === layerName && l.type === "tilelayer");
    return layer?.data ?? [];
}

/** Lit une propriété d'un objet Tiled */
// on s'attend par défaut à une string si rien n'est précisé lors de l'appel,
// mais on peut très bien appeler la fonction avec
export function getProp<T = string>(obj: TiledObject, propName: string): T | undefined {
    return obj.properties?.find(p => p.name === propName)?.value as T | undefined;
}

/* Fusionne les tuiles collidables adjacentes */
function mergeCollisionRects(
    collisionData: number[], cols: number, rows: number,
): Array<{ c: number; r: number; w: number; h: number }> {
    const solid = (r: number, c: number) => collisionData[r * cols + c] !== 0;
    const used = Array.from({ length: rows }, () => new Array<boolean>(cols).fill(false));
    const rects: Array<{ c: number; r: number; w: number; h: number }> = [];

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (used[r][c] || !solid(r, c))
                continue;

            let w = 1;
            while (c + w < cols && !used[r][c + w] && solid(r, c + w))
                w++;

            let h = 1;
            rowScan:
            while (r + h < rows) {
                for (let cc = c; cc < c + w; cc++) {
                    if (used[r + h][cc] || !solid(r + h, cc))
                        break rowScan;
                }
                h++;
            }

            for (let rr = r; rr < r + h; rr++)
                for (let cc = c; cc < c + w; cc++)
                    used[rr][cc] = true;
            rects.push({ c, r, w, h });
        }
    }
    return rects;
}

/** Zone invisible de la taille d'un objet Tiled, pour détecter le joueur (porte, zone d'action...). */
export function addObjectZone(scene: Phaser.Scene, obj: TiledObject): Phaser.GameObjects.Zone {
    const c    = objCenter(obj);
    const s    = objScreenSize(obj);
    const zone = scene.add.zone(c.x, c.y, s.w, s.h);
    scene.physics.world.enable(zone);
    (zone.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
    return zone;
}

/** Ce que la carte dit d'un boss (position, PV, butin), avec des valeurs par défaut si son point manque. */
export function readBossSpawn(layers: TiledLayer[], typeEnemy: string) {
    const spawnObj = getObjects(layers, "EnemySpawn").find(o => getProp<string>(o, "type_enemy") === typeEnemy);
    const rawDrop  = spawnObj ? getProp<string>(spawnObj, "dropType") : undefined;
    return {
        pos:       spawnObj ? toScreen(spawnObj.x, spawnObj.y) : { x: MAP_W / 2, y: MAP_H / 3 },
        hp:        spawnObj ? (getProp<number>(spawnObj, "hp")    ?? 20)  : 20,
        dropType:  (rawDrop === "heart" ? "heart" : "coin") as "coin" | "heart",
        dropCount: spawnObj ? (getProp<number>(spawnObj, "numberItem") ?? 6) : 6,
    };
}

/**
 * Crée les murs physiques d'une salle : un corps invisible par rectangle de tuiles de collision (voir
 * mergeCollisionRects). Les tuiles gardent la taille standard même sur une carte plus grande (cols/rows).
 * Les corps utilisent la texture "pixel" (voir BaseScene.createBackground).
 */
export function buildCollisionWalls(scene: Phaser.Scene, collisionData: number[], cols: number, rows: number): Phaser.Physics.Arcade.StaticGroup {
    const tileW = MAP_W / COLS;
    const tileH = MAP_H / ROWS;
    const walls = scene.physics.add.staticGroup();

    for (const { c, r, w, h } of mergeCollisionRects(collisionData, cols, rows)) {
        const x = c * tileW + (w * tileW) / 2;
        const y = r * tileH + (h * tileH) / 2;
        const s = walls.create(x, y, "pixel") as Phaser.Physics.Arcade.Sprite;
        s.setVisible(false).setDisplaySize(w * tileW, h * tileH);
        (s.body as Phaser.Physics.Arcade.StaticBody).setSize(w * tileW, h * tileH);
        s.refreshBody();
    }
    return walls;
}

/** Position écran du point de spawn du joueur : le premier objet du layer PlayerSpawn, comme le serveur. */
export function playerSpawnPos(layers: TiledLayer[]): { x: number; y: number } | undefined {
    const spawn = getObjects(layers, "PlayerSpawn")[0];
    return spawn ? toScreen(spawn.x, spawn.y) : undefined;
}

/**
 * Position écran à côté d'une porte, pour un joueur qui arrive par elle. tiles : la distance, mesurée depuis le bord
 * de la porte (from = "edge") ou depuis son centre (from = "center"). undefined si la porte n'existe pas.
 */
export function besideDoorPos(
    layers:   TiledLayer[],
    doorName: string,
    side:     "left" | "right" | "up" | "down",
    tiles = 1,
    from: "edge" | "center" = "edge",
): { x: number; y: number } | undefined {
    const door = getObjects(layers, "Interactive").find(o => o.name === doorName);
    if (!door)
        return undefined;
    const halfW = from === "edge" ? door.width  / 2 : 0;
    const halfH = from === "edge" ? door.height / 2 : 0;
    const gap   = tiles * SRC_TILE;
    let x = door.x + door.width  / 2;
    let y = door.y + door.height / 2;
    if (side === "left")  x -= halfW + gap;
    if (side === "right") x += halfW + gap;
    if (side === "up")    y -= halfH + gap;
    if (side === "down")  y += halfH + gap;
    return toScreen(x, y);
}

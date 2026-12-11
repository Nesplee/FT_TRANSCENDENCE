// ─────────────────────────────────────────────────────────────────────────────
// sim/physics/grid.ts
// Rôle : la grille de collision d'une carte : tuiles de mur du calque
// "Collision", tuiles d'eau, et obstacles qui vont et viennent (portes, coffres).
// Équivalent serveur des murs du client (buildWalls). Hors de la carte = mur.
// ─────────────────────────────────────────────────────────────────────────────
import { EPSILON, TILE_HEIGHT, TILE_WIDTH } from '../world/constants';
import type { MapData } from '../world/types';
import { rectsOverlap, type Rect } from './shapes';

export class CollisionGrid {
	readonly cols: number;
	readonly rows: number;
	readonly tileWidth  = TILE_WIDTH;
	readonly tileHeight = TILE_HEIGHT;
	// Une case par tuile, rangée après rangée (voir tileIndex) : 1 = mur, 0 = libre.
	private wallTiles: Uint8Array;
	// Donjon 7 seulement : 1 = eau. Voir isBlockedTile.
	private waterTiles?: Uint8Array;
	// Obstacles qui ne suivent pas la grille (portes, coffres, vases), rangés par nom.
	private readonly obstacles = new Map<string, Rect>();

	constructor(cols: number, rows: number) {
		this.cols      = cols;
		this.rows      = rows;
		this.wallTiles = new Uint8Array(cols * rows);
	}

	/** Construit la grille d'une carte générée (une chaîne par rangée, '1' = tuile marquée). */
	static fromMap(map: MapData): CollisionGrid {
		const grid = new CollisionGrid(map.cols, map.rows);
		grid.wallTiles = grid.readLayer(map.collision);
		if (map.water)
			grid.waterTiles = grid.readLayer(map.water);
		return grid;
	}

	/** Transforme un calque texte ('1' = marqué) en tableau de 0/1 indexé par tileIndex. */
	private readLayer(lines: string[]): Uint8Array {
		const tiles = new Uint8Array(this.cols * this.rows);
		lines.forEach((line, row) => {
			for (let col = 0; col < this.cols; col++) {
				if (line[col] === '1')
					tiles[this.tileIndex(col, row)] = 1;
			}
		});
		return tiles;
	}

	/** Position de la tuile (col, row) dans les tableaux : les rangées sont mises bout à bout. */
	private tileIndex(col: number, row: number): number {
		return row * this.cols + col;
	}

	get hasWater(): boolean {
		return this.waterTiles !== undefined;
	}

	// Taille de la carte en pixels.
	get worldWidth(): number {
		return this.cols * this.tileWidth;
	}
	get worldHeight(): number {
		return this.rows * this.tileHeight;
	}

	isInsideMap(col: number, row: number): boolean {
		return col >= 0 && row >= 0 && col < this.cols && row < this.rows;
	}

	/**
	 * La tuile bloque-t-elle le passage ? Un mur bloque toujours, l'eau dépend de `swimming` :
	 * celui qui nage (Gyarados, joueur sur un Lapras) est bloqué par la TERRE, les autres par l'EAU.
	 */
	isBlockedTile(col: number, row: number, swimming = false): boolean {
		if (!this.isInsideMap(col, row))
			return true;
		const index = this.tileIndex(col, row);
		if (this.wallTiles[index] === 1)
			return true;
		if (!this.waterTiles)
			return false;
		const isWater = this.waterTiles[index] === 1;
		return swimming ? !isWater : isWater;
	}

	// Colonne / rangée de la tuile qui contient cette coordonnée en pixels.
	colAt(x: number): number {
		return Math.floor(x / this.tileWidth);
	}
	rowAt(y: number): number {
		return Math.floor(y / this.tileHeight);
	}

	// Obstacles ajoutés ou retirés par le niveau (porte qui s'ouvre, coffre qui apparaît).
	addObstacle(name: string, rect: Rect): void {
		this.obstacles.set(name, rect);
	}
	removeObstacle(name: string): void {
		this.obstacles.delete(name);
	}
	obstacleRects(): IterableIterator<Rect> {
		return this.obstacles.values();
	}

	/** Un rectangle centré en (x, y) touche-t-il une tuile qui bloque ou un obstacle ? */
	isRectBlocked(x: number, y: number, width: number, height: number, swimming = false): boolean {
		// Tuiles couvertes par le rectangle (EPSILON : un bord pile sur une ligne ne déborde pas).
		const firstCol = this.colAt(x - width / 2 + EPSILON);
		const lastCol  = this.colAt(x + width / 2 - EPSILON);
		const firstRow = this.rowAt(y - height / 2 + EPSILON);
		const lastRow  = this.rowAt(y + height / 2 - EPSILON);
		for (let row = firstRow; row <= lastRow; row++) {
			for (let col = firstCol; col <= lastCol; col++) {
				if (this.isBlockedTile(col, row, swimming))
					return true;
			}
		}
		const rect = { x, y, width, height };
		for (const obstacle of this.obstacles.values()) {
			if (rectsOverlap(rect, obstacle, EPSILON))
				return true;
		}
		return false;
	}

	/**
	 * Place libre la plus proche de (x, y) pour un rectangle entier (pas seulement son centre) : (x, y) s'il y tient,
	 * sinon le point le plus proche où il tient, cherché toutes les demi-tuiles. Sert aux apparitions, aux
	 * téléportations, au butin et à la descente d'un Lapras. Rend (x, y) si rien n'est libre.
	 */
	nearestFreeSpot(x: number, y: number, width: number, height: number, swimming = false): { x: number; y: number } {
		let nearest = { x, y };
		if (!this.isRectBlocked(x, y, width, height, swimming))
			return nearest;
		let nearestDistance = Infinity;
		for (let spotY = 0; spotY <= this.worldHeight; spotY += this.tileHeight / 2) {
			for (let spotX = 0; spotX <= this.worldWidth; spotX += this.tileWidth / 2) {
				const distance = Math.hypot(spotX - x, spotY - y);
				if (distance >= nearestDistance || this.isRectBlocked(spotX, spotY, width, height, swimming))
					continue;
				nearestDistance = distance;
				nearest = { x: spotX, y: spotY };
			}
		}
		return nearest;
	}
}

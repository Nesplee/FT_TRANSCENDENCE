// ─────────────────────────────────────────────────────────────────────────────
// sim/physics/body.ts
// Rôle : le corps physique d'une entité (ennemi, joueur, PNJ) et son déplacement
// contre les murs de la grille.
//
// C'est le strict nécessaire d'Arcade Physics (le moteur de Phaser) : un
// rectangle déplacé axe par axe, sans gravité ni rebond.
// ─────────────────────────────────────────────────────────────────────────────
import { EPSILON } from '../world/constants';
import type { CollisionGrid } from './grid';
import { rectsOverlap } from './shapes';

// Taille max d'un petit pas, en tuiles : une demi-tuile, pour que même un dash
// rapide ne puisse pas « sauter » par-dessus un mur d'une tuile.
const MAX_SMALL_STEP_IN_TILES = 0.5;
// Pour savoir si un mur est collé au corps, on teste le corps décalé de ces px.
const WALL_CHECK_DISTANCE = 0.5;

export interface Body {
	// Centre du rectangle, en pixels.
	x: number;
	y: number;
	width: number;
	height: number;
	// Vitesse, en px/s.
	velocityX: number;
	velocityY: number;
	// Côtés collés à un mur après le DERNIER déplacement (même nom que dans Phaser).
	blocked: { left: boolean; right: boolean; up: boolean; down: boolean };
	// false = traverse les murs (chauve-souris), reste seulement dans la carte.
	collides: boolean;
	// true = nage : bloqué par la terre au lieu de l'eau (voir CollisionGrid.isBlockedTile).
	swim?: boolean;
}

export function newBody(x: number, y: number, width: number, height: number, collides = true): Body {
	return {
		x, y, width, height,
		velocityX: 0, velocityY: 0,
		blocked: { left: false, right: false, up: false, down: false },
		collides,
	};
}

/**
 * Avance le corps pendant `deltaSeconds` à sa vitesse actuelle, en s'arrêtant aux murs.
 * Le trajet est coupé en petits pas, et chaque pas bouge d'abord en X puis en Y :
 * contre un mur en biais, le corps glisse au lieu de s'arrêter net.
 */
export function moveBody(body: Body, grid: CollisionGrid, deltaSeconds: number): void {
	const totalMoveX = body.velocityX * deltaSeconds;
	const totalMoveY = body.velocityY * deltaSeconds;
	const longestMoveInTiles = Math.max(Math.abs(totalMoveX) / grid.tileWidth, Math.abs(totalMoveY) / grid.tileHeight);
	const smallStepCount     = Math.max(1, Math.ceil(longestMoveInTiles / MAX_SMALL_STEP_IN_TILES));

	for (let step = 0; step < smallStepCount; step++) {
		if (totalMoveX !== 0) {
			body.x += totalMoveX / smallStepCount;
			stopAtWallX(body, grid, totalMoveX > 0);
		}
		if (totalMoveY !== 0) {
			body.y += totalMoveY / smallStepCount;
			stopAtWallY(body, grid, totalMoveY > 0);
		}
	}
	updateBlockedSides(body, grid);
}

/**
 * Met à jour `blocked` : quels côtés sont collés à un mur maintenant (qu'on ait bougé ou non).
 * Sert à la patrouille, qui fait demi-tour contre un mur (voir patrolBackAndForth).
 */
function updateBlockedSides(body: Body, grid: CollisionGrid): void {
	// Le corps toucherait-il un mur s'il était centré en (x, y) ? Toujours non pour une chauve-souris…
	const wouldHitWallAt = (x: number, y: number) => body.collides && grid.isRectBlocked(x, y, body.width, body.height, body.swim);
	// … d'où le test du bord de la carte en plus, qui vaut pour tout le monde.
	const gap = WALL_CHECK_DISTANCE;
	body.blocked.left  = body.x - body.width / 2 - gap < 0                 || wouldHitWallAt(body.x - gap, body.y);
	body.blocked.right = body.x + body.width / 2 + gap > grid.worldWidth   || wouldHitWallAt(body.x + gap, body.y);
	body.blocked.up    = body.y - body.height / 2 - gap < 0                || wouldHitWallAt(body.x, body.y - gap);
	body.blocked.down  = body.y + body.height / 2 + gap > grid.worldHeight || wouldHitWallAt(body.x, body.y + gap);
}

/**
 * Après un petit pas horizontal : si le bord avant du corps est entré dans un mur ou
 * un obstacle, on le recale juste contre et on met sa vitesse horizontale à 0.
 * Le recalage laisse EPSILON px d'écart, sinon le corps compterait encore comme « dans » le mur.
 */
function stopAtWallX(body: Body, grid: CollisionGrid, movingRight: boolean): void {
	const frontEdgeX = movingRight ? body.x + body.width / 2 : body.x - body.width / 2;
	const col        = grid.colAt(frontEdgeX);
	// Rangées de tuiles que le corps occupe en hauteur.
	const firstRow = grid.rowAt(body.y - body.height / 2 + EPSILON);
	const lastRow  = grid.rowAt(body.y + body.height / 2 - EPSILON);

	// Sortir de la carte compte comme un mur, même pour un corps qui traverse les murs.
	let hitsWall = col < 0 || col >= grid.cols;
	if (!hitsWall && body.collides) {
		for (let row = firstRow; row <= lastRow && !hitsWall; row++) {
			if (grid.isBlockedTile(col, row, body.swim))
				hitsWall = true;
		}
	}
	if (hitsWall) {
		if (movingRight)
			body.x = col * grid.tileWidth - body.width / 2 - EPSILON;        // contre le bord gauche de la tuile
		else
			body.x = (col + 1) * grid.tileWidth + body.width / 2 + EPSILON;  // contre son bord droit
		body.velocityX = 0;
	}

	if (!body.collides)
		return;
	for (const obstacle of grid.obstacleRects()) {
		if (!rectsOverlap(body, obstacle, EPSILON))
			continue;
		body.x = movingRight
			? obstacle.x - obstacle.width / 2 - body.width / 2 - EPSILON
			: obstacle.x + obstacle.width / 2 + body.width / 2 + EPSILON;
		body.velocityX = 0;
	}
}

/** Même chose que stopAtWallX, sur l'axe vertical. */
function stopAtWallY(body: Body, grid: CollisionGrid, movingDown: boolean): void {
	const frontEdgeY = movingDown ? body.y + body.height / 2 : body.y - body.height / 2;
	const row        = grid.rowAt(frontEdgeY);
	// Colonnes de tuiles que le corps occupe en largeur.
	const firstCol = grid.colAt(body.x - body.width / 2 + EPSILON);
	const lastCol  = grid.colAt(body.x + body.width / 2 - EPSILON);

	let hitsWall = row < 0 || row >= grid.rows;
	if (!hitsWall && body.collides) {
		for (let col = firstCol; col <= lastCol && !hitsWall; col++) {
			if (grid.isBlockedTile(col, row, body.swim))
				hitsWall = true;
		}
	}
	if (hitsWall) {
		if (movingDown)
			body.y = row * grid.tileHeight - body.height / 2 - EPSILON;        // contre le haut de la tuile
		else
			body.y = (row + 1) * grid.tileHeight + body.height / 2 + EPSILON;  // contre son bas
		body.velocityY = 0;
	}

	if (!body.collides)
		return;
	for (const obstacle of grid.obstacleRects()) {
		if (!rectsOverlap(body, obstacle, EPSILON))
			continue;
		body.y = movingDown
			? obstacle.y - obstacle.height / 2 - body.height / 2 - EPSILON
			: obstacle.y + obstacle.height / 2 + body.height / 2 + EPSILON;
		body.velocityY = 0;
	}
}

// ─────────────────────────────────────────────────────────────────────────────
// sim/physics/shapes.ts
// Rôle : les rectangles et les tests « est-ce qu'ils se touchent ? ».
// Sert aux zones d'attaque, aux contacts ennemi/joueur et aux explosions.
// ─────────────────────────────────────────────────────────────────────────────

/** Rectangle droit (côtés horizontaux/verticaux). (x, y) est son CENTRE, pas son coin. */
export interface Rect {
	x: number;
	y: number;
	width: number;
	height: number;
}

/** Le même rectangle, agrandi `scale` fois autour de son centre. */
export function scaleRect(rect: Rect, scale: number): Rect {
	return { x: rect.x, y: rect.y, width: rect.width * scale, height: rect.height * scale };
}

/**
 * Deux rectangles se recouvrent-ils ? Se toucher par le bord ne compte pas.
 * `minOverlap` : ils doivent se recouvrir de PLUS que ça (en px) pour compter.
 */
export function rectsOverlap(first: Rect, second: Rect, minOverlap = 0): boolean {
	return Math.abs(first.x - second.x) < (first.width + second.width) / 2 - minOverlap
		&& Math.abs(first.y - second.y) < (first.height + second.height) / 2 - minOverlap;
}

/**
 * Contact : recouvrement OU simple frôlement (à `margin` px près). Deux corps
 * collés l'un contre l'autre se touchent sans se recouvrir : Phaser compte ça
 * comme un contact, un test de recouvrement strict le raterait.
 */
export function rectsTouch(first: Rect, second: Rect, margin = 1.5): boolean {
	return Math.abs(first.x - second.x) <= (first.width + second.width) / 2 + margin
		&& Math.abs(first.y - second.y) <= (first.height + second.height) / 2 + margin;
}

/**
 * De combien pousser `moving` pour qu'il ne recouvre plus `fixed` ?
 * On le pousse par le côté le plus court. Rend null s'ils ne se recouvrent pas.
 */
export function pushOutOf(moving: Rect, fixed: Rect): { pushX: number; pushY: number } | null {
	const overlapX = (moving.width + fixed.width) / 2 - Math.abs(moving.x - fixed.x);
	const overlapY = (moving.height + fixed.height) / 2 - Math.abs(moving.y - fixed.y);
	if (overlapX <= 0 || overlapY <= 0)
		return null;
	if (overlapX < overlapY)
		return { pushX: (moving.x < fixed.x ? -overlapX : overlapX), pushY: 0 };
	return { pushX: 0, pushY: (moving.y < fixed.y ? -overlapY : overlapY) };
}

/**
 * Rectangle TOURNÉ dans la direction d'un coup d'épée (ex. vers le haut-droite).
 *   - (x, y)       : son centre ;
 *   - (dirX, dirY) : la direction du coup, vecteur de longueur 1 ;
 *   - halfLength   : moitié de sa longueur, mesurée DANS la direction du coup ;
 *   - halfWidth    : moitié de sa largeur, mesurée sur le côté.
 */
export interface RotatedRect {
	x: number;
	y: number;
	dirX: number;
	dirY: number;
	halfLength: number;
	halfWidth: number;
}

/** Le plus petit rectangle droit qui contient entièrement le rectangle tourné. */
export function boundingRect(rotated: RotatedRect): Rect {
	const halfSizeX = rotated.halfLength * Math.abs(rotated.dirX) + rotated.halfWidth * Math.abs(rotated.dirY);
	const halfSizeY = rotated.halfLength * Math.abs(rotated.dirY) + rotated.halfWidth * Math.abs(rotated.dirX);
	return { x: rotated.x, y: rotated.y, width: halfSizeX * 2, height: halfSizeY * 2 };
}

/**
 * Un rectangle tourné touche-t-il un rectangle droit ? On regarde les deux formes
 * sous 3 angles : si on voit un espace entre elles sous UN SEUL angle, elles ne se
 * touchent pas (« théorème des axes séparateurs »).
 */
export function rotatedRectOverlaps(rotated: RotatedRect, rect: Rect): boolean {
	// Angle 1 : vue de face (x et y). Si même le rectangle qui l'entoure ne touche pas, c'est non.
	if (!rectsOverlap(boundingRect(rotated), rect))
		return false;
	// Angles 2 et 3 : vue dans la direction du coup, puis vue de côté.
	const sideX = -rotated.dirY;
	const sideY = rotated.dirX;
	return overlapSeenAlong(rotated.dirX, rotated.dirY, rotated.halfLength, rotated, rect)
		&& overlapSeenAlong(sideX, sideY, rotated.halfWidth, rotated, rect);
}

/**
 * Vus le long de la direction (lineX, lineY), les deux rectangles se chevauchent-ils ?
 * On compare l'écart entre leurs centres à la somme de leurs demi-tailles dans cette direction.
 */
function overlapSeenAlong(lineX: number, lineY: number, rotatedHalfSize: number, rotated: RotatedRect, rect: Rect): boolean {
	const centersGap = Math.abs((rect.x - rotated.x) * lineX + (rect.y - rotated.y) * lineY);
	return centersGap < rotatedHalfSize + (rect.width / 2) * Math.abs(lineX) + (rect.height / 2) * Math.abs(lineY);
}

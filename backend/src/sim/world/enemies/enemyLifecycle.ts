// ─────────────────────────────────────────────────────────────────────────────
// sim/world/enemies/enemyLifecycle.ts
// Rôle : la vie des ennemis dans le monde : apparition, déplacement à chaque
// pas (IA puis corps contre les murs), placement, collisions avec joueurs et
// caisses, et mort. Leur IA est dans entities/enemies/ (voir ai.ts).
// ─────────────────────────────────────────────────────────────────────────────
import type { World } from '../World';
import type { SimPlayer } from '../../entities/players/player';
import { updateEnemyAi } from '../../entities/enemies/ai';
import { ELECTRODE_EXPLOSION_RADIUS } from '../../entities/enemies/constants';
import { enemyStats, isBoss, isVanished, newEnemy } from '../../entities/enemies/enemy';
import { findNearestTarget } from '../../entities/enemies/movement';
import type { AiContext, Enemy, SpawnSpec } from '../../entities/enemies/types';
import { moveBody } from '../../physics/body';
import { pushOutOf, rectsOverlap, type Rect } from '../../physics/shapes';
import { DT_MS, DT_SECONDS, EPSILON, FACING_VECTORS } from '../constants';
import type { EnemyKind, SimEvent, SpecialAttack } from '../types';
import { dropBossLoot, dropEnemyLoot } from '../loot/loot';
import { hurtPlayersInExplosion } from '../players/playerLifecycle';
import { addSpecialAttack } from '../bosses/specialAttacks';

/** Fait apparaître un ennemi et annonce son 'spawn'. */
export function spawnEnemy(world: World, id: string, kind: EnemyKind, x: number, y: number, hp: number, speed: number, spawnSpec: SpawnSpec): Enemy {
	const enemy = newEnemy(id, world.nextEnemyIndex++, kind, x, y, hp, speed, spawnSpec);
	const body = enemy.body;
	// Gyarados : confiné à l'eau (donjon 7), comme le joueur monté sur un Lapras.
	if (kind === 'gyarados' && world.grid.hasWater)
		body.swim = true;
	// Un terrestre demandé dans un mur serait coincé pour toujours : on le pose
	// sur la case libre la plus proche (les points de Tiled sont déjà libres).
	if (body.collides && !body.swim) {
		const freeSpot = world.grid.nearestFreeSpot(x, y, body.width, body.height);
		body.x = freeSpot.x;
		body.y = freeSpot.y;
	}
	keepEnemyInside(world, enemy);   // un point d'apparition au bord de la carte ne laisse pas un monstre à moitié dehors
	world.enemies.set(id, enemy);
	world.storeEvent({ type: 'spawn', id, idx: enemy.index, kind, x: body.x, y: body.y, hp, maxHp: enemy.maxHp, speed });
	return enemy;
}

/** Pour chaque ennemi : son IA choisit une vitesse, puis son corps est déplacé contre les murs. */
export function moveEnemies(world: World): void {
	// Ce que l'IA a le droit de voir et de faire dans le monde (voir AiContext dans entities/enemies/types.ts).
	const context: AiContext = {
		targets: world.alivePositions(),
		now: world.now,
		deltaMs: DT_MS,
		emit: (event: SimEvent) => world.storeEvent(event),
		strikeArea: (x: number, y: number, radius: number) => hurtPlayersInExplosion(world, x, y, radius),
		findAmbushTarget: (from: { x: number; y: number }) => findAmbushTarget(world, from),
		placeEnemy: (enemy: Enemy, x: number, y: number) => placeEnemy(world, enemy, x, y),
		addSpecialAttack: (kind: SpecialAttack['kind'], owner: Enemy, x: number, y: number) => addSpecialAttack(world, kind, owner, x, y),
	};
	// Array.from : on parcourt une COPIE de la liste, car un ennemi peut mourir (et en être retiré) pendant la boucle.
	for (const enemy of Array.from(world.enemies.values())) {
		updateEnemyAi(enemy, context);
		const startX = enemy.body.x;
		const startY = enemy.body.y;
		moveBody(enemy.body, world.grid, DT_SECONDS);
		stopAtPlayers(world, enemy, startX, startY);
		keepEnemyInside(world, enemy);

		// Electrode : le compte à rebours de l'alerte est écoulé, il explose de lui-même.
		if (enemy.kind === 'electrode' && enemy.state === 'alert' && world.now >= enemy.alertUntil)
			killEnemy(world, enemy, null);
	}
}

// ── Callbacks de l'IA (voir AiContext dans entities/enemies/types.ts) ────────

/** Le joueur vivant le plus proche, avec la direction dans laquelle il regarde (pour réapparaître dans son dos). */
function findAmbushTarget(world: World, from: { x: number; y: number }): { x: number; y: number; facingX: number; facingY: number } | undefined {
	const nearestPlayer = findNearestTarget(from, world.alivePositions());
	if (!nearestPlayer)
		return undefined;
	const facing = FACING_VECTORS[nearestPlayer.dir] ?? { x: 0, y: 0 };
	return { x: nearestPlayer.x, y: nearestPlayer.y, facingX: facing.x, facingY: facing.y };
}

/** Téléporte un ennemi ; s'il tombe dans un mur, on le décale sur la case libre la plus proche. */
function placeEnemy(world: World, enemy: Enemy, x: number, y: number): void {
	const body = enemy.body;
	if (body.collides) {
		const freeSpot = world.grid.nearestFreeSpot(x, y, body.width, body.height, body.swim);
		x = freeSpot.x;
		y = freeSpot.y;
	}
	body.x = x;
	body.y = y;
	body.velocityX = 0;
	body.velocityY = 0;
	keepEnemyInside(world, enemy);
}

// ── Collisions ───────────────────────────────────────────────────────────────

/**
 * Un ennemi (dash compris) s'arrête contre un joueur vivant comme contre un mur, même si ce joueur est invincible.
 * Seul SON déplacement (parti de startX, startY) est limité : un joueur qui marche contre lui ne le pousse pas.
 * Un ennemi invisible (Gengar, Ange) n'est pas arrêté.
 */
function stopAtPlayers(world: World, enemy: Enemy, startX: number, startY: number): void {
	if (isVanished(enemy))
		return;
	const body = enemy.body;
	const offsetY = enemyStats(enemy.kind).hitboxOffsetY;
	const endX = body.x;
	const endY = body.y;
	for (const player of world.players.values()) {
		if (!player.alive)
			continue;
		// Un axe à la fois (X, puis Y), comme moveBody : l'ennemi glisse le long du joueur au lieu de se figer.
		const hitboxAfterMoveX = { ...enemyHitbox(enemy), y: startY + offsetY };
		if (rectsOverlap(hitboxAfterMoveX, player.body, EPSILON)) {
			const stopX = stopPosition(startX, body.x, player.body.x, (body.width + player.body.width) / 2);
			if (stopX !== body.x)
				body.velocityX = 0;
			body.x = stopX;
		}
		if (rectsOverlap(enemyHitbox(enemy), player.body, EPSILON)) {
			const stopY = stopPosition(startY + offsetY, body.y + offsetY, player.body.y, (body.height + player.body.height) / 2) - offsetY;
			if (stopY !== body.y)
				body.velocityY = 0;
			body.y = stopY;
		}
	}
	// Arrêté sur un seul axe, il peut tomber dans l'angle d'un mur : il revient alors à son point de départ, libre.
	const wasStopped = body.x !== endX || body.y !== endY;
	if (wasStopped && body.collides && world.grid.isRectBlocked(body.x, body.y, body.width, body.height, body.swim)) {
		body.x = startX;
		body.y = startY;
	}
}

/**
 * Sur un axe : où s'arrête l'ennemi qui va de `start` à `end` face à un joueur centré en `playerCenter` ?
 * `contactDistance` : écart entre les deux centres quand les hitbox se touchent. S'il s'éloigne, il va jusqu'à `end`.
 * S'il chevauchait déjà le joueur, il ne s'enfonce pas plus.
 */
function stopPosition(start: number, end: number, playerCenter: number, contactDistance: number): number {
	const startDistance = Math.abs(start - playerCenter);
	if (Math.abs(end - playerCenter) >= startDistance)
		return end;
	const side = start < playerCenter ? -1 : 1;
	return playerCenter + side * Math.min(startDistance, contactDistance);
}

/** Un ennemi reste dans la carte et ne traverse pas les caisses (obstacles pleins pour tout ennemi qui marche). */
function keepEnemyInside(world: World, enemy: Enemy): void {
	const body = enemy.body;
	body.x = Math.min(Math.max(body.x, body.width / 2), world.grid.worldWidth - body.width / 2);
	body.y = Math.min(Math.max(body.y, body.height / 2), world.grid.worldHeight - body.height / 2);
	if (!body.collides)
		return;
	// Si un ennemi fonce contre une box il est repoussé
	for (const box of world.boxes.values()) {
		const push = pushOutOf(enemyHitbox(enemy), box);
		if (!push)
			continue;
		const x = body.x + push.pushX;
		const y = body.y + push.pushY;
		if (!world.grid.isRectBlocked(x, y, body.width, body.height, body.swim)) {
			body.x = x;
			body.y = y;
		}
	}
}

/** Hitbox de l'ennemi telle que le joueur la voit (corps Phaser du client), décalée du centre du sprite : voir EnemyStats.hitboxOffsetY. */
export function enemyHitbox(enemy: Enemy): Rect {
	return {
		x: enemy.body.x,
		y: enemy.body.y + enemyStats(enemy.kind).hitboxOffsetY,
		width: enemy.body.width,
		height: enemy.body.height,
	};
}

// ── Mort ─────────────────────────────────────────────────────────────────────

/**
 * Mort d'un ennemi. `attacker` null = il s'est détruit lui-même (Electrode qui explose après son alerte) :
 * aucun point pour personne, mais le butin tombe quand même. Un Electrode explose TOUJOURS en mourant.
 */
export function killEnemy(world: World, enemy: Enemy, attacker: SimPlayer | null): void {
	world.enemies.delete(enemy.id);
	const fromX = attacker?.body.x ?? enemy.body.x; //origine du coup fatal
	const fromY = attacker?.body.y ?? enemy.body.y;

	let dropType = null as 'coin' | 'heart' | null;
	let dropPosition = { x: enemy.body.x, y: enemy.body.y };
	const dropId = `${enemy.id}-drop`;
	if (isBoss(enemy.kind)) {
		dropBossLoot(world, enemy);
	} else {
		const loot = dropEnemyLoot(world, enemy, dropId);
		dropType = loot.type;
		dropPosition = loot.position;
	}

	world.storeEvent({
		type: 'enemy_dead', enemyId: enemy.id, attackerId: attacker?.id ?? null, kind: enemy.kind,
		x: enemy.body.x, y: enemy.body.y, fromX, fromY, dropType, dropId, dropX: dropPosition.x, dropY: dropPosition.y,
	});
	if (enemy.kind === 'electrode')
		hurtPlayersInExplosion(world, enemy.body.x, enemy.body.y, ELECTRODE_EXPLOSION_RADIUS);
	world.level.onEnemyDead(enemy); // déclenche chest, door etc..
}

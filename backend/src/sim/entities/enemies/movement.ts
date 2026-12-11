// ─────────────────────────────────────────────────────────────────────────────
// sim/entities/enemies/movement.ts
// Rôle : les déplacements communs à tous les ennemis (poursuite, patrouille,
// errance, dash) et le choix de l'animation de marche. Ces fonctions ne font
// que régler la vitesse (body.velocityX / velocityY) : c'est World qui déplace.
// Convention : dx / dy désignent toujours un ÉCART (« delta ») sur l'axe X / Y.
// ─────────────────────────────────────────────────────────────────────────────
import type { Body } from '../../physics/body';
import type { EnemyKind } from '../../world/types';
import { PATROL_SPEED_RATIO, WANDER_SPEED_RATIO } from './constants';
import type { AiContext, Enemy, Target } from './types';

// ── Cible et arrêt ───────────────────────────────────────────────────────────

/** La cible la plus proche de `from` (la première rencontrée en cas d'égalité), ou undefined s'il n'y en a pas. */
export function findNearestTarget<T extends Target>(from: { x: number; y: number }, targets: Iterable<T>): T | undefined {
	let nearest: T | undefined;
	let nearestDistance = Infinity;
	for (const target of targets) {
		const distance = Math.hypot(target.x - from.x, target.y - from.y);
		if (distance < nearestDistance) {
			nearestDistance = distance;
			nearest = target;
		}
	}
	return nearest;
}

/** Arrête net l'ennemi. */
export function stopEnemy(enemy: Enemy): void {
	enemy.body.velocityX = 0;
	enemy.body.velocityY = 0;
}

/** Détermine l'animation: l'axe dominant du déplacement décide. */
function walkAnimation(kind: EnemyKind, dx: number, dy: number): string {
	return Math.abs(dx) >= Math.abs(dy)
		? `${kind}-${dx >= 0 ? 'right' : 'left'}`
		: `${kind}-${dy >= 0 ? 'down' : 'up'}`;
}

// ── Poursuite et dash ────────────────────────────────────────────────────────

/** Lance le corps en ligne droite vers la cible à `speed` px/s. Rend l'écart (dx, dy), qui choisit l'animation. */
function headToward(body: Body, target: Target, speed: number): { dx: number; dy: number } {
	const dx = target.x - body.x;
	const dy = target.y - body.y;
	const distance = Math.hypot(dx, dy) || 1;     // « || 1 » évite une division par zéro
	body.velocityX = (dx / distance) * speed;
	body.velocityY = (dy / distance) * speed;
	return { dx, dy };
}

/** Poursuite : marche droit sur la cible (moveBody le fait glisser le long des murs) et choisit l'animation. */
export function chase(enemy: Enemy, target: Target): void {
	const { dx, dy } = headToward(enemy.body, target, enemy.speed);
	if (enemy.kind === 'woodman') {
		enemy.flipX = dx < 0;
		enemy.anim = 'woodman-walk';
	} else {
		enemy.anim = walkAnimation(enemy.kind, dx, dy);
	}
}

/** Lance un dash : l'ennemi file vers la cible à `dashSpeed` pendant `durationMs`, sans plus changer de direction. */
export function startDash(enemy: Enemy, target: Target, now: number, durationMs: number, dashSpeed: number): void {
	enemy.state = 'dashing';
	enemy.dashEndsAt = now + durationMs;
	headToward(enemy.body, target, dashSpeed);
}

// ── Patrouille et errance ────────────────────────────────────────────────────

/** Patrouille de l'ennemi : errance ou va-et-vient, selon son point d'apparition. */
export function patrol(enemy: Enemy, context: AiContext): void {
	if (enemy.patrol!.axis === 'wander')
		wanderAroundSpawn(enemy, context);
	else
		patrolBackAndForth(enemy);
}

/** Patrouille en va-et-vient sur un axe : demi-tour en bout de course ou contre un mur. */
function patrolBackAndForth(enemy: Enemy): void {
	const patrol = enemy.patrol!; // peut ne pas être précisé ex: woodman, Bosses
	const patrolSpeed = enemy.speed * PATROL_SPEED_RATIO;

	// Simule la patrouille verticale ou horizontale, change l'anim si besoin
	if (patrol.axis === 'vertical') {
		enemy.body.velocityX = 0;
		enemy.body.velocityY = patrol.direction * patrolSpeed;
		if (patrol.direction === 1  && (enemy.body.y >= patrol.max || enemy.body.blocked.down))
			patrol.direction = -1;
		if (patrol.direction === -1 && (enemy.body.y <= patrol.min || enemy.body.blocked.up))
			patrol.direction = 1;
		enemy.anim = `${enemy.kind}-${patrol.direction === 1 ? 'down' : 'up'}`;
	} else {
		enemy.body.velocityY = 0;
		enemy.body.velocityX = patrol.direction * patrolSpeed;
		if (patrol.direction === 1  && (enemy.body.x >= patrol.max || enemy.body.blocked.right))
			patrol.direction = -1;
		if (patrol.direction === -1 && (enemy.body.x <= patrol.min || enemy.body.blocked.left))
			patrol.direction = 1;
		enemy.anim = `${enemy.kind}-${patrol.direction === 1 ? 'right' : 'left'}`;
	}
}

/**
 * Errance autour du point d'apparition (ennemi dont l'axe est 'wander', sauf l'Electrode) : nouveau cap
 * quand il sort du rayon (vers son point d'apparition) ou quand il est à l'arrêt (au hasard).
 */
function wanderAroundSpawn(enemy: Enemy, context: AiContext): void {
	const dx = enemy.body.x - enemy.spawn.x;
	const dy = enemy.body.y - enemy.spawn.y;
	const isOutsideRadius = Math.hypot(dx, dy) > enemy.patrol!.max;
	const isStopped = enemy.body.velocityX === 0 && enemy.body.velocityY === 0;
	if (isOutsideRadius || isStopped)
		setWanderHeading(enemy, isOutsideRadius ? Math.atan2(-dy, -dx) : Math.random() * Math.PI * 2);
}

/** Errance : part dans la direction `angle` (radians) à vitesse réduite. */
export function setWanderHeading(enemy: Enemy, angle: number): void {
	enemy.body.velocityX = Math.cos(angle) * enemy.speed * WANDER_SPEED_RATIO;
	enemy.body.velocityY = Math.sin(angle) * enemy.speed * WANDER_SPEED_RATIO;
	enemy.anim = walkAnimation(enemy.kind, enemy.body.velocityX, enemy.body.velocityY);
}

// ─────────────────────────────────────────────────────────────────────────────
// sim/entities/enemies/extraEnemies.ts
// Rôle : l'IA propre à certains ennemis normaux (pas les boss, voir bosses.ts).
//   - Machamp / Steelix : poursuite entrecoupée de dashs (et d'armure pour Steelix) ;
//   - Electrode : errance, puis alerte avant d'exploser ;
//   - Gengar : disparition, réapparition dans le dos du joueur, poursuite.
// Les autres ennemis n'ont que le comportement commun de ai.ts.
// ─────────────────────────────────────────────────────────────────────────────
import {
	ELECTRODE_ALERT_MS, ELECTRODE_WANDER_MIN_MS, ELECTRODE_WANDER_VARIANCE_MS,
	MACHAMP_DASH_INTERVAL, MACHAMP_DASH_MS, MACHAMP_DASH_SPEED,
	STEELIX_ARMOR_INTERVAL, STEELIX_ARMOR_MS, STEELIX_DASH_INTERVAL, STEELIX_DASH_MS, STEELIX_DASH_SPEED, STEELIX_DASH_VARIANCE,
} from './constants';
import { chase, patrol, setWanderHeading, startDash, stopEnemy } from './movement';
import { startVanish } from './phases';
import type { AiContext, Enemy, Target } from './types';

// ── Machamp / Steelix ────────────────────────────────────────────────────────

/** Machamp en poursuite : marche sur le joueur et fonce dessus toutes les MACHAMP_DASH_INTERVAL ms. */
export function chaseAsMachamp(enemy: Enemy, context: AiContext, target: Target): void {
	enemy.dashTimer -= context.deltaMs;
	// si c'est le moment de dasher, il dash
	if (enemy.dashTimer <= 0) {
		enemy.dashTimer = MACHAMP_DASH_INTERVAL;
		startDash(enemy, target, context.now, MACHAMP_DASH_MS, MACHAMP_DASH_SPEED);
		return;
	}
	chase(enemy, target);
}

/** Steelix en poursuite : deux minuteries indépendantes, une pour l'armure et une pour le dash. */
export function chaseAsSteelix(enemy: Enemy, context: AiContext, target: Target): void {
	enemy.dashTimer -= context.deltaMs;
	enemy.armorTimer -= context.deltaMs;
	if (enemy.armorTimer <= 0) {
		enemy.armorTimer = STEELIX_ARMOR_INTERVAL;
		if (context.now >= enemy.armoredUntil) {
			enemy.armoredUntil = context.now + STEELIX_ARMOR_MS;
			context.emit({ type: 'object_state', id: `${enemy.id}-armor`, value: true });
		}
	}
	if (enemy.dashTimer <= 0) {
		enemy.dashTimer = STEELIX_DASH_INTERVAL + (Math.random() - 0.5) * STEELIX_DASH_VARIANCE;
		startDash(enemy, target, context.now, STEELIX_DASH_MS, STEELIX_DASH_SPEED);
		return;
	}
	chase(enemy, target);
}

/** Fin de l'armure de Steelix : annoncée aux clients, qui retirent le halo doré. */
export function endSteelixArmorIfOver(enemy: Enemy, context: AiContext): void {
	if (enemy.armoredUntil === 0 || context.now < enemy.armoredUntil)
		return;
	enemy.armoredUntil = 0;
	context.emit({ type: 'object_state', id: `${enemy.id}-armor`, value: false });
}

// ── Electrode ────────────────────────────────────────────────────────────────

/** Electrode : s'arrête et passe en alerte dès qu'un joueur est proche, sinon erre autour de son point d'apparition. */
export function updateElectrode(enemy: Enemy, context: AiContext, targetIsClose: boolean): void {
	if (targetIsClose) {
		enemy.state = 'alert';
		stopEnemy(enemy);
		enemy.alertUntil = context.now + ELECTRODE_ALERT_MS;
		context.emit({ type: 'enemy_alert', enemyId: enemy.id });
		return;
	}
	// Nouveau cap au hasard à intervalle aléatoire, et rappel vers le point d'apparition hors du rayon.
	if (enemy.nextMoveAt === 0)
		enemy.nextMoveAt = context.now + ELECTRODE_WANDER_MIN_MS + Math.random() * ELECTRODE_WANDER_VARIANCE_MS;
	if (context.now >= enemy.nextMoveAt) {
		enemy.nextMoveAt = context.now + ELECTRODE_WANDER_MIN_MS + Math.random() * ELECTRODE_WANDER_VARIANCE_MS;
		setWanderHeading(enemy, Math.random() * Math.PI * 2);
	}
	const dx = enemy.body.x - enemy.spawn.x;
	const dy = enemy.body.y - enemy.spawn.y;
	if (Math.hypot(dx, dy) > enemy.patrol!.max)
		setWanderHeading(enemy, Math.atan2(-dy, -dx));
}

// ── Gengar ───────────────────────────────────────────────────────────────────

/** Poursuit la cible s'il y en a une, sinon s'arrête. */
function chaseOrStop(enemy: Enemy, target: Target | undefined): void {
	if (target)
		chase(enemy, target);
	else
		stopEnemy(enemy);
}

/** Gengar : patrouille, disparaît dès qu'un joueur entre dans sa distance de réveil, réapparaît dans son dos et poursuit. */
export function updateGengar(enemy: Enemy, context: AiContext, target: Target | undefined, targetIsClose: boolean): void {
	// Juste après sa réapparition : il poursuit sans pouvoir re-disparaître, tant que le délai de grâce court.
	if (enemy.state === 'chase' && enemy.chaseGraceMs > 0) {
		enemy.chaseGraceMs -= context.deltaMs;
		chaseOrStop(enemy, target);
		return;
	}
	if (targetIsClose) {
		startVanish(enemy, context);
		return;
	}
	if (enemy.state === 'chase') {
		chaseOrStop(enemy, target);
		return;
	}
	patrol(enemy, context);
}

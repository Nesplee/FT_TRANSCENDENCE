// ─────────────────────────────────────────────────────────────────────────────
// sim/entities/enemies/bosses.ts
// Rôle : l'IA des deux boss du mode histoire.
//   - Dragon : poursuite, dashs (invulnérable) et salves de flammes ;
//   - Ange : poursuite, et une attaque tirée au sort (dash, téléport, tornades).
// Un boss reste immobile tant qu'aucun joueur ne l'a réveillé.
// ─────────────────────────────────────────────────────────────────────────────
import {
	ANGEL_ATTACK_INTERVAL, ANGEL_ATTACK_VARIANCE, BOSS_DASH_MS, BOSS_DASH_SPEED,
	DRAGON_DASH_INTERVAL, DRAGON_DASH_VARIANCE, DRAGON_FIRE_INTERVAL, DRAGON_FIRE_OFFSET, DRAGON_FIRE_PATCHES,
	ENEMY_DEFINITIONS, TORNADO_COUNT, TORNADO_GAP_MS,
} from './constants';
import { chase, findNearestTarget, startDash, stopEnemy } from './movement';
import { setAnnouncedFlag, startVanish } from './phases';
import type { AiContext, Enemy, Target } from './types';

// ── Réveil ───────────────────────────────────────────────────────────────────

/** Réveille le boss dès qu'un joueur entre dans sa distance de réveil (pour de bon). Rend true s'il est réveillé. */
function wakeBossIfTargetClose(enemy: Enemy, target: Target): boolean {
	if (enemy.awake)
		return true;
	if (Math.hypot(target.x - enemy.body.x, target.y - enemy.body.y) < ENEMY_DEFINITIONS[enemy.kind].wakeDistance) {
		enemy.awake = true;
		return true;
	}
	return false;
}

// ── Dragon ───────────────────────────────────────────────────────────────────

/** Salve de DRAGON_FIRE_PATCHES flammes vers la cible, de plus en plus loin du Dragon, avec un léger écart d'angle. */
function breatheFire(enemy: Enemy, context: AiContext, target: Target): void {
	const angleToTarget = Math.atan2(target.y - enemy.body.y, target.x - enemy.body.x);
	const patches: { x: number; y: number; angleDeg: number }[] = [];

	// Crée chaque flamme à une position
	for (let patchIndex = 0; patchIndex < DRAGON_FIRE_PATCHES; patchIndex++) {
		const spread = (Math.random() - 0.5) * 0.5;
		const distance = DRAGON_FIRE_OFFSET * (patchIndex + 1) + Math.random() * 10;
		const x = enemy.body.x + Math.cos(angleToTarget + spread) * distance;
		const y = enemy.body.y + Math.sin(angleToTarget + spread) * distance;
		patches.push({ x, y, angleDeg: (angleToTarget * 180) / Math.PI + 180 });
		context.addSpecialAttack('fire', enemy, x, y);
	}
	context.emit({ type: 'boss_fire', enemyId: enemy.id, patches });
}

/** Dragon réveillé : poursuit, fonce à intervalle aléatoire (DRAGON_DASH_*) et crache ses flammes (DRAGON_FIRE_INTERVAL). */
export function updateDragon(enemy: Enemy, context: AiContext): void {
	const target = findNearestTarget(enemy.body, context.targets);
	if (!target)
		return;
	if (!wakeBossIfTargetClose(enemy, target))
		return;

	enemy.dashTimer -= context.deltaMs;
	enemy.fireTimer -= context.deltaMs;
	if (enemy.dashTimer <= 0) {
		enemy.dashTimer = DRAGON_DASH_INTERVAL + (Math.random() - 0.5) * DRAGON_DASH_VARIANCE;
		startDash(enemy, target, context.now, BOSS_DASH_MS, BOSS_DASH_SPEED);
		return;
	}
	if (enemy.fireTimer <= 0) {
		enemy.fireTimer = DRAGON_FIRE_INTERVAL;
		breatheFire(enemy, context, target);
	}
	chase(enemy, target);
}

// ── Ange ─────────────────────────────────────────────────────────────────────

/** Lance la série de tornades : l'Ange s'immobilise, invincible, le temps de les poser (voir phases.ts). */
function startTornadoes(enemy: Enemy, context: AiContext): void {
	enemy.state = 'tornado';
	setAnnouncedFlag(enemy, context, 'flashEffectOn', true);
	stopEnemy(enemy);
	enemy.tornadoesLeft = TORNADO_COUNT;
	enemy.nextTornadoAt = context.now;
	enemy.tornadoEndsAt = context.now + TORNADO_COUNT * TORNADO_GAP_MS;
}

/** Ange réveillé : poursuit, et à intervalle aléatoire (ANGEL_ATTACK_*) tire une attaque parmi enemy.attacks. */
export function updateAngel(enemy: Enemy, context: AiContext): void {
	if (enemy.state !== 'chase')
		return;
	const target = findNearestTarget(enemy.body, context.targets);
	if (!target)
		return;
	if (!wakeBossIfTargetClose(enemy, target))
		return;

	enemy.attackTimer -= context.deltaMs;
	if (enemy.attackTimer <= 0) {
		enemy.attackTimer = ANGEL_ATTACK_INTERVAL + (Math.random() - 0.5) * ANGEL_ATTACK_VARIANCE;
		const attack = enemy.attacks[Math.floor(Math.random() * enemy.attacks.length)];
		if (attack === 'dash') {
			startDash(enemy, target, context.now, BOSS_DASH_MS, BOSS_DASH_SPEED);
		} else if (attack === 'tornado') {
			startTornadoes(enemy, context);
		} else {
			startVanish(enemy, context);
		}
		return;
	}
	chase(enemy, target);
}

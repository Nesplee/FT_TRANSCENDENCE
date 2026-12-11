// ─────────────────────────────────────────────────────────────────────────────
// sim/entities/enemies/enemy.ts
// Rôle : créer un ennemi du mode histoire et répondre aux questions sur lui
// (caractéristiques, boss ou non, invulnérable ou non), côté serveur.
// Port de frontend/src/game/entities/. L'IA est dans ai.ts, les réglages dans
// constants.ts et les types dans types.ts.
// ─────────────────────────────────────────────────────────────────────────────
import { newBody } from '../../physics/body';
import type { EnemyKind } from '../../world/types';
import { ANGEL_FIRST_ATTACK_MS, BOSS_INVULNERABLE_MS, DRAGON_FIRST_DASH_MS, DRAGON_FIRST_FIRE_MS, ENEMY_DEFINITIONS } from './constants';
import type { Enemy, EnemyStats, SpawnSpec } from './types';

// ── Caractéristiques ─────────────────────────────────────────────────────────

/** Les caractéristiques fixes d'une espèce (height, width, category etc.., aucun calcul). */
export function enemyStats(kind: EnemyKind): EnemyStats {
	return ENEMY_DEFINITIONS[kind];
}

/** Le Dragon et l'Ange sont les deux boss. */
export const isBoss = (kind: EnemyKind): boolean => kind === 'dragon' || kind === 'angel';

/** Gengar / Ange disparu, caché ou en fondu de retour : invisible, il ne blesse pas au contact. */
export function isVanished(enemy: Enemy): boolean {
	return enemy.state === 'vanishing' || enemy.state === 'hidden' || enemy.state === 'appearing';
}

// ── Création ─────────────────────────────────────────────────────────────────

/** Crée un ennemi à son point d'apparition : endormi (woodman), en patrouille, ou en attente de réveil (boss). */
export function newEnemy(
	id: string, index: number, kind: EnemyKind, x: number, y: number, hp: number, speed: number, spawnSpec: SpawnSpec,
): Enemy {
	const stats = enemyStats(kind);
	const startsAsleep = kind === 'woodman';
	const enemy: Enemy = {
		id,
		index,
		kind,
		body: newBody(x, y, stats.width, stats.height),
		hp,
		maxHp: hp,
		speed,
		stunnedUntil: 0,
		anim: startsAsleep ? 'woodman-sleep' : `${kind}-down`,
		flipX: false,
		state: startsAsleep ? 'sleeping' : 'patrol',
		spawn: { x, y },
		dashTimer: 0,
		dashEndsAt: 0,
		armorTimer: 0,
		armoredUntil: 0,
		nextMoveAt: 0,
		alertUntil: 0,
		phaseEndsAt: 0,
		strikePoint: { x, y },
		chaseGraceMs: 0,
		vanishEffectOn: false,
		flashEffectOn: false,
		awake: false,
		lastHitAt: -Infinity,
		attackTimer: 0,
		fireTimer: 0,
		attacks: kind === 'angel' ? spawnSpec.attacks ?? ['dash', 'teleport'] : [],
		tornadoesLeft: 0,
		nextTornadoAt: 0,
		tornadoEndsAt: 0,
		bossDrop: spawnSpec.bossDrop,
	};

	// Un boss ne patrouille pas : il attend en poursuite d'être réveillé (voir bosses.ts).
	if (isBoss(kind)) {
		enemy.state = 'chase';
		enemy.dashTimer = DRAGON_FIRST_DASH_MS;
		enemy.fireTimer = DRAGON_FIRST_FIRE_MS;
		enemy.attackTimer = ANGEL_FIRST_ATTACK_MS;
		return enemy;
	}

	// Le type de patrouille horizontal, vertical ou wander
	if (!startsAsleep) {
		const { axis, range } = spawnSpec;
		if (axis === 'wander') {
			enemy.patrol = { axis, min: 0, max: range, direction: 1 };
		} else {
			const origin = axis === 'vertical' ? y : x;
			enemy.patrol = { axis, min: origin - range, max: origin + range, direction: 1 };
		}
	}
	return enemy;
}

// ── Coups reçus ──────────────────────────────────────────────────────────────

/** Recul + étourdissement, depuis le point d'où vient le coup. */
export function knockBack(enemy: Enemy, fromX: number, fromY: number, now: number): void {
	const dx = enemy.body.x - fromX;
	const dy = enemy.body.y - fromY;
	const distance = Math.hypot(dx, dy);
	const stats = enemyStats(enemy.kind);
	// (dx, dy) / distance : direction opposée au coup, de longueur 1.
	enemy.body.velocityX = distance > 0 ? (dx / distance) * stats.knockback : 0;
	enemy.body.velocityY = distance > 0 ? (dy / distance) * stats.knockback : 0;
	enemy.stunnedUntil = now + stats.stunMs;
}

/** Insensible aux coups à l'instant `now` (dash, armure, disparition, ou boss juste frappé). */
export function isInvulnerable(enemy: Enemy, now: number): boolean {
	switch (enemy.kind) {
		case 'machamp': return enemy.state === 'dashing';
		case 'steelix': return now < enemy.armoredUntil;
		// Gengar : vulnérable seulement en patrouille ou en poursuite (pas pendant sa disparition).
		case 'gengar':  return enemy.state !== 'patrol' && enemy.state !== 'chase';
		case 'dragon':  return enemy.state === 'dashing' || now - enemy.lastHitAt < BOSS_INVULNERABLE_MS.dragon;
		case 'angel':   return enemy.state !== 'chase' || now - enemy.lastHitAt < BOSS_INVULNERABLE_MS.angel;
		default:        return false;
	}
}

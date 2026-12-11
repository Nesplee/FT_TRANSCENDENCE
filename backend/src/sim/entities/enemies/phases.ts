// ─────────────────────────────────────────────────────────────────────────────
// sim/entities/enemies/phases.ts
// Rôle : les phases chronométrées de Gengar et de l'Ange, et les drapeaux
// d'état annoncés aux clients.
//   - disparition : vanishing → hidden → appearing → chase (+ frappe de zone) ;
//   - tornades (Ange) : tornado → chase.
// ─────────────────────────────────────────────────────────────────────────────
import {
	ANGEL_STRIKE_RADIUS, ANNOUNCED_FLAGS, APPEAR_MARGIN_MS, FADE_MS, GENGAR_CHASE_GRACE_MS, GENGAR_STRIKE_RADIUS,
	HIDDEN_PAUSE_MS, TELEPORT_OFFSET, TORNADO_GAP_MS, TORNADO_RADIUS,
} from './constants';
import { stopEnemy } from './movement';
import type { AiContext, Enemy } from './types';

// ── Drapeaux annoncés ────────────────────────────────────────────────────────

/**
 * Change un drapeau suivi par les clients et le leur diffuse, seulement si sa valeur change (pas d'annonce en double) :
 *   flashEffectOn (Ange invincible, teinté en bleu), vanishEffectOn (fondu de disparition).
 */
export function setAnnouncedFlag(enemy: Enemy, context: AiContext, flag: keyof typeof ANNOUNCED_FLAGS, value: boolean): void {
	if (enemy[flag] === value)
		return;
	enemy[flag] = value;
	context.emit({ type: 'object_state', id: `${enemy.id}-${ANNOUNCED_FLAGS[flag]}`, value });
}

// ── Disparition et réapparition ──────────────────────────────────────────────

/** Disparaît sur place en fondu, invulnérable ; le client joue le fondu de sortie (`<id>-vanish`). */
export function startVanish(enemy: Enemy, context: AiContext): void {
	enemy.state = 'vanishing';
	enemy.phaseEndsAt = context.now + FADE_MS;
	stopEnemy(enemy);
	setAnnouncedFlag(enemy, context, 'vanishEffectOn', true);
}

/** Réapparaît à TELEPORT_OFFSET px dans le dos du joueur le plus proche ; la frappe sera centrée sur ce point. */
function teleportBehindTarget(enemy: Enemy, context: AiContext): void {
	enemy.strikePoint = { x: enemy.body.x, y: enemy.body.y };
	const ambushTarget = context.findAmbushTarget(enemy.body);
	if (!ambushTarget)
		return;
	// (dx, dy) : à l'opposé du regard du joueur, ou dans l'axe ennemi → joueur s'il ne regarde nulle part.
	let dx = ambushTarget.x - enemy.body.x;
	let dy = ambushTarget.y - enemy.body.y;
	if (ambushTarget.facingX || ambushTarget.facingY) {
		dx = -ambushTarget.facingX;
		dy = -ambushTarget.facingY;
	}
	const length = Math.hypot(dx, dy) || 1;
	enemy.strikePoint = {
		x: ambushTarget.x + (dx / length) * TELEPORT_OFFSET,
		y: ambushTarget.y + (dy / length) * TELEPORT_OFFSET,
	};
	context.placeEnemy(enemy, enemy.strikePoint.x, enemy.strikePoint.y);
}

/** Avance la phase en cours : vanishing → hidden → appearing → chase (+ frappe), ou les tornades de l'Ange. */
export function advanceTimedPhase(enemy: Enemy, context: AiContext): void {
	const { now } = context;

	if (enemy.state === 'vanishing') {
		if (now >= enemy.phaseEndsAt) {
			enemy.state = 'hidden';
			enemy.phaseEndsAt = now + HIDDEN_PAUSE_MS;
		}
		return;
	}

	if (enemy.state === 'hidden') {
		if (now < enemy.phaseEndsAt)
			return;
		teleportBehindTarget(enemy, context);
		enemy.state = 'appearing';
		enemy.phaseEndsAt = now + FADE_MS + APPEAR_MARGIN_MS;
		// Annoncé au DÉBUT du fondu d'entrée : le client le fait apparaître pendant qu'il est encore inoffensif.
		setAnnouncedFlag(enemy, context, 'vanishEffectOn', false);
		return;
	}

	if (enemy.state === 'appearing') {
		if (now < enemy.phaseEndsAt)
			return;
		enemy.state = 'chase';
		context.strikeArea(enemy.strikePoint.x, enemy.strikePoint.y, enemy.kind === 'angel' ? ANGEL_STRIKE_RADIUS : GENGAR_STRIKE_RADIUS);
		if (enemy.kind === 'gengar')
			enemy.chaseGraceMs = GENGAR_CHASE_GRACE_MS;
		return;
	}

	advanceTornadoes(enemy, context);
}

// ── Tornades (Ange) ──────────────────────────────────────────────────────────

/** Une tornade tous les TORNADO_GAP_MS à une position aléatoire autour de l'Ange, puis retour à la poursuite. */
function advanceTornadoes(enemy: Enemy, context: AiContext): void {
	const { now } = context;
	while (enemy.tornadoesLeft > 0 && now >= enemy.nextTornadoAt) {
		const angle = Math.random() * Math.PI * 2;
		const distance = Math.random() * TORNADO_RADIUS;
		context.addSpecialAttack('tornado', enemy, enemy.body.x + Math.cos(angle) * distance, enemy.body.y + Math.sin(angle) * distance);
		enemy.tornadoesLeft--;
		enemy.nextTornadoAt += TORNADO_GAP_MS;
	}
	if (enemy.tornadoesLeft === 0 && now >= enemy.tornadoEndsAt) {
		enemy.state = 'chase';
		setAnnouncedFlag(enemy, context, 'flashEffectOn', false);
	}
}

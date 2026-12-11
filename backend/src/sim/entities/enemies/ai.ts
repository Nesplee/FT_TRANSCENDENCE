// ─────────────────────────────────────────────────────────────────────────────
// sim/entities/enemies/ai.ts
// Rôle : le point d'entrée de l'IA des ennemis (updateEnemyAi), appelé par World
// une fois par pas et par ennemi. Il gère le comportement commun (sommeil,
// patrouille, poursuite) et délègue le reste à extraEnemies.ts, bosses.ts et phases.ts.
// L'IA choisit seulement la vitesse de l'ennemi : c'est World qui le déplace.
// ─────────────────────────────────────────────────────────────────────────────
import { updateAngel, updateDragon } from './bosses';
import { ENEMY_DEFINITIONS, MACHAMP_DASH_INTERVAL, STEELIX_ARMOR_FIRST, STEELIX_DASH_INTERVAL } from './constants';
import { isVanished } from './enemy';
import { chase, findNearestTarget, patrol, stopEnemy } from './movement';
import { advanceTimedPhase } from './phases';
import { chaseAsMachamp, chaseAsSteelix, endSteelixArmorIfOver, updateElectrode, updateGengar } from './extraEnemies';
import type { AiContext, Enemy } from './types';

/**
 * Fait réfléchir un ennemi pendant un pas (port des update() du client).
 * L'ordre des tests compte : états chronométrés (dash, disparition) d'abord, puis l'étourdissement, puis le reste.
 */
export function updateEnemyAi(enemy: Enemy, context: AiContext): void {
	const { now } = context;

	// 1) Fin de l'armure de Steelix : AVANT tout return, elle doit finir même s'il est étourdi ou en dash.
	if (enemy.kind === 'steelix')
		endSteelixArmorIfOver(enemy, context);

	// Un dash a sa propre durée : il se termine même si un coup a étourdi l'ennemi entre-temps.
	if (enemy.state === 'dashing') {
		if (enemy.dashEndsAt <= now) {
			enemy.state = 'chase';
			stopEnemy(enemy);
		}
		return;
	}

	// Téléportation (Gengar, Ange) et tornades (Ange) : pilotées par le temps, pas par l'étourdissement.
	if (isVanished(enemy) || enemy.state === 'tornado') {
		advanceTimedPhase(enemy, context);
		return;
	}

	// s'il est stun on ne fait rien
	if (now < enemy.stunnedUntil)
		return;

	// Electrode alerté : immobile jusqu'à l'explosion (gérée par World).
	if (enemy.state === 'alert')
		return;

	// 2) Gestion des Bosses
	if (enemy.kind === 'dragon') {
		updateDragon(enemy, context);
		return;
	}
	if (enemy.kind === 'angel') {
		updateAngel(enemy, context);
		return;
	}

	// 3) Gestion des enemies normaux
	// S'il y a une cible, était-elle assez proche?
	const target = findNearestTarget(enemy.body, context.targets);
	const distanceToTarget = target ? Math.hypot(target.x - enemy.body.x, target.y - enemy.body.y) : Infinity;
	const targetIsClose = target !== undefined && distanceToTarget < ENEMY_DEFINITIONS[enemy.kind].wakeDistance;

	if (enemy.kind === 'electrode') {
		updateElectrode(enemy, context, targetIsClose);
		return;
	}

	if (enemy.kind === 'gengar') {
		updateGengar(enemy, context, target, targetIsClose);
		return;
	}

	if (enemy.state === 'sleeping') {
		stopEnemy(enemy);
		enemy.anim = 'woodman-sleep';
		if (targetIsClose)
			enemy.state = 'chase';
		return;
	}

	if (enemy.state === 'patrol') {
		updatePatrol(enemy, context, targetIsClose);
		return;
	}

	// Poursuite.
	if (!target) {
		stopEnemy(enemy);
		return;
	}

	if (enemy.kind === 'machamp')
		chaseAsMachamp(enemy, context, target);
	else if (enemy.kind === 'steelix')
		chaseAsSteelix(enemy, context, target);
	else
		chase(enemy, target);
}

/** Patrouille (ou errance) ; passe en poursuite dès qu'un joueur est proche, en armant les minuteries de Machamp / Steelix. */
function updatePatrol(enemy: Enemy, context: AiContext, targetIsClose: boolean): void {
	if (targetIsClose) {
		enemy.state = 'chase';
		if (enemy.kind === 'machamp')
			enemy.dashTimer = MACHAMP_DASH_INTERVAL;
		if (enemy.kind === 'steelix') {
			enemy.dashTimer = STEELIX_DASH_INTERVAL;
			enemy.armorTimer = STEELIX_ARMOR_FIRST;
		}
		return;
	}
	patrol(enemy, context);
}

// ─────────────────────────────────────────────────────────────────────────────
// sim/entities/npcs/npc.ts
// Rôle : les PNJ qui errent (villageois, princesse du donjon 5).
// Leur IA alterne marche et arrêt dans un rayon autour de leur point d'apparition.
// ─────────────────────────────────────────────────────────────────────────────
import { newBody, moveBody, type Body } from '../../physics/body';
import type { CollisionGrid } from '../../physics/grid';
import { CHAR_SCALE } from '../../world/constants';

type NpcFacing = 'front' | 'back' | 'left' | 'right';

// Cadences relevées dans les deux entités client : durée initiale, durée d'une marche et d'un arrêt (ms).
// Chaque couple vaut [base, span] : durée = base + Math.random() × span.
interface NpcTiming {
	first: [number, number];
	walk:  [number, number];
	rest:  [number, number];
}
const VILLAGER_TIMING: NpcTiming = { first: [1000, 2000], walk: [1000, 2000], rest: [800, 1500] };
const PRINCESS_TIMING: NpcTiming = { first: [1500, 2000], walk: [1500, 2000], rest: [1000, 2000] };

export interface SimNpc {
	id:      string;
	kind:    'villager' | 'princess';
	body:    Body;
	spawn:   { x: number; y: number };
	radius:  number;                // rayon d'errance, px monde
	speed:   number;                // px/s
	wander:  boolean;               // false : reste sur place
	walking: boolean;
	facing:  NpcFacing;
	timerMs: number;                // temps restant avant de passer de la marche à l'arrêt (ou l'inverse)
	timing:  NpcTiming;
	// Cinématique en cours : le PNJ ne bouge plus (le client rejoue la suite en local).
	frozen:  boolean;
}

// Corps physiques (px source × échelle). ↔ client NPC.ts (body.setSize(10, 18) × CHAR_SCALE)
// et PRINCESS_CONFIGS.bubblegum de Princess.ts (bodySize 36×90 × scale 0.57), utilisé pour les deux princesses.
const VILLAGER_BODY = { width: 10 * CHAR_SCALE, height: 18 * CHAR_SCALE };
const PRINCESS_BODY = { width: 36 * 0.57, height: 90 * 0.57 };

/** Options de création d'un PNJ (lues sur la carte). */
export interface NpcOptions {
	wander: boolean;
	radius: number;
	speed: number;
	facing?: NpcFacing;
	collides: boolean;
}

/** Crée un PNJ (villageois ou princesse). */
export function newNpc(id: string, kind: SimNpc['kind'], x: number, y: number, options: NpcOptions): SimNpc {
	const bodySize = kind === 'princess' ? PRINCESS_BODY : VILLAGER_BODY;
	const timing   = kind === 'princess' ? PRINCESS_TIMING : VILLAGER_TIMING;
	return {
		id,
		kind,
		body: newBody(x, y, bodySize.width, bodySize.height, options.collides),
		spawn: { x, y },
		radius: options.radius,
		speed: options.speed,
		wander: options.wander,
		walking: false,
		facing: options.facing ?? 'front',
		frozen: false,
		timing,
		timerMs: timing.first[0] + Math.random() * timing.first[1],
	};
}

/** Un pas de simulation du PNJ : change d'activité quand son minuteur expire, reste dans sa zone. */
export function stepNpc(npc: SimNpc, grid: CollisionGrid, deltaMs: number): void {
	if (!npc.wander || npc.frozen) {
		stopNpc(npc);
		return;
	}

	// Le minuteur est écoulé : le PNJ change d'activité (marche → arrêt, ou arrêt → marche).
	npc.timerMs -= deltaMs;
	if (npc.timerMs <= 0) {
		if (npc.walking) {
			stopNpc(npc);
			npc.timerMs = npc.timing.rest[0] + Math.random() * npc.timing.rest[1];
		} else {
			headTowards(npc, Math.random() * Math.PI * 2);
			npc.walking = true;
			npc.timerMs = npc.timing.walk[0] + Math.random() * npc.timing.walk[1];
		}
	}

	// Garde le PNJ dans sa zone : il fait demi-tour vers son point d'apparition.
	const distanceFromSpawn = Math.hypot(npc.body.x - npc.spawn.x, npc.body.y - npc.spawn.y);
	if (npc.walking && distanceFromSpawn > npc.radius) {
		headTowards(npc, Math.atan2(npc.spawn.y - npc.body.y, npc.spawn.x - npc.body.x));
	}

	moveBody(npc.body, grid, deltaMs / 1000);
}

// ── Outils de l'IA ──────────────────────────────────────────────────────────

/** Direction affichée d'après la vitesse : l'axe dominant décide. */
function facingFromVelocity(velocityX: number, velocityY: number): NpcFacing {
	if (Math.abs(velocityX) >= Math.abs(velocityY))
		return velocityX > 0 ? 'right' : 'left';
	return velocityY > 0 ? 'front' : 'back';
}

/** Fait partir le PNJ dans la direction `angle` (radians) et l'oriente de ce côté. */
function headTowards(npc: SimNpc, angle: number): void {
	npc.body.velocityX = Math.cos(angle) * npc.speed;
	npc.body.velocityY = Math.sin(angle) * npc.speed;
	npc.facing = facingFromVelocity(npc.body.velocityX, npc.body.velocityY);
}

/** Arrête le PNJ (passe de la marche à l'arrêt). */
function stopNpc(npc: SimNpc): void {
	npc.body.velocityX = 0;
	npc.body.velocityY = 0;
	npc.walking = false;
}

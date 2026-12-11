// ─────────────────────────────────────────────────────────────────────────────
// sim/entities/players/player.ts
// Rôle : l'état d'un joueur dans la simulation serveur (corps, PV, attaque en
// cours, budget de déplacement). Le joueur se déplace chez le client ; le
// serveur ne fait que VALIDER ses positions (voir World.commandMove).
// ─────────────────────────────────────────────────────────────────────────────
import { newBody, type Body } from '../../physics/body';
import { MOVE_MAX_PX } from '../../world/constants';

// Corps du héros : 10×19 (source) × 1,8 (échelle).
const PLAYER_WIDTH  = 18;
const PLAYER_HEIGHT = 34.2;

/** PV max d'un joueur, en demi-cœurs (3 cœurs) : aussi ses PV à l'arrivée et après une réapparition. ↔ client PLAYER_MAX_HP (PlayerState.ts). */
export const PLAYER_MAX_HP = 6;

export interface SimPlayer {
	id:       number;                // userId
	body:     Body;
	dir:      string;                // direction regardée : 'left' | 'right' | 'up' | 'down'
	anim:     string;
	hp:       number;                // en demi-cœurs
	maxHp:    number;
	alive:    boolean;
	invincibleUntil: number;         // ms simulées
	// Budget de déplacement (px) : se remplit de MOVE_REFILL_PX_S par seconde, se vide à chaque position acceptée.
	moveBudget: number;
	// Attaque en cours : instant de fin, direction du coup, ennemis déjà touchés par CE coup.
	attackUntil: number;
	attackDirX:  number;
	attackDirY:  number;
	dontHitTwice: Set<string>;
	// Vrai tant que le joueur n'a pas envoyé sa PREMIÈRE position : le serveur ne sait pas où le client
	// le fait apparaître (porte, F5...), il l'accepte alors telle quelle (hors murs).
	trustNextMove: boolean;
	// Faux tant que le client n'a pas confirmé avoir construit CETTE scène ('scene_arrived') :
	// avant, les positions reçues viennent encore de l'ancienne salle et sont ignorées.
	arrived: boolean;
	// Donjon 7 : id du Lapras qu'il chevauche (il nage alors : voir Body.swim), sinon null.
	mount: string | null;
	/** Mort en selle : il réapparaîtra au PlayerSpawn (terre) et non sur un coéquipier, peut-être dans l'eau. */
	respawnOnLand: boolean;
}

export function newPlayer(id: number, x: number, y: number, hp: number, maxHp: number): SimPlayer {
	return {
		id,
		body: newBody(x, y, PLAYER_WIDTH, PLAYER_HEIGHT),
		dir: 'down',
		anim: 'idle',
		hp,
		maxHp,
		alive: hp > 0,
		invincibleUntil: 0,
		moveBudget: MOVE_MAX_PX,
		attackUntil: 0,
		attackDirX: 0,
		attackDirY: 1,
		dontHitTwice: new Set(),
		trustNextMove: false,
		arrived: false,
		mount: null,
		respawnOnLand: false,
	};
}

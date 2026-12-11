// ─────────────────────────────────────────────────────────────────────────────
// sim/world/boxes/boxMovement.ts
// Rôle : les caisses poussables (histoire). Leur position vient des clients
// (relais validé) ; le serveur borne leur vitesse par un budget de déplacement
// et s'en sert pour les interrupteurs.
// ─────────────────────────────────────────────────────────────────────────────
import type { World } from '../World';
import type { Rect } from '../../physics/shapes';
import { BOX_MAX_PX, BOX_PUSH_REACH, BOX_REFILL_PX_S, DT_SECONDS } from '../constants';

/** Pose une caisse à une position, sans contrôle (départ du niveau). */
export function setBox(world: World, id: string, x: number, y: number, width: number, height: number): void {
	world.boxes.set(id, { x, y, width, height });
}

/**
 * Un joueur déplace une caisse (son client la pousse). Refusé si le joueur est mort ou trop loin, si la caisse
 * va trop vite ou entre dans un mur, ou si la caisse est inconnue du serveur.
 */
export function commandBox(world: World, playerId: number, id: string, x: number, y: number): boolean {
	const player = world.players.get(playerId);
	//mort, absent ou coordonnées invalides
	if (!player?.alive || !Number.isFinite(x) || !Number.isFinite(y))
		return false;
	const box = world.boxes.get(id);
	if (!box)
		return false;
	const distance = Math.hypot(x - box.x, y - box.y);
	if (distance === 0) // si la box n'a pas bougé
		return true;
	const budget = world.boxBudget.get(id) ?? BOX_MAX_PX;
	//Déplacement supérieur au budget (trop rapide)
	if (distance > budget)
		return false;
	//Destination dans un mur
	if (world.grid.isBlockedTile(world.grid.colAt(x), world.grid.rowAt(y)))
		return false;
	//Joueur trop loin de la nouvelle position
	if (Math.hypot(player.body.x - x, player.body.y - y) > BOX_PUSH_REACH)
		return false;
	world.boxBudget.set(id, budget - distance);
	box.x = x;
	box.y = y;
	return true;
}

/** Position connue d'une caisse. */
export function boxAt(world: World, id: string): Rect | undefined {
	return world.boxes.get(id);
}

/** Le budget de déplacement des caisses se remplit un peu à chaque pas, jusqu'à son plafond. */
export function refillBoxBudgets(world: World): void {
	for (const [boxId, budget] of world.boxBudget) {
		world.boxBudget.set(boxId, Math.min(BOX_MAX_PX, budget + BOX_REFILL_PX_S * DT_SECONDS));
	}
}

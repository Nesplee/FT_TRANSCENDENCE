// ─────────────────────────────────────────────────────────────────────────────
// sim/world/players/playerLifecycle.ts
// Rôle : tout ce que le monde fait aux joueurs : valider la position déclarée
// par le client, réapparition, budget de déplacement, dégâts reçus.
// Le joueur se déplace chez le client ; le serveur ne fait que VALIDER.
// ─────────────────────────────────────────────────────────────────────────────
import type { World } from '../World';
import type { SimPlayer } from '../../entities/players/player';
import { DT_SECONDS, INVINCIBLE_MS, MOVE_MAX_PX, MOVE_REFILL_PX_S, TILE_HEIGHT, TILE_WIDTH } from '../constants';

/** Réapparition (après le délai de 30 s, ou au Restart) : PV pleins. */
export function respawnPlayer(world: World, id: number, x: number, y: number): void {
	const player = world.players.get(id);
	if (!player)
		return;
	player.body.x = x;
	player.body.y = y;
	player.respawnOnLand = false;
	player.hp = player.maxHp;
	player.alive = true;
	player.invincibleUntil = world.now + INVINCIBLE_MS;
	player.moveBudget = MOVE_MAX_PX;
}

/** Départ définitif d'un joueur : il quitte le monde (plus cible des ennemis, plus compté pour la princesse) ; sa monture est libérée. */
export function removePlayer(world: World, id: number): void {
	const player = world.players.get(id);
	if (!player)
		return;
	world.level.onMountPlayerDead(player);
	world.players.delete(id);
}

/** Le client déclare sa position : acceptée si elle respecte le budget et ne traverse aucun mur, sinon 'player_correct'. */
export function commandMove(world: World, id: number, x: number, y: number, dir: string, anim: string): boolean {
	const player = world.players.get(id);
	if (!player || !player.alive)
		return false;
	// position de l'ancienne salle, pas encore de la nouvelle : ni relayée ni corrigée
	if (!player.arrived)
		return false;
	if (!Number.isFinite(x) || !Number.isFinite(y))
		return false;

	const body = player.body;
	const distance = Math.hypot(x - body.x, y - body.y);
	const isOutsideMap = x < 0 || y < 0 || x > world.grid.worldWidth || y > world.grid.worldHeight;
	const isSwimming = player.mount !== null;

	if (player.trustNextMove) {
		// Première position d'une scène : acceptée si ni hors carte ni dans un mur.
		player.trustNextMove = false;
		if (!isOutsideMap && !world.grid.isBlockedTile(world.grid.colAt(x), world.grid.rowAt(y), isSwimming)) {
			acceptMove(player, x, y, dir, anim);
			return true;
		}
	}
	if (isOutsideMap || distance > player.moveBudget || crossesWall(world, body.x, body.y, x, y, isSwimming)) {
		world.storeEvent({ type: 'player_correct', playerId: id, x: body.x, y: body.y });
		return false;
	}
	player.moveBudget -= distance;
	acceptMove(player, x, y, dir, anim);
	return true;
}

/** Enregistre une position acceptée : le corps du joueur, sa direction et son animation. */
function acceptMove(player: SimPlayer, x: number, y: number, dir: string, anim: string): void {
	player.body.x = x;
	player.body.y = y;
	player.dir = dir;
	player.anim = anim;
}

/** Trajet refusé s'il passe par le centre d'une tuile pleine (centre, pas hitbox : sinon un joueur longeant un mur « élastique »). */
function crossesWall(world: World, startX: number, startY: number, endX: number, endY: number, isSwimming: boolean): boolean {
	const length = Math.hypot(endX - startX, endY - startY);
	// On teste un point toutes les demi-tuiles le long du trajet.
	const sampleCount = Math.max(1, Math.ceil(length / (Math.min(TILE_WIDTH, TILE_HEIGHT) / 2)));
	for (let sample = 1; sample <= sampleCount; sample++) {
		const x = startX + ((endX - startX) * sample) / sampleCount;
		const y = startY + ((endY - startY) * sample) / sampleCount;
		if (world.grid.isBlockedTile(world.grid.colAt(x), world.grid.rowAt(y), isSwimming))
			return true;
	}
	return false;
}

/** Le budget de déplacement des joueurs se remplit un peu à chaque pas, jusqu'à son plafond. */
export function refillPlayerBudgets(world: World): void {
	for (const player of world.players.values())
		player.moveBudget = Math.min(MOVE_MAX_PX, player.moveBudget + MOVE_REFILL_PX_S * DT_SECONDS);
}

/** Un demi-coeur de dégâts, puis INVINCIBLE_MS (1,28 s) d'invincibilité ; à 0 PV le joueur est mort. Rend false s'il était invincible. */
export function hurtPlayer(world: World, player: SimPlayer, fromX: number, fromY: number): boolean {
	if (!player.alive || world.now < player.invincibleUntil)
		return false;
	player.hp = Math.max(0, player.hp - 1);
	world.storeEvent({ type: 'player_hurt', playerId: player.id, hp: player.hp, fromX, fromY });
	if (player.hp <= 0) {
		player.alive = false;
		world.level.onMountPlayerDead(player);
		world.storeEvent({ type: 'player_dead', playerId: player.id });
	} else {
		player.invincibleUntil = world.now + INVINCIBLE_MS;
	}
	return true;
}

/** Explosion ou frappe de zone : chaque joueur vivant dans le rayon perd un demi-coeur (invincibilité comprise). */
export function hurtPlayersInExplosion(world: World, x: number, y: number, radius: number): void {
	for (const player of world.players.values()) {
		if (player.alive && Math.hypot(player.body.x - x, player.body.y - y) <= radius)
			hurtPlayer(world, player, x, y);
	}
}

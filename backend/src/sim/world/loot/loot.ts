// ─────────────────────────────────────────────────────────────────────────────
// sim/world/loot/loot.ts
// Rôle : le butin au sol. Le tirer à la mort d'un ennemi,
// le poser dans world.drops (addDrops, aussi utilisé par les coffres et les
// vases), et le faire ramasser par les joueurs.
// ─────────────────────────────────────────────────────────────────────────────
import type { World } from '../World';
import type { Enemy } from '../../entities/enemies/types';
import { rectsOverlap, type Rect } from '../../physics/shapes';
import { BOSS_LOOT_RING_RADIUS, DROP_SIZE } from '../constants';
import type { Drop } from '../types';
import { removeSpecialAttacksOf } from '../bosses/specialAttacks';

/** Pose des butins au sol, dans l'ordre donné (l'ordre d'insertion dans world.drops est celui du ramassage). */
export function addDrops(world: World, drops: Drop[]): void {
	for (const drop of drops)
		world.drops.set(drop.id, drop);
}

/**
 * Un boss lâche un ANNEAU de `numberItem` objets (le client rejoue les mêmes ids et positions).
 * Ses flammes / tornades disparaissent avec lui, et sa mort est annoncée ('{id}-dead').
 */
export function dropBossLoot(world: World, enemy: Enemy): void {
	const bossLoot = enemy.bossDrop!; // toujours rempli pour un boss (voir readSpawnSpec dans story/enemies/enemySpawns.ts)
	const ring: Drop[] = [];
	for (let lootIndex = 0; lootIndex < bossLoot.count; lootIndex++) {
		const angle = (lootIndex / bossLoot.count) * Math.PI * 2;
		ring.push({
			id: `${enemy.id}-drop-${lootIndex}`,
			x: enemy.body.x + Math.cos(angle) * BOSS_LOOT_RING_RADIUS,
			y: enemy.body.y + Math.sin(angle) * BOSS_LOOT_RING_RADIUS,
			type: bossLoot.type,
		});
	}
	addDrops(world, ring);
	removeSpecialAttacksOf(world, enemy.id);
	world.storeEvent({ type: 'object_state', id: `${enemy.id}-dead`, value: true });
}

/**
 * Butin d'un ennemi normal : tiré par le serveur, posé sur la case libre la plus proche
 * si l'ennemi est mort DANS le décor. Rend le type tiré (null = rien) et la position retenue.
 */
export function dropEnemyLoot(world: World, enemy: Enemy, dropId: string): { type: 'coin' | 'heart' | null; position: { x: number; y: number } } {
	let position = { x: enemy.body.x, y: enemy.body.y };
	const type = rollDrop(world);
	if (!enemy.body.swim)
		position = world.grid.nearestFreeSpot(enemy.body.x, enemy.body.y, DROP_SIZE, DROP_SIZE);
	if (type)
		addDrops(world, [{ id: dropId, x: position.x, y: position.y, type }]);
	return { type, position };
}

/** Tire au sort le butin d'un ennemi : un cœur, une pièce, ou rien. */
function rollDrop(world: World): 'coin' | 'heart' | null {
	const roll = Math.random();  // entre 0 et 1
	if (roll < world.dropRates.heart)
		return 'heart';
	if (roll < world.dropRates.heart + world.dropRates.coin)
		return 'coin';
	return null;
}

/** Un joueur vivant qui marche sur un butin le ramasse (un cœur le soigne s'il n'a pas tous ses PV). */
export function collectDrops(world: World): void {
	for (const drop of Array.from(world.drops.values())) {
		const dropRect: Rect = { x: drop.x, y: drop.y, width: DROP_SIZE, height: DROP_SIZE };
		for (const player of world.players.values()) {
			if (!player.alive || !rectsOverlap(player.body, dropRect))
				continue;
			world.drops.delete(drop.id);
			if (drop.type === 'heart' && player.hp < player.maxHp) {
				player.hp += 1;
				world.storeEvent({ type: 'player_healed', playerId: player.id, hp: player.hp });
			}
			world.storeEvent({ type: 'drop_collected', dropId: drop.id, collectorId: player.id, dropType: drop.type });
			break;
		}
	}
}

// ─────────────────────────────────────────────────────────────────────────────
// sim/story/npcs/npcSpawns.ts
// Rôle : les PNJ du mode histoire (calque NpcSpawn) :
//   - la princesse des donjons 5 et 12, et le lancement de son dialogue ;
//   - les villageois qui errent dans le village.
// Leur déplacement, lui, est dans entities/npcs/npc.ts.
// ─────────────────────────────────────────────────────────────────────────────
import type { World } from '../../world/World';
import { SRC_TILE, TILE_WIDTH } from '../../world/constants';
import type { SimPlayer } from '../../entities/players/player';
import { PRINCESS_DEFAULTS, PRINCESS_RANGE, VILLAGER_SETTINGS } from '../constants';
import type { CutsceneState } from '../types';
import { readProperty } from '../utils/utilsMap';

export function spawnPrincess(world: World): void {
	const mapObject = (world.map.objects.NpcSpawn ?? []).find(npcObject => readProperty<string>(npcObject, 'type_npc') === 'princess');
	if (!mapObject)
		return;
	// Réglages en pixels source Tiled, convertis comme Dungeon5Scene.spawnPrincess (↔ client SCALE_X, maps/mapUtils.ts).
	const tiledToWorldScale = TILE_WIDTH / SRC_TILE;
	// Tiled dit up / down / left / right ; le PNJ dit back / front / left / right.
	const tiledFacing = (readProperty<string>(mapObject, 'facing') ?? 'down') as 'up' | 'left' | 'right';
	const facing = ({ up: 'back', left: 'left', right: 'right' } as const)[tiledFacing] ?? 'front';
	world.addNpc('princess', 'princess', mapObject.x, mapObject.y, {
		wander: readProperty<string>(mapObject, 'behaviour') !== 'idle',
		facing,
		collides: true,
		radius: (readProperty<number>(mapObject, 'wanderRadius') ?? PRINCESS_DEFAULTS.wanderRadius) * tiledToWorldScale,
		speed: (readProperty<number>(mapObject, 'speed') ?? PRINCESS_DEFAULTS.speed) * tiledToWorldScale,
	});
}

export function spawnVillagers(world: World): void {
	// Ids dans l'ordre de la carte (MainScene.spawnNPCs).
	(world.map.objects.NpcSpawn ?? []).forEach((mapObject, index) => {
		world.addNpc(`MainScene-npc-${index}`, 'villager', mapObject.x, mapObject.y, {
			wander: String(readProperty<string>(mapObject, 'behaviour') ?? 'idle').startsWith('wander'),
			radius: VILLAGER_SETTINGS.radius,
			speed: VILLAGER_SETTINGS.speed,
			collides: false,
		});
	});
}

/**
 * Un joueur parle à la princesse : accepté si lui ET ses coéquipiers vivants sont près d'elle.
 * Lance la cinématique chez tout le monde ('cutscene'), fige la princesse et rend l'état de la cinématique
 * (null si refusé).
 */
export function startCutscene(world: World, cutsceneId: string, playerId: number): CutsceneState | null {
	const princess = world.npcs.get('princess');
	const player = world.players.get(playerId);
	if (!princess || !player?.alive)
		return null;

	const isNearPrincess = (candidate: SimPlayer) =>
		Math.hypot(candidate.body.x - princess.body.x, candidate.body.y - princess.body.y) <= PRINCESS_RANGE;
	if (!isNearPrincess(player))
		return null;
	for (const teammate of world.players.values()) {
		if (teammate.alive && !isNearPrincess(teammate))
			return null;
	}

	princess.frozen = true;
	const cutscene: CutsceneState = { id: cutsceneId, fromX: player.body.x, fromY: player.body.y };
	world.storeEvent({ type: 'cutscene', ...cutscene });
	return cutscene;
}

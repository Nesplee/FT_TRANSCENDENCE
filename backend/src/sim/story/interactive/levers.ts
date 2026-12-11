// ─────────────────────────────────────────────────────────────────────────────
// sim/story/interactive/levers.ts
// Rôle : les leviers. Actionné une seule fois par un joueur proche, un levier
// ouvre les portes à barreaux que désigne sa propriété Tiled `target`.
// ─────────────────────────────────────────────────────────────────────────────
import type { MapObject } from '../../world/types';
import type { World } from '../../world/World';
import type { SimPlayer } from '../../entities/players/player';
import type { DoorState, LevelConfig, LeverState } from '../types';
import { indexedId, isNear, readProperty } from '../utils/utilsMap';
import { setDoorOpenOrClose } from './doors';

export function setupLevers(config: LevelConfig, interactiveObjects: MapObject[]): LeverState[] {
	return interactiveObjects
		.filter(mapObject => mapObject.type === 'lever')
		.map((mapObject, index) => ({
			id: indexedId(config.scene, 'lever', index),
			mapObject,
			target: readProperty<string>(mapObject, 'target') ?? '',
			activated: false,
		}));
}

/** Un joueur actionne le levier : accepté s'il ne l'est pas déjà et que le joueur est assez près. */
export function pullLever(world: World, lever: LeverState, player: SimPlayer, doors: Map<string, DoorState>): boolean {
	if (lever.activated || !isNear(player.body, lever.mapObject))
		return false;
	lever.activated = true;
	world.storeEvent({ type: 'object_state', id: lever.id, value: true });
	// Il ouvre les portes à barreaux dont le nom commence par sa cible (ou lui est égal).
	for (const door of doors.values()) {
		const isTargeted = door.name.startsWith(lever.target);
		if (door.kind === 'barred_door' && isTargeted)
			setDoorOpenOrClose(world, doors, door.name, true);
	}
	return true;
}

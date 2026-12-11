// ─────────────────────────────────────────────────────────────────────────────
// sim/story/interactive/chests.ts
// Rôle : les coffres d'une salle. Un coffre est un obstacle ; ouvert par un
// joueur proche, il lâche ses butins en ligne sous lui. Certains n'existent
// pas à l'entrée : ceux qu'un interrupteur révèle, et le coffre doré (clé).
// ─────────────────────────────────────────────────────────────────────────────
import type { MapObject } from '../../world/types';
import type { World } from '../../world/World';
import type { SimPlayer } from '../../entities/players/player';
import { addDrops } from '../../world/loot/loot';
import { CHEST_DROP_OFFSET_Y, CHEST_DROP_SPACING } from '../constants';
import type { ChestState, LevelConfig } from '../types';
import { centeredRect, dropsInRow, isNear, objectId, readProperty } from '../utils/utilsMap';

/** L'objet Tiled est-il un coffre (normal ou doré) ? */
export function isChest(mapObject: MapObject): boolean {
	return mapObject.type === 'chest' || mapObject.type === 'chest_gold';
}

/** Coffres : ceux désignés par un interrupteur (ou le coffre doré) n'existent qu'après leur déclencheur. */
export function setupChests(world: World, config: LevelConfig, interactiveObjects: MapObject[], hiddenChestNames: Set<string>, alreadyCleared: boolean): ChestState[] {
	const chests: ChestState[] = [];
	for (const mapObject of interactiveObjects.filter(isChest)) {
		const rawDropType = readProperty<string>(mapObject, 'dropType') ?? 'coin';
		const isGoldChest = config.goldChest?.name === mapObject.name;
		const chest: ChestState = {
			id: objectId(config.scene, mapObject.name),
			name: mapObject.name,
			mapObject,
			rect: centeredRect(mapObject),
			dropType: rawDropType === 'key' ? 'key' : rawDropType === 'heart' ? 'heart' : 'coin',
			count: readProperty<number>(mapObject, 'numberItem') ?? 1,
			// Coffre doré d'une salle déjà nettoyée : il est déjà là, et déjà ouvert.
			opened: isGoldChest && alreadyCleared,
			present: isGoldChest ? alreadyCleared : !hiddenChestNames.has(mapObject.name),
		};
		chests.push(chest);
		if (chest.present)
			world.grid.addObstacle(`chest:${mapObject.name}`, chest.rect);
	}
	return chests;
}

/** Un joueur ouvre le coffre : accepté s'il est présent, encore fermé, et le joueur assez près. */
export function openChest(world: World, chest: ChestState, player: SimPlayer): boolean {
	if (!chest.present || chest.opened || !isNear(player.body, chest.mapObject))
		return false;
	chest.opened = true;
	world.storeEvent({ type: 'object_state', id: chest.id, value: true });
	// Les butins sont répartis en ligne, centrée sous le coffre.
	addDrops(world, dropsInRow(chest.id, chest.rect.x, chest.rect.y + CHEST_DROP_OFFSET_Y, chest.dropType, chest.count, CHEST_DROP_SPACING));
	return true;
}

/** Fait apparaître un coffre qui n'était pas encore dans la salle. */
export function revealChest(world: World, config: LevelConfig, chests: ChestState[], chestName: string): void {
	const chest = chests.find(candidate => candidate.name === chestName);
	if (!chest || chest.present)
		return;
	chest.present = true;
	world.grid.addObstacle(`chest:${chestName}`, chest.rect);
	// Le client ne crée le coffre doré qu'à cette annonce ; les autres, il les crée lui-même.
	if (config.goldChest?.name === chestName)
		world.storeEvent({ type: 'object_state', id: `${chest.id}-revealed`, value: true });
}

// ─────────────────────────────────────────────────────────────────────────────
// sim/story/interactive/vases.ts
// Rôle : les vases, des obstacles que l'épée brise. Brisé, un vase n'est plus
// un obstacle et lâche ses butins à sa place.
// ─────────────────────────────────────────────────────────────────────────────
import type { MapObject } from '../../world/types';
import type { World } from '../../world/World';
import { addDrops } from '../../world/loot/loot';
import { rectsOverlap, type Rect } from '../../physics/shapes';
import type { LevelConfig, VaseState } from '../types';
import { centeredRect, dropsInRow, objectId, readProperty } from '../utils/utilsMap';

export function setupVases(world: World, config: LevelConfig, interactiveObjects: MapObject[]): VaseState[] {
	const vases: VaseState[] = [];
	for (const mapObject of interactiveObjects) {
		if (mapObject.type !== 'vase')
			continue;
		const vase: VaseState = {
			id: objectId(config.scene, mapObject.name),
			mapObject,
			rect: centeredRect(mapObject),
			dropType: readProperty<string>(mapObject, 'dropType') === 'coin' ? 'coin' : 'heart',
			count: readProperty<number>(mapObject, 'numberItem') ?? 1,
			broken: false,
		};
		vases.push(vase);
		world.grid.addObstacle(`vase:${mapObject.name}`, vase.rect);
	}
	return vases;
}

/** Une attaque est en cours : chaque vase intact que sa zone touche se brise. */
export function breakVases(world: World, vases: VaseState[], attackZone: Rect): void {
	for (const vase of vases) {
		if (vase.broken || !rectsOverlap(attackZone, vase.rect))
			continue;
		vase.broken = true;
		world.grid.removeObstacle(`vase:${vase.mapObject.name}`);
		world.storeEvent({ type: 'object_state', id: vase.id, value: true });
		addDrops(world, dropsInRow(vase.id, vase.rect.x, vase.rect.y, vase.dropType, vase.count, 0));
	}
}

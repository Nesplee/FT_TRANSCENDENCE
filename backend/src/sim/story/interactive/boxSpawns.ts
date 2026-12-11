// ─────────────────────────────────────────────────────────────────────────────
// sim/story/interactive/boxSpawns.ts
// Rôle : place les caisses poussables au départ de la salle. Ensuite, ce sont
// les clients qui les poussent et World qui valide (World.commandBox).
// ─────────────────────────────────────────────────────────────────────────────
import type { World } from '../../world/World';
import { TILE_HEIGHT, TILE_WIDTH } from '../../world/constants';
import { centeredRect } from '../utils/utilsMap';

/** Caisses (position de départ : calée sur la grille, comme BaseScene.addBoxes). Tous les calques sont lus. */
export function setupBoxes(world: World, scene: string): void {
	let boxCount = 0;
	for (const layerObjects of Object.values(world.map.objects)) {
		for (const mapObject of layerObjects) {
			if (mapObject.type !== 'push_box')
				continue;
			const rect = centeredRect(mapObject);
			const snappedX = Math.round(rect.x / TILE_WIDTH) * TILE_WIDTH;
			const snappedY = Math.round(rect.y / TILE_HEIGHT) * TILE_HEIGHT;
			world.setBox(`${scene}-box-${boxCount++}`, snappedX, snappedY, mapObject.w, mapObject.h);
		}
	}
}

// ─────────────────────────────────────────────────────────────────────────────
// sim/story/utils/utilsMap.ts
// Rôle : petits outils partagés par les fichiers du mode histoire, pour lire
// les objets Tiled et tester la portée d'interaction.
// ─────────────────────────────────────────────────────────────────────────────
import type { Drop, DropType, MapObject } from '../../world/types';
import { rectsOverlap, scaleRect, type Rect } from '../../physics/shapes';
import { INTERACT_SCALE } from '../constants';

/** Un objet Tiled est repéré par son coin haut-gauche ; la simulation travaille avec des rectangles CENTRÉS. */
export function centeredRect(mapObject: MapObject): Rect {
	return {
		x: mapObject.x + mapObject.w / 2,
		y: mapObject.y + mapObject.h / 2,
		width: mapObject.w,
		height: mapObject.h,
	};
}

/** Lit une propriété personnalisée Tiled de l'objet (undefined si elle n'existe pas). */
export function readProperty<T>(mapObject: MapObject, name: string): T | undefined {
	return mapObject.props[name] as T | undefined;
}

/** Id partagé avec le client d'un objet de la carte : « <scène>-<nom de l'objet Tiled> » (ex. Dungeon2Scene-chest_1). */
export function objectId(scene: string, objectName: string): string {
	return `${scene}-${objectName}`;
}

/** Id d'un objet sans nom unique : « <scène>-<type>-<numéro> » (ex. Dungeon2Scene-switch-0). */
export function indexedId(scene: string, objectType: 'switch' | 'lever', index: number): string {
	return `${scene}-${objectType}-${index}`;
}

/**
 * Les `count` butins d'un objet (coffre, vase), posés en ligne centrée sur (x, y), espacés de `spacing` px
 * (0 : tous au même endroit). Leurs ids, « <id de l'objet>-drop-<n> », sont ceux que suit le client.
 */
export function dropsInRow(ownerId: string, x: number, y: number, type: DropType, count: number, spacing: number): Drop[] {
	const drops: Drop[] = [];
	for (let dropIndex = 0; dropIndex < count; dropIndex++) {
		const offsetX = (dropIndex - (count - 1) / 2) * spacing;
		drops.push({ id: `${ownerId}-drop-${dropIndex}`, x: x + offsetX, y, type });
	}
	return drops;
}

/** Le corps est-il à portée d'interaction de l'objet ? (il touche une zone de INTERACT_SCALE × sa taille) */
export function isNear(body: Rect, mapObject: MapObject): boolean {
	return rectsOverlap(body, scaleRect(centeredRect(mapObject), INTERACT_SCALE));
}

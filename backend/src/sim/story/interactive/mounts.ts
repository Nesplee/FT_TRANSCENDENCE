// ─────────────────────────────────────────────────────────────────────────────
// sim/story/interactive/mounts.ts
// Rôle : les montures du donjon 7 (des Lapras). Un joueur monte dessus depuis
// une zone `control_mount` pour naviguer sur l'eau, et en redescend dans une
// de ces zones : il est alors posé sur la terre ferme la plus proche.
// ─────────────────────────────────────────────────────────────────────────────
import type { MapObject } from '../../world/types';
import type { World } from '../../world/World';
import type { SimPlayer } from '../../entities/players/player';
import { rectsOverlap, type Rect } from '../../physics/shapes';
import { LANDING_MARGIN, MOUNT_RANGE } from '../constants';
import type { MountState, MountZone } from '../types';
import { centeredRect, objectId } from '../utils/utilsMap';

/** Montures : les Lapras (calque MountSpawn) et les zones où l'on peut monter / descendre. */
export function setupMounts(world: World, scene: string, interactiveObjects: MapObject[]): { mounts: Map<string, MountState>; zones: MountZone[] } {
	const mounts = new Map<string, MountState>();
	for (const mapObject of world.map.objects.MountSpawn ?? []) {
		const id = objectId(scene, mapObject.name.trim());
		mounts.set(id, {
			id,
			spawn: { x: mapObject.x, y: mapObject.y },
			x: mapObject.x,
			y: mapObject.y,
			rider: null,
		});
	}
	const zones: MountZone[] = interactiveObjects
		.filter(mapObject => mapObject.type === 'control_mount')
		.map(mapObject => mapObject.poly ? { polygon: mapObject.poly } : { rect: centeredRect(mapObject) });
	return { mounts, zones };
}

/** Le joueur monte sur un Lapras libre, s'il est dans une zone de monture et assez près de lui. */
export function mountPlayer(world: World, mounts: Map<string, MountState>, zones: MountZone[], player: SimPlayer, mountId: string): boolean {
	const mount = mounts.get(mountId);
	if (!mount || mount.rider !== null || player.mount !== null || !inMountZone(zones, player.body))
		return false;
	if (Math.hypot(player.body.x - mount.x, player.body.y - mount.y) > MOUNT_RANGE)
		return false;
	mount.rider = player.id;
	player.mount = mountId;
	player.body.swim = true;
	player.body.x = mount.x;
	player.body.y = mount.y;
	world.storeEvent({ type: 'mount', playerId: player.id, laprasId: mountId, mounted: true, px: mount.x, py: mount.y, lx: mount.x, ly: mount.y, teleport: true });
	world.storeEvent({ type: 'object_state', id: mountId, value: true });
	return true;
}

/** Le joueur descend : le Lapras reste où il est, le joueur est posé sur la terre ferme la plus proche. */
export function dismountPlayer(world: World, mounts: Map<string, MountState>, zones: MountZone[], player: SimPlayer, mountId: string): boolean {
	const mount = mounts.get(mountId);
	if (!mount || mount.rider !== player.id || !inMountZone(zones, player.body))
		return false;
	const rideX = player.body.x;
	const rideY = player.body.y;
	const landingSpot = world.grid.nearestFreeSpot(rideX, rideY, player.body.width + LANDING_MARGIN, player.body.height + LANDING_MARGIN);
	mount.rider = null;
	mount.x = rideX;
	mount.y = rideY;
	player.mount = null;
	player.body.swim = false;
	player.body.x = landingSpot.x;
	player.body.y = landingSpot.y;
	world.storeEvent({ type: 'mount', playerId: player.id, laprasId: mountId, mounted: false, px: landingSpot.x, py: landingSpot.y, lx: rideX, ly: rideY, teleport: true });
	world.storeEvent({ type: 'object_state', id: mountId, value: false });
	return true;
}

/** Un joueur mort en selle : la monture retourne à son point de départ (le joueur, lui, ne bouge pas). */
export function onMountPlayerDead(world: World, mounts: Map<string, MountState>, player: SimPlayer): void {
	if (player.mount === null)
		return;
	player.respawnOnLand = true;
	const mount = mounts.get(player.mount);
	player.mount = null;
	player.body.swim = false;
	if (!mount)
		return;
	mount.rider = null;
	mount.x = mount.spawn.x;
	mount.y = mount.spawn.y;
	world.storeEvent({ type: 'mount', playerId: player.id, laprasId: mount.id, mounted: false, px: player.body.x, py: player.body.y, lx: mount.x, ly: mount.y, teleport: false });
	world.storeEvent({ type: 'object_state', id: mount.id, value: false });
}

// ── Outils ───────────────────────────────────────────────────────────────────

/** Le corps touche-t-il une zone control_mount ? (rectangle : recouvrement ; polygone : un des 5 points échantillonnés) */
function inMountZone(zones: MountZone[], body: Rect): boolean {
	const halfWidth  = body.width / 2;
	const halfHeight = body.height / 2;
	// Le centre du corps et ses quatre coins.
	const samplePoints: [number, number][] = [
		[body.x, body.y],
		[body.x - halfWidth, body.y - halfHeight],
		[body.x + halfWidth, body.y - halfHeight],
		[body.x - halfWidth, body.y + halfHeight],
		[body.x + halfWidth, body.y + halfHeight],
	];
	return zones.some(zone => zone.rect
		? rectsOverlap(body, zone.rect)
		: samplePoints.some(([x, y]) => pointInPolygon(x, y, zone.polygon!)));
}

/**
 * Point dans un polygone (tir de rayon) : on trace une demi-droite horizontale depuis le point et on compte
 * les côtés du polygone qu'elle croise. Un nombre impair de croisements = le point est à l'intérieur.
 */
function pointInPolygon(x: number, y: number, polygon: [number, number][]): boolean {
	let inside = false;
	// Chaque tour examine le côté qui va du sommet `previous` au sommet `current`.
	for (let current = 0, previous = polygon.length - 1; current < polygon.length; previous = current++) {
		const [currentX, currentY] = polygon[current];
		const [previousX, previousY] = polygon[previous];
		const crossesRay = (currentY > y) !== (previousY > y)
			&& x < ((previousX - currentX) * (y - currentY)) / (previousY - currentY) + currentX;
		if (crossesRay)
			inside = !inside;
	}
	return inside;
}

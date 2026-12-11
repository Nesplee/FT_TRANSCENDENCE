// ─────────────────────────────────────────────────────────────────────────────
// sim/story/interactive/doors.ts
// Rôle : les portes d'une salle. Une porte fermée est un obstacle de la grille
// de collision ; l'ouvrir la retire de la grille.
//   - door_switch : tenue ouverte par un interrupteur (voir switches.ts) ;
//   - barred_door : ouverte par un levier (voir levers.ts) ;
//   - door_key    : ouverte avec la clé de la party ;
//   - solidDoors / bossDoors (LevelConfig) : murées, pour toujours ou jusqu'à la mort du boss.
// ─────────────────────────────────────────────────────────────────────────────
import type { MapObject } from '../../world/types';
import type { World } from '../../world/World';
import type { SimPlayer } from '../../entities/players/player';
import { rectsOverlap, scaleRect } from '../../physics/shapes';
import { KEY_DOOR_REACH_SCALE } from '../constants';
import type { DoorState, LevelConfig } from '../types';
import { centeredRect, objectId as objectIdOf } from '../utils/utilsMap';

/** Portes : fermées au départ, donc ajoutées comme obstacles dans la grille de collision. */
export function setupDoors(world: World, config: LevelConfig, interactiveObjects: MapObject[]): Map<string, DoorState> {
	const doors = new Map<string, DoorState>();
	for (const mapObject of interactiveObjects) {
		if (mapObject.type !== 'door_switch' && mapObject.type !== 'barred_door' && mapObject.type !== 'door_key')
			continue;
		const door: DoorState = { name: mapObject.name, rect: centeredRect(mapObject), kind: mapObject.type, open: false };
		doors.set(mapObject.name, door);
		world.grid.addObstacle(`door:${mapObject.name}`, door.rect);
	}
	// Portes simples rendues solides par la scène (donjons 4 et 11 : entrée murée, sortie murée jusqu'au boss).
	for (const doorName of [...(config.solidDoors ?? []), ...(config.bossDoors ?? [])]) {
		const mapObject = interactiveObjects.find(candidate => candidate.name === doorName);
		if (mapObject)
			world.grid.addObstacle(`solid:${doorName}`, centeredRect(mapObject));
	}
	return doors;
}

/** Ouvre ou ferme une porte : fermée, elle est un obstacle dans la grille ; ouverte, elle en est retirée. */
export function setDoorOpenOrClose(world: World, doors: Map<string, DoorState>, doorName: string, open: boolean): void {
	const door = doors.get(doorName);
	if (!door || door.open === open)
		return;
	door.open = open;
	if (open)
		world.grid.removeObstacle(`door:${doorName}`);
	else
		world.grid.addObstacle(`door:${doorName}`, door.rect);
}

/** Le boss est mort : ses portes de sortie ne sont plus des murs. */
export function openBossDoors(world: World, config: LevelConfig): void {
	for (const doorName of config.bossDoors ?? [])
		world.grid.removeObstacle(`solid:${doorName}`);
}

/**
 * Un joueur tente d'ouvrir la porte à clé `objectId`. Accepté si elle est fermée, que la party a une clé
 * et que le joueur touche une zone de KEY_DOOR_REACH_SCALE × sa taille. La party perd alors sa clé.
 */
export function tryOpenKeyDoor(world: World, config: LevelConfig, doors: Map<string, DoorState>, player: SimPlayer, objectId: string, partyHasKey: () => boolean): boolean {
	const keyDoor = Array.from(doors.values()).find(door => door.kind === 'door_key' && objectIdOf(config.scene, door.name) === objectId);
	if (!keyDoor || keyDoor.open || !partyHasKey())
		return false;
	if (!rectsOverlap(player.body, scaleRect(keyDoor.rect, KEY_DOOR_REACH_SCALE)))
		return false;
	setDoorOpenOrClose(world, doors, keyDoor.name, true);
	world.storeEvent({ type: 'object_state', id: objectId, value: true });
	world.storeEvent({ type: 'key_used', doorId: objectId });   // la party perd sa clé (voir game/sim/session.ts)
	return true;
}

/**
 * Portes à clé déjà ouvertes plus tôt dans la run (leur id est dans les flags de la party, voir game/sim/session.ts
 * 'key_used') : ouvertes dès la construction de la salle. Sans ça, revenir dans la salle la refermait, et la clé,
 * déjà consommée, ne permettait plus de la rouvrir.
 */
export function reopenKeyDoors(world: World, config: LevelConfig, doors: Map<string, DoorState>, flags: ReadonlySet<string>): void {
	for (const door of doors.values()) {
		const objectId = objectIdOf(config.scene, door.name);
		if (door.kind !== 'door_key' || !flags.has(objectId))
			continue;
		setDoorOpenOrClose(world, doors, door.name, true);
		world.storeEvent({ type: 'object_state', id: objectId, value: true });   // le client ouvre aussi la sienne
	}
}

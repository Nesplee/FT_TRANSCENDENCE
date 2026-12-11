// ─────────────────────────────────────────────────────────────────────────────
// sim/story/interactive/switches.ts
// Rôle : les interrupteurs au sol, enfoncés par un joueur ou une caisse.
// Leur propriété Tiled `target` désigne soit une porte (tenue ouverte tant qu'on
// reste dessus), soit des ennemis et des coffres (qui apparaissent la 1re fois).
// Leurs effets sont déclenchés par StoryLevel.resolveSwitches (level.ts).
// ─────────────────────────────────────────────────────────────────────────────
import type { MapObject } from '../../world/types';
import type { World } from '../../world/World';
import { rectsOverlap } from '../../physics/shapes';
import type { DoorState, LevelConfig, SwitchState } from '../types';
import { centeredRect, indexedId, readProperty } from '../utils/utilsMap';
import { isChest } from './chests';

/**
 * Interrupteurs. Rend aussi les noms des coffres qui n'existent pas encore à l'entrée dans la salle :
 * ceux qu'un interrupteur fera apparaître, et le coffre doré.
 */
export function setupSwitches(config: LevelConfig, interactiveObjects: MapObject[], enemySpawnObjects: MapObject[], doors: Map<string, DoorState>): { switches: SwitchState[]; hiddenChestNames: Set<string> } {
	const switches: SwitchState[] = [];
	const hiddenChestNames = new Set<string>();
	// il apparaît à la fin du combat, pas à l'entrée
	if (config.goldChest)
		hiddenChestNames.add(config.goldChest.name);

	const allChestNames = new Set(interactiveObjects.filter(isChest).map(mapObject => mapObject.name));
	const enemySpawnNames = new Set(enemySpawnObjects.map(spawnObject => spawnObject.name));

	interactiveObjects
		.filter(mapObject => mapObject.type === 'switch')
		.forEach((mapObject, index) => {
			const targets = readSwitchTargets(mapObject, doors, allChestNames, enemySpawnNames);
			targets.chestsToReveal.forEach(name => hiddenChestNames.add(name));
			switches.push({
				id: config.switchId?.(mapObject) ?? indexedId(config.scene, 'switch', index),
				rect: centeredRect(mapObject),
				pressed: false,
				triggered: false,
				...targets,
			});
		});
	return { switches, hiddenChestNames };
}

/**
 * Lit ce que vise un interrupteur. `target` : une porte, OU une liste de noms séparés par des virgules
 * (ennemis, coffres). Deux propriétés de plus, mal nommées dans Tiled : `target_2` désigne un second
 * coffre (donjon 3), `target2` un ennemi de plus (donjon 9).
 */
function readSwitchTargets(mapObject: MapObject, doors: Map<string, DoorState>, allChestNames: Set<string>, enemySpawnNames: Set<string>): Pick<SwitchState, 'doorTarget' | 'enemiesToSpawn' | 'chestsToReveal'> {
	const target = readProperty<string>(mapObject, 'target') ?? '';
	const targetNames = target.split(',').map(name => name.trim()).filter(Boolean);
	const targetsDoor = doors.has(target);
	const secondChest = readProperty<string>(mapObject, 'target_2') ?? '';
	const extraEnemy = readProperty<string>(mapObject, 'target2') ?? '';

	const chestsToReveal = [
		...targetNames.filter(name => allChestNames.has(name)),
		...(secondChest ? [secondChest] : []),
	];
	const enemiesToSpawn = targetsDoor
		? []
		: [...targetNames, extraEnemy].filter(name => name && enemySpawnNames.has(name));
	return { doorTarget: targetsDoor ? target : undefined, enemiesToSpawn, chestsToReveal };
}

/** Un interrupteur est enfoncé si un joueur vivant ou une caisse est posé dessus. */
export function isSwitchPressed(world: World, switchState: SwitchState): boolean {
	for (const player of world.players.values()) {
		if (player.alive && rectsOverlap(player.body, switchState.rect))
			return true;
	}
	for (const box of world.boxes.values()) {
		if (rectsOverlap(box, switchState.rect))
			return true;
	}
	return false;
}

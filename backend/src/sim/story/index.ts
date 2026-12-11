// ─────────────────────────────────────────────────────────────────────────────
// sim/story/index.ts
// Rôle : point d'entrée du mode histoire. Assemble, pour une scène donnée, sa
// carte (data/maps), ses règles (LEVELS) et un monde simulé (World).
// ─────────────────────────────────────────────────────────────────────────────
import { MAPS } from '../../data/maps';
import { World } from '../world/World';
import { StoryLevel } from './level';
import { LEVELS } from './constants';

// Scène → carte Tiled (voir scripts/sim/gen-map-data.js).
const MAP_NAME_BY_SCENE: Record<string, string> = {
	DungeonScene: 'dungeon', Dungeon2Scene: 'dungeon2', Dungeon3Scene: 'dungeon3',
	Dungeon6Scene: 'dungeon6', Dungeon8Scene: 'dungeon8', Dungeon10Scene: 'dungeon10',
	Dungeon4Scene: 'dungeon4', Dungeon9Scene: 'dungeon9', Dungeon11Scene: 'dungeon11',
	Dungeon5Scene: 'dungeon5', Dungeon7Scene: 'dungeon7', Dungeon12Scene: 'dungeon12', MainScene: 'village', HouseScene: 'house',
};

/** Scènes du mode histoire que la simulation serveur sait faire tourner. */
export const SIMULATED_SCENES = new Set(Object.keys(LEVELS));

/**
 * Crée le monde simulé d'une scène.
 *   - dropRates   : probabilités de butin à la mort d'un ennemi ;
 *   - flags       : drapeaux de progression de la party (ex. 'dungeon10Cleared') ;
 *   - partyHasKey : la party possède-t-elle la clé en ce moment ?
 */
export function createStoryWorld(
	scene: string,
	dropRates: { heart: number; coin: number },
	flags: ReadonlySet<string>,
	partyHasKey: () => boolean,
): World {
	const levelConfig = LEVELS[scene];
	if (!levelConfig)
		throw new Error(`scène histoire non simulée : ${scene}`);
	return new World({
		map: MAPS[MAP_NAME_BY_SCENE[scene]],
		dropRates,
		level: world => new StoryLevel(world, levelConfig, flags, partyHasKey),
	});
}

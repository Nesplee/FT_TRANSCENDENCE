// ─────────────────────────────────────────────────────────────────────────────
// sim/story/constants.ts
// Rôle : les constantes du mode histoire (portées, marges, valeurs par défaut),
// et LEVELS, la configuration de chaque salle simulée, dans l'ordre du jeu.
// Plusieurs doivent rester égales à leur équivalent côté client : il est cité à chaque fois.
// ─────────────────────────────────────────────────────────────────────────────
import type { EnemyKind } from '../world/types';
import type { LevelConfig } from './types';

// ── Ennemis ──────────────────────────────────────────────────────────────────

// Types d'ennemis que le serveur sait simuler ; un autre type sur la carte est ignoré.
export const SIMULATED_KINDS = new Set<EnemyKind>(['woodman', 'bat', 'arbok', 'machamp', 'steelix', 'gyarados', 'electrode', 'gengar', 'dragon', 'angel']);
// Type d'un point d'apparition sans `type_enemy` (toutes les cartes actuelles le renseignent).
export const DEFAULT_ENEMY: EnemyKind = 'woodman';
// Valeurs prises quand le point d'apparition Tiled ne les précise pas (PV et vitesse, eux, sont obligatoires).
export const ENEMY_DEFAULTS = {
	patrolRange:  80,
	bossDropCount: 6,
};
// Electrode : rayon d'errance par défaut autour de son point d'apparition (aucune carte ne le fixe).
export const ELECTRODE_WANDER_RADIUS = 70;

// ── Objets de la salle ───────────────────────────────────────────────────────

// Portée d'interaction d'un levier / coffre : une zone de 2× sa taille. ↔ client INTERACT_SCALE (constants.ts).
export const INTERACT_SCALE = 2;
// Marge autour d'une porte pour accepter la transition : le joueur doit être près d'elle, pas forcément pile dedans.
export const TRANSITION_PADDING = 48;
// La porte à clé s'ouvre quand le joueur touche une zone de 1,5× sa taille.
export const KEY_DOOR_REACH_SCALE = 1.5;
// Butins d'un coffre : alignés sous lui, espacés de 14 px, 16 px plus bas que son centre.
// ↔ client CHEST_DROP_SPACING, CHEST_DROP_OFFSET_Y (Chest.ts).
export const CHEST_DROP_SPACING  = 14;
export const CHEST_DROP_OFFSET_Y = 16;

// ── Montures (donjon 7) ──────────────────────────────────────────────────────

// Portée pour monter sur un Lapras, avec la tolérance du serveur. ↔ client MOUNT_RANGE = 145 (Dungeon7Scene.ts).
export const MOUNT_RANGE = 145 * 1.25;
// Marge ajoutée au corps d'un joueur pour lui trouver une place sur la terre ferme en descendant d'un Lapras.
export const LANDING_MARGIN = 4;

// ── PNJ ──────────────────────────────────────────────────────────────────────

// Dialogue de la princesse : le joueur (et ses coéquipiers) doivent être à cette distance d'elle.
// ↔ client PRINCESS_RANGE = 80 (Dungeon5Scene.ts, Dungeon12Scene.ts) ; la marge × 1.5 absorbe la latence.
export const PRINCESS_RANGE = 80 * 1.5;
// Princesse : réglages par défaut, en pixels source Tiled (convertis comme Dungeon5Scene.spawnPrincess).
// ↔ client PRINCESS_DEFAULTS.speed (constants.ts).
export const PRINCESS_DEFAULTS = { wanderRadius: 80, speed: 40 };
// Villageois : rayon d'errance (px) et vitesse (px/s). Serveur seul : NPC.ts côté client ne fait qu'afficher.
export const VILLAGER_SETTINGS = { radius: 80, speed: 45 };

// ── Configuration des salles (village, puis donjons 1 à 12) ─────────────────
// Des données seulement : les règles qui s'en servent sont dans level.ts.

export const LEVELS: Record<string, LevelConfig> = {
	MainScene: {
		scene: 'MainScene',
		villagers: true,
		transitions: {
			door_1: { to: 'DungeonScene' },
			door_3: { to: 'HouseScene' },
			door_4: { to: 'Dungeon6Scene' },
		},
	},
	// Maison : monde sans ennemis ni PNJ (la cinématique de la princesse reste côté client) ; seule la sortie est validée.
	HouseScene: {
		scene: 'HouseScene',
		transitions: {
			door_1: { to: 'MainScene' },
		},
	},
	DungeonScene: {
		scene: 'DungeonScene',
		switchId: mapObject => mapObject.name,
		transitions: {
			door_1: { to: 'MainScene' },
			door_switch_1: { to: 'Dungeon2Scene', requiresDoor: 'door_switch_1' },
		},
	},
	Dungeon2Scene: {
		scene: 'Dungeon2Scene',
		transitions: {
			door_1: { to: 'DungeonScene' },
			door_2: { to: 'Dungeon3Scene' },
			door_switch_1: { to: 'Dungeon4Scene', requiresDoor: 'door_switch_1' },
		},
	},
	Dungeon3Scene: {
		scene: 'Dungeon3Scene',
		transitions: {
			door_1: { to: 'Dungeon2Scene' },
		},
	},
	Dungeon4Scene: {
		scene: 'Dungeon4Scene',
		enemyId: () => 'Dungeon4Scene-dragon',
		solidDoors: ['door_1'],
		bossDoors: ['door_2'],
		transitions: {
			door_2: { to: 'Dungeon5Scene', requiresBoss: true },
		},
	},
	// Donjons 5 et 12 : la princesse. Plus d'ennemis ; la sortie (ExitSpawn) s'ouvre une fois son dialogue lancé.
	Dungeon5Scene: {
		scene: 'Dungeon5Scene',
		princess: { cutscene: 'dungeon5-princess' },
		transitions: {
			exit: { to: 'HouseScene', requiresCutscene: true, layer: 'ExitSpawn', padding: 40 },
		},
	},
	Dungeon6Scene: {
		scene: 'Dungeon6Scene',
		transitions: {
			door_1: { to: 'MainScene' },
			door_2: { to: 'Dungeon8Scene' },
			door_3: { to: 'Dungeon7Scene' },
		},
	},
	// Donjon 7 : un lac, quatre Lapras à chevaucher, deux Gyarados confinés à l'eau.
	Dungeon7Scene: {
		scene: 'Dungeon7Scene',
		mounts: true,
		transitions: {
			door_1: { to: 'Dungeon6Scene' },
		},
	},
	Dungeon8Scene: {
		scene: 'Dungeon8Scene',
		transitions: {
			door_1: { to: 'Dungeon6Scene' },
			door_2: { to: 'Dungeon9Scene' },
		},
	},
	Dungeon9Scene: {
		scene: 'Dungeon9Scene',
		transitions: {
			door_1: { to: 'Dungeon8Scene' },
			door_2: { to: 'Dungeon10Scene' },
			door_key_1: { to: 'Dungeon11Scene', requiresDoor: 'door_key_1' },
		},
	},
	Dungeon10Scene: {
		scene: 'Dungeon10Scene',
		// Les deux steelix portent le MÊME nom d'objet : l'id vient de leur propriété `name_enemy`.
		enemyId: mapObject => `Dungeon10Scene-${(mapObject.props.name_enemy as string | undefined) ?? mapObject.name}`,
		goldChest: { name: 'chest_gold_1', clearedFlag: 'dungeon10Cleared' },
		transitions: {
			door_1: { to: 'Dungeon9Scene' },
		},
	},
	Dungeon11Scene: {
		scene: 'Dungeon11Scene',
		enemyId: () => 'Dungeon11Scene-angel',
		solidDoors: ['door_1'],
		bossDoors: ['door_2'],
		transitions: {
			door_2: { to: 'Dungeon12Scene', requiresBoss: true },
		},
	},
	Dungeon12Scene: {
		scene: 'Dungeon12Scene',
		princess: { cutscene: 'dungeon12-princess' },
		transitions: {
			exit: { to: 'HouseScene', requiresCutscene: true, layer: 'ExitSpawn', padding: 40 },
		},
	},
};
